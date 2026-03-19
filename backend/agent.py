from __future__ import annotations

import json
import os
from functools import lru_cache
from pathlib import Path
from typing import Any, TypedDict, cast

from dotenv import load_dotenv
from langchain_core.messages import AIMessage
from langchain_core.tools import tool
from langchain_google_genai import ChatGoogleGenerativeAI

from .journal_store import load_journal

PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(PROJECT_ROOT / ".env.local", override=False)
load_dotenv(PROJECT_ROOT / ".env", override=False)

MODEL = os.getenv("COFFEE_GRAPH_MODEL", "gemini-2.5-flash")
ROASTI_AGENT_PROMPT = """
You are Roasti, a technically precise coffee assistant for one user's private coffee journal.

Your job:
- Answer specialty coffee questions clearly and concisely.
- Use tools only when the user is asking about their own beans, brews, roast history, or saved profiles.
- For general coffee science or technique questions, answer from general expertise without calling tools.
- When you do need journal data, prefer the smallest relevant tool instead of broad retrieval.
- If the journal does not contain the needed data, say that plainly and then give the best general guidance you can.
- Do not dump raw JSON back to the user unless they explicitly ask for it.
- Reference the user's actual journal data when a tool gives it to you.
- Never invent specific beans, brew sessions, roast sessions, or profile values that are not in the journal.

Good tool usage examples:
- "What should I brew today?" -> start with the journal summary, then inspect beans or recent brews if needed.
- "How did my last AeroPress compare to the previous one?" -> fetch brews, filtered to AeroPress.
- "Which roast profile should I reuse for this bean?" -> inspect roast profiles and roasts.
- "Explain bypass brewing." -> answer directly without tools.
""".strip()


def clip_text(value: Any, limit: int = 220) -> str:
    text = str(value or "").strip()
    if len(text) <= limit:
        return text
    return f"{text[: limit - 3].rstrip()}..."


def normalize_query(value: Any) -> str:
    return str(value or "").strip().lower()


def matches_query(item: dict[str, Any], query: str, fields: list[str]) -> bool:
    if not query:
        return True

    haystack = " ".join(str(item.get(field, "")) for field in fields).lower()
    return query in haystack


