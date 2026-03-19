import { useEffect, useState } from "react";
import { PROCESSES, ROAST_LEVELS } from "../constants/coffee.js";

const GEMINI_ENDPOINT = "/api/gemini/generate-content";
const GEMINI_CHAT_ENDPOINT = "/api/gemini/chat";
const GEMINI_STATUS_ENDPOINT = "/api/gemini/status";
const GEMINI_PASSCODE_KEY = "roasti_gemini_passcode";
const GEMINI_AUTH_EVENT = "roasti-gemini-auth-change";

function fileToInlineData(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      resolve({
        mimeType: file.type || "image/jpeg",
        data: base64,
      });
    };

    reader.onerror = () => reject(new Error("Unable to read the selected image."));
    reader.readAsDataURL(file);
  });
}

function cleanString(value) {
  if (typeof value !== "string") return "";
  return value.trim();
}

function normalizeLinks(value) {
  const values = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[\n,]/)
      : [];

  return values
    .map((entry) => cleanString(entry))
    .filter(Boolean)
    .map((entry) => (entry.startsWith("http://") || entry.startsWith("https://") ? entry : `https://${entry}`));
}

function normalizeRoastLevel(value) {
  const raw = cleanString(value).toLowerCase();
  if (!raw) return "";

  if (raw.includes("medium") && raw.includes("dark")) return "Medium-Dark";
  if (raw.includes("medium") && raw.includes("light")) return "Medium-Light";
  if (raw.includes("medium")) return "Medium";
  if (raw.includes("light")) return "Light";
  if (raw.includes("dark")) return "Dark";

  return ROAST_LEVELS.find((level) => level.toLowerCase() === raw) || "";
}

function normalizeProcess(value) {
  const raw = cleanString(value).toLowerCase();
  if (!raw) return "";

  if (raw.includes("washed") || raw.includes("wet")) return "Washed";
  if (raw.includes("natural") || raw.includes("dry")) return "Natural";
  if (raw.includes("honey") || raw.includes("pulped natural")) return "Honey";
  if (raw.includes("anaerobic") || raw.includes("carbonic")) return "Anaerobic";

  return PROCESSES.find((process) => process.toLowerCase() === raw) || "Other";
}

function normalizeWeight(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(Math.round(value));
  }

  const raw = cleanString(value);
  if (!raw) return "";

  const match = raw.match(/(\d+(?:\.\d+)?)/);
  if (!match) return "";

  return String(Math.round(Number(match[1])));
}

function normalizeStepDuration(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(Math.max(0, Math.round(value)));
  }

  const raw = cleanString(value);
  if (!raw) return "";

  if (raw.includes(":")) {
    const [minutesPart, secondsPart] = raw.split(":");
    const minutes = Number.parseInt(minutesPart || "0", 10);
    const seconds = Number.parseInt(secondsPart || "0", 10);
    if (!Number.isFinite(minutes) && !Number.isFinite(seconds)) return "";
    return String((Number.isFinite(minutes) ? minutes : 0) * 60 + (Number.isFinite(seconds) ? seconds : 0));
  }

  const match = raw.match(/(\d+(?:\.\d+)?)/);
  if (!match) return "";
  return String(Math.max(0, Math.round(Number(match[1]))));
}

function parseJsonPayload(text) {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) {
      throw new Error("Gemini returned a response, but it was not valid JSON.");
    }

    return JSON.parse(match[0]);
  }
}

function extractResponseText(data) {
  return data?.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim();
}

function canUseStorage() {
  return typeof window !== "undefined" && typeof window.sessionStorage !== "undefined";
}

function describeGeminiAvailability({ enabled, model, requiresPasscode, authenticated, networkExposed, error, statusCode }) {
  if (statusCode === null) {
    return {
      status: "checking",
      statusLabel: "Checking AI status",
      statusHint: "Checking whether the local Gemini services are reachable...",
      tone: "neutral",
    };
  }

  if (requiresPasscode && !authenticated) {
    return {
      status: "locked",
      statusLabel: "Gemini locked",
      statusHint: error || "Enter the shared Gemini passcode to unlock chat and image scanning on this device.",
      tone: "warning",
    };
  }

  if (statusCode === 502 || /FastAPI Gemini backend/i.test(error)) {
    return {
      status: "backend_offline",
      statusLabel: "Python AI backend offline",
      statusHint: "Start the FastAPI service with `npm run api:dev`, then refresh Roasti.",
      tone: "danger",
    };
  }

  if (!enabled) {
    return {
      status: "missing_key",
      statusLabel: "Gemini key missing",
      statusHint: "Add `GEMINI_API_KEY` to `.env.local`, then restart the Python AI backend and Vite.",
      tone: "warning",
    };
  }

  if (statusCode >= 400) {
    return {
      status: "error",
      statusLabel: "Gemini unavailable",
      statusHint: error || "Roasti could not verify Gemini right now.",
      tone: "danger",
    };
  }

  return {
    status: "ready",
    statusLabel: model ? `Gemini ready · ${model}` : "Gemini ready",
    statusHint: networkExposed
      ? "AI features are available through your local Roasti server."
      : "AI features are available on this device.",
    tone: "success",
  };
}

