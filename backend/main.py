from __future__ import annotations

import os
from pathlib import Path
from typing import Any, Literal

from dotenv import load_dotenv

import httpx
from fastapi import FastAPI, Header, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field

from .agent import MODEL, run_roasti_agent

PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(PROJECT_ROOT / ".env.local", override=False)
load_dotenv(PROJECT_ROOT / ".env", override=False)


app = FastAPI(title="Roasti Gemini Backend", version="1.0.0")


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"] = Field(..., description="Conversation role.")
    content: str = Field(..., description="Message text.")


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(default_factory=list)


def expected_passcode() -> str:
    return os.getenv("ROASTI_SHARED_PASSCODE", "wilma").strip()


def verify_access(provided_passcode: str | None) -> None:
    expected = expected_passcode()
    if expected and (provided_passcode or "") != expected:
        raise HTTPException(
            status_code=401,
            detail="Gemini passcode required.",
        )


def ensure_api_key() -> str:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(status_code=503, detail="Missing GEMINI_API_KEY in your server environment.")
    return api_key


@app.get("/api/gemini/status")
async def gemini_status(
    x_roasti_passcode: str | None = Header(default=None, alias="x-roasti-passcode"),
    x_roasti_network_exposed: str | None = Header(default=None, alias="x-roasti-network-exposed"),
) -> JSONResponse:
    try:
        verify_access(x_roasti_passcode)
        authenticated = True
        error = ""
        status_code = 200
    except HTTPException as exc:
        authenticated = False
        error = str(exc.detail)
        status_code = exc.status_code

    return JSONResponse(
        status_code=status_code,
        content={
            "enabled": bool(os.getenv("GEMINI_API_KEY", "").strip()),
            "model": MODEL,
            "requiresPasscode": bool(expected_passcode()),
            "authenticated": authenticated,
            "networkExposed": str(x_roasti_network_exposed or "").lower() == "true",
            "error": error,
        },
    )


@app.post("/api/gemini/generate-content")
async def generate_content(
    payload: dict[str, Any],
    x_roasti_passcode: str | None = Header(default=None, alias="x-roasti-passcode"),
) -> Response:
    verify_access(x_roasti_passcode)
    api_key = ensure_api_key()

    async with httpx.AsyncClient(timeout=90.0) as client:
        upstream = await client.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
            params={"key": api_key},
            json=payload,
        )

    return Response(
        content=upstream.text,
        status_code=upstream.status_code,
        media_type=upstream.headers.get("content-type", "application/json"),
    )


@app.post("/api/gemini/chat")
async def chat_with_roasti(
    payload: ChatRequest,
    x_roasti_passcode: str | None = Header(default=None, alias="x-roasti-passcode"),
) -> dict[str, str]:
    verify_access(x_roasti_passcode)
    ensure_api_key()

    if not payload.messages:
        raise HTTPException(status_code=400, detail="At least one chat message is required.")

    response_text = await run_in_threadpool(
        run_roasti_agent,
        [message.model_dump() for message in payload.messages],
    )
    return {"text": response_text}