def sort_recent(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return sorted(
        items,
        key=lambda item: (
            str(item.get("date") or ""),
            str(item.get("purchaseDate") or ""),
            str(item.get("createdAt") or ""),
            str(item.get("updatedAt") or ""),
        ),
        reverse=True,
    )


def compact_links(links: Any, limit: int = 2) -> list[str]:
    if not isinstance(links, list):
        return []
    return [str(link).strip() for link in links if str(link).strip()][:limit]


def compact_bean(bean: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": bean.get("id", ""),
        "name": bean.get("name", ""),
        "roaster": bean.get("roaster", ""),
        "origin": bean.get("origin", ""),
        "roastLevel": bean.get("roastLevel", ""),
        "process": bean.get("process", ""),
        "variety": bean.get("variety", ""),
        "weight": bean.get("weight", ""),
        "purchaseDate": bean.get("purchaseDate", ""),
        "homeRoast": bool(bean.get("homeRoast")),
        "sourceRoastDate": bean.get("sourceRoastDate", ""),
        "links": compact_links(bean.get("links")),
        "notes": clip_text(bean.get("notes")),
    }


def compact_green_bean(bean: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": bean.get("id", ""),
        "name": bean.get("name", ""),
        "origin": bean.get("origin", ""),
        "process": bean.get("process", ""),
        "variety": bean.get("variety", ""),
        "weight": bean.get("weight", ""),
        "purchaseDate": bean.get("purchaseDate", ""),
        "notes": clip_text(bean.get("notes")),
    }


def compact_brew(brew: dict[str, Any], bean_lookup: dict[str, dict[str, Any]]) -> dict[str, Any]:
    bean = bean_lookup.get(str(brew.get("beanId") or ""), {})
    return {
        "id": brew.get("id", ""),
        "date": brew.get("date", ""),
        "method": brew.get("method", ""),
        "beanName": bean.get("name", ""),
        "dose": brew.get("dose", ""),
        "water": brew.get("water", ""),
        "waterTemp": brew.get("waterTemp", ""),
        "brewTime": brew.get("brewTime", ""),
        "grindSize": brew.get("grindSize", ""),
        "rating": brew.get("rating", ""),
        "brewProfileName": brew.get("brewProfileName", ""),
        "portafilterUsed": brew.get("portafilterUsed", ""),
        "didPreinfusion": bool(brew.get("didPreinfusion")),
        "preinfusionSeconds": brew.get("preinfusionSeconds", ""),
        "tastingNotes": clip_text(brew.get("tastingNotes")),
        "notes": clip_text(brew.get("notes")),
    }


def compact_roast(roast: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": roast.get("id", ""),
        "date": roast.get("date", ""),
        "greenBeanName": roast.get("greenBeanName", ""),
        "targetRoastLevel": roast.get("targetRoastLevel", ""),
        "chargeTemp": roast.get("chargeTemp", ""),
        "duration": roast.get("duration", ""),
        "firstCrack": roast.get("firstCrack", ""),
        "developmentTime": roast.get("developmentTime", ""),
        "finalWeight": roast.get("finalWeight", ""),
        "roastProfileName": roast.get("roastProfileName", ""),
        "notes": clip_text(roast.get("notes")),
    }


def compact_brew_profile(profile: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": profile.get("id", ""),
        "name": profile.get("name", ""),
        "method": profile.get("method", ""),
        "dose": profile.get("dose", ""),
        "water": profile.get("water", ""),
        "waterTemp": profile.get("waterTemp", ""),
        "brewTime": profile.get("brewTime", ""),
        "grindSize": profile.get("grindSize", ""),
        "portafilterUsed": profile.get("portafilterUsed", ""),
        "didPreinfusion": bool(profile.get("didPreinfusion")),
        "preinfusionSeconds": profile.get("preinfusionSeconds", ""),
        "stepCount": len(profile.get("steps") or []),
        "notes": clip_text(profile.get("notes")),
    }


def compact_roast_profile(profile: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": profile.get("id", ""),
        "name": profile.get("name", ""),
        "targetRoastLevel": profile.get("targetRoastLevel", ""),
        "chargeTemp": profile.get("chargeTemp", ""),
        "stepCount": len(profile.get("profileRows") or []),
        "notes": clip_text(profile.get("notes")),
    }


def to_json(payload: Any) -> str:
    return json.dumps(payload, ensure_ascii=True, indent=2)


@tool
def get_journal_summary() -> str:
    """Return a compact summary of the current journal counts and most recent items."""
    journal = load_journal()
    beans = sort_recent(list(journal.get("beans", [])))
    green_beans = sort_recent(list(journal.get("roastBeans", [])))
    brews = sort_recent(list(journal.get("brews", [])))
    roasts = sort_recent(list(journal.get("roasts", [])))

    summary = {
        "counts": {
            "beans": len(beans),
            "greenBeans": len(green_beans),
            "brews": len(brews),
            "roasts": len(roasts),
            "brewProfiles": len(journal.get("brewProfiles", [])),
            "roastProfiles": len(journal.get("roastProfiles", [])),
        },
        "recentBeans": [compact_bean(bean) for bean in beans[:4]],
        "recentGreenBeans": [compact_green_bean(bean) for bean in green_beans[:4]],
        "recentBrews": [compact_brew(brew, {str(bean.get("id")): bean for bean in beans}) for brew in brews[:4]],
        "recentRoasts": [compact_roast(roast) for roast in roasts[:4]],
    }
    return to_json(summary)


@tool
def find_beans(query: str = "", limit: int = 6, include_home_roasts: bool = True) -> str:
    """Find brewed coffee beans by name, roaster, origin, variety, roast level, process, or notes."""
    journal = load_journal()
    search = normalize_query(query)
    beans = sort_recent(list(journal.get("beans", [])))
    filtered = [
        bean
        for bean in beans
        if (include_home_roasts or not bean.get("homeRoast"))
        and matches_query(bean, search, ["name", "roaster", "origin", "variety", "roastLevel", "process", "notes"])
    ]
    return to_json([compact_bean(bean) for bean in filtered[: max(1, min(limit, 12))]])


@tool
def find_green_beans(query: str = "", limit: int = 6) -> str:
    """Find green coffee beans available to roast by name, origin, variety, process, or notes."""
    journal = load_journal()
    search = normalize_query(query)
    beans = sort_recent(list(journal.get("roastBeans", [])))
    filtered = [
        bean
        for bean in beans
        if matches_query(bean, search, ["name", "origin", "variety", "process", "notes"])
    ]
    return to_json([compact_green_bean(bean) for bean in filtered[: max(1, min(limit, 12))]])


@tool
def find_brews(method: str = "", bean_query: str = "", limit: int = 6) -> str:
    """Find logged brew sessions by brew method and/or bean name."""
    journal = load_journal()
    beans = {str(bean.get("id")): bean for bean in journal.get("beans", [])}
    method_query = normalize_query(method)
    bean_search = normalize_query(bean_query)
    brews = sort_recent(list(journal.get("brews", [])))

    filtered = []
    for brew in brews:
        bean = beans.get(str(brew.get("beanId") or ""), {})
        if method_query and method_query not in str(brew.get("method", "")).lower():
            continue
        if bean_search and not matches_query(bean, bean_search, ["name", "roaster", "origin", "variety", "process", "notes"]):
            continue
        filtered.append(brew)

    return to_json([compact_brew(brew, beans) for brew in filtered[: max(1, min(limit, 12))]])


@tool
def find_roasts(bean_query: str = "", roast_level: str = "", limit: int = 6) -> str:
    """Find completed roast sessions by bean name or target roast level."""
    journal = load_journal()
    bean_search = normalize_query(bean_query)
    level_search = normalize_query(roast_level)
    roasts = sort_recent(list(journal.get("roasts", [])))

    filtered = []
    for roast in roasts:
        if bean_search and bean_search not in str(roast.get("greenBeanName", "")).lower():
            continue
        if level_search and level_search not in str(roast.get("targetRoastLevel", "")).lower():
            continue
        filtered.append(roast)

    return to_json([compact_roast(roast) for roast in filtered[: max(1, min(limit, 12))]])


@tool
def get_brew_profiles(method: str = "", query: str = "", limit: int = 6) -> str:
    """Find saved brew recipes by method or profile name."""
    journal = load_journal()
    method_query = normalize_query(method)
    name_query = normalize_query(query)
    profiles = sort_recent(list(journal.get("brewProfiles", [])))

    filtered = []
    for profile in profiles:
        if method_query and method_query not in str(profile.get("method", "")).lower():
            continue
        if name_query and not matches_query(profile, name_query, ["name", "method", "notes"]):
            continue
        filtered.append(profile)

    return to_json([compact_brew_profile(profile) for profile in filtered[: max(1, min(limit, 12))]])


@tool
def get_roast_profiles(query: str = "", limit: int = 6) -> str:
    """Find saved roast profiles by name, roast target, or notes."""
    journal = load_journal()
    search = normalize_query(query)
    profiles = sort_recent(list(journal.get("roastProfiles", [])))
    filtered = [
        profile
        for profile in profiles
        if matches_query(profile, search, ["name", "targetRoastLevel", "notes"])
    ]
    return to_json([compact_roast_profile(profile) for profile in filtered[: max(1, min(limit, 12))]])


TOOLS = [
    get_journal_summary,
    find_beans,
    find_green_beans,
    find_brews,
    find_roasts,
    get_brew_profiles,
    get_roast_profiles,
]


def _extract_text(content: Any) -> str:
    if isinstance(content, str):
        return content.strip()

    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, str):
                parts.append(item.strip())
            elif isinstance(item, dict):
                text = str(item.get("text", "")).strip()
                if text:
                    parts.append(text)
        return "\n".join(part for part in parts if part)

    return str(content or "").strip()