function buildGeminiHeaders() {
  const headers = {
    "Content-Type": "application/json",
  };
  const passcode = getStoredGeminiPasscode();

  if (passcode) {
    headers["x-roasti-passcode"] = passcode;
  }

  return headers;
}

function notifyGeminiAuthChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(GEMINI_AUTH_EVENT));
  }
}

export function getStoredGeminiPasscode() {
  if (!canUseStorage()) return "";
  return window.sessionStorage.getItem(GEMINI_PASSCODE_KEY) || "";
}

export function setStoredGeminiPasscode(passcode) {
  if (!canUseStorage()) return;
  window.sessionStorage.setItem(GEMINI_PASSCODE_KEY, passcode.trim());
  notifyGeminiAuthChanged();
}

export function clearStoredGeminiPasscode() {
  if (!canUseStorage()) return;
  window.sessionStorage.removeItem(GEMINI_PASSCODE_KEY);
  notifyGeminiAuthChanged();
}

export function useGeminiAvailability() {
  const [state, setState] = useState({
    enabled: null,
    model: "",
    requiresPasscode: false,
    authenticated: false,
    networkExposed: false,
    statusCode: null,
    status: "checking",
    statusLabel: "Checking AI status",
    statusHint: "Checking whether the local Gemini services are reachable...",
    tone: "neutral",
    error: "",
  });

  useEffect(() => {
    let cancelled = false;

    async function loadStatus() {
      try {
        const response = await fetch(GEMINI_STATUS_ENDPOINT, {
          headers: buildGeminiHeaders(),
        });
        const data = await response.json().catch(() => ({}));

        if (!cancelled) {
          const baseState = {
            enabled: Boolean(data?.enabled),
            model: typeof data?.model === "string" ? data.model : "",
            requiresPasscode: Boolean(data?.requiresPasscode),
            authenticated: response.ok ? Boolean(data?.authenticated ?? true) : false,
            networkExposed: Boolean(data?.networkExposed),
            statusCode: response.status,
            error: !response.ok && typeof data?.error === "string" ? data.error : "",
          };

          setState({
            ...baseState,
            ...describeGeminiAvailability(baseState),
          });
        }
      } catch {
        if (!cancelled) {
          const baseState = {
            enabled: false,
            model: "",
            requiresPasscode: false,
            authenticated: false,
            networkExposed: false,
            statusCode: 0,
            error: "Unable to reach the local AI status endpoint. Make sure Vite is still running.",
          };

          setState({
            ...baseState,
            ...describeGeminiAvailability(baseState),
          });
        }
      }
    }

    loadStatus();

    const handleAuthChange = () => {
      loadStatus();
    };

    if (typeof window !== "undefined") {
      window.addEventListener(GEMINI_AUTH_EVENT, handleAuthChange);
    }

    return () => {
      cancelled = true;
      if (typeof window !== "undefined") {
        window.removeEventListener(GEMINI_AUTH_EVENT, handleAuthChange);
      }
    };
  }, []);

  return state;
}

async function postJson(endpoint, body) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: buildGeminiHeaders(),
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    let message = `Gemini request failed (${response.status}).`;

    try {
      const errorBody = await response.json();
      message = errorBody?.error?.message || errorBody?.error || errorBody?.detail || message;
    } catch {}

    throw new Error(message);
  }

  return response.json();
}

async function postToGemini(body) {
  return postJson(GEMINI_ENDPOINT, body);
}

export async function extractBeanDetailsFromImage(file) {
  const inlineData = await fileToInlineData(file);

  const prompt = `
Extract coffee bag details from this image for a coffee journal.
Return JSON only with this exact shape:
{
  "name": string,
  "roaster": string,
  "origin": string,
  "variety": string,
  "roastLevel": string,
  "process": string,
  "weight": string,
  "notes": string,
  "links": string[]
}

Rules:
- Use empty strings when a field is unknown.
- roastLevel must be one of: ${ROAST_LEVELS.join(", ")}.
- process must be one of: ${PROCESSES.join(", ")}.
- weight should be grams only, as a plain number string like "250".
- notes should briefly summarize tasting notes, producer/farm, elevation, and processing details visible on the bag.
- links should include any website, QR destination, brew guide, or product URL visible on the bag. Use full URLs when possible.
- Prefer bag text over guesses.
- Do not include markdown fences or extra commentary.
`.trim();

  const data = await postToGemini({
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inlineData,
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: "application/json",
    },
  });
  const text = extractResponseText(data);

  if (!text) {
    throw new Error("Gemini did not return any bag details.");
  }

  const parsed = parseJsonPayload(text);

  return {
    name: cleanString(parsed?.name),
    roaster: cleanString(parsed?.roaster),
    origin: cleanString(parsed?.origin),
    variety: cleanString(parsed?.variety),
    roastLevel: normalizeRoastLevel(parsed?.roastLevel) || "Medium",
    process: normalizeProcess(parsed?.process) || "Washed",
    weight: normalizeWeight(parsed?.weight),
    notes: cleanString(parsed?.notes),
    links: normalizeLinks(parsed?.links),
  };
}

export async function extractRoastDetailsFromImage(file) {
  const inlineData = await fileToInlineData(file);

  const prompt = `
Extract green coffee details from this bag image for a home roast log.
Return JSON only with this exact shape:
{
  "greenBeanName": string,
  "origin": string,
  "variety": string,
  "process": string,
  "greenWeight": string,
  "notes": string
}

Rules:
- Use empty strings when a field is unknown.
- process must be one of: ${PROCESSES.join(", ")}.
- greenWeight should be grams only, as a plain number string like "300".
- notes should briefly summarize farm, producer, elevation, tasting notes, and any other bag details useful before roasting.
- Prefer visible bag text over guesses.
- Do not include markdown fences or extra commentary.
`.trim();

  const data = await postToGemini({
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inlineData,
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: "application/json",
    },
  });
  const text = extractResponseText(data);

  if (!text) {
    throw new Error("Gemini did not return any roast bag details.");
  }

  const parsed = parseJsonPayload(text);

  return {
    greenBeanName: cleanString(parsed?.greenBeanName),
    origin: cleanString(parsed?.origin),
    variety: cleanString(parsed?.variety),
    process: normalizeProcess(parsed?.process) || "",
    greenWeight: normalizeWeight(parsed?.greenWeight),
    notes: cleanString(parsed?.notes),
  };
}

export async function extractBrewRecipeFromImage(file) {
  const inlineData = await fileToInlineData(file);

  const prompt = `
Extract a coffee brew recipe from this screenshot or image.
Return JSON only with this exact shape:
{
  "name": string,
  "method": string,
  "dose": string,
  "water": string,
  "waterTemp": string,
  "brewTime": string,
  "grindSize": string,
  "notes": string,
  "steps": [
    {
      "label": string,
      "duration": string,
      "notes": string
    }
  ]
}

Rules:
- Use empty strings when a field is unknown.
- brewTime can stay in a human format like "2:30".
- step duration must be seconds only, as a plain number string like "30".
- steps should be ordered chronologically.
- notes should summarize any recipe context or instructions visible on the screenshot.
- Prefer visible text over guesses.
- Do not include markdown fences or extra commentary.
`.trim();

  const data = await postToGemini({
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inlineData,
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: "application/json",
    },
  });
  const text = extractResponseText(data);

  if (!text) {
    throw new Error("Gemini did not return any brew recipe details.");
  }

  const parsed = parseJsonPayload(text);

  return {
    name: cleanString(parsed?.name),
    method: cleanString(parsed?.method),
    dose: normalizeWeight(parsed?.dose),
    water: normalizeWeight(parsed?.water),
    waterTemp: normalizeWeight(parsed?.waterTemp),
    brewTime: cleanString(parsed?.brewTime),
    grindSize: cleanString(parsed?.grindSize),
    notes: cleanString(parsed?.notes),
    steps: Array.isArray(parsed?.steps)
      ? parsed.steps.map((step) => ({
          label: cleanString(step?.label),
          duration: normalizeStepDuration(step?.duration),
          notes: cleanString(step?.notes),
        })).filter((step) => step.label || step.duration || step.notes)
      : [],
  };
}

export async function sendCoffeeChat({ messages }) {
  const data = await postJson(GEMINI_CHAT_ENDPOINT, {
    messages,
  });
  const text = cleanString(data?.text);

  if (!text) {
    throw new Error("Gemini did not return a chat response.");
  }

  return text;
}