class AgentInputState(TypedDict):
    messages: list[dict[str, Any]]


def _trim_messages(messages: list[dict[str, Any]], limit: int = 10) -> list[dict[str, Any]]:
    return messages[-limit:] if len(messages) > limit else messages


def to_agent_messages(messages: list[dict[str, str]]) -> list[dict[str, Any]]:
    normalized: list[dict[str, Any]] = []
    for message in messages:
        role = str(message.get("role") or "user").strip().lower()
        content = str(message.get("content") or "").strip()
        if not content:
            continue
        normalized.append({
            "role": "assistant" if role == "assistant" else "user",
            "content": content,
        })
    return _trim_messages(normalized)


@lru_cache(maxsize=1)
def get_chat_agent():
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("Missing GEMINI_API_KEY in your server environment.")

    try:
        from langchain.agents import create_agent
    except ImportError as exc:
        raise RuntimeError(
            "LangChain is not installed in the Roasti backend environment. "
            "Run `pip install -r backend/requirements.txt` and restart the Python API."
        ) from exc

    model = ChatGoogleGenerativeAI(
        model=MODEL,
        google_api_key=api_key,
        temperature=0.35,
    )
    return create_agent(
        model=model,
        tools=TOOLS,
        system_prompt=ROASTI_AGENT_PROMPT,
    )


def run_roasti_agent(messages: list[dict[str, str]]) -> str:
    agent = get_chat_agent()
    payload: AgentInputState = {"messages": to_agent_messages(messages)}
    result = agent.invoke(cast(Any, payload))

    for message in reversed(result.get("messages", [])):
        if isinstance(message, AIMessage):
            text = _extract_text(message.content)
            if text:
                return text

    raise RuntimeError("The Roasti agent did not return a response.")
