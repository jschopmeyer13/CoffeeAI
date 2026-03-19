export const roastStageTargets = [
  { label: "City", secondsAfterFirstCrack: 45 },
  { label: "City+", secondsAfterFirstCrack: 75 },
  { label: "Full City", secondsAfterFirstCrack: 105 },
  { label: "Full City+", secondsAfterFirstCrack: 135 },
  { label: "Vienna", secondsAfterFirstCrack: 165 },
];

export function emptyRoastProfileRow() {
  return {
    temperature: "",
    fanSpeed: "",
    time: "",
    description: "",
  };
}

export function formatClock(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds || 0));
  const minutes = String(Math.floor(safeSeconds / 60)).padStart(2, "0");
  const seconds = String(safeSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export function formatMinutes(totalSeconds) {
  if (!totalSeconds) return "";
  return (totalSeconds / 60).toFixed(2).replace(/\.00$/, "");
}

export function sanitizeLevelInput(value) {
  const digitsOnly = String(value ?? "").replace(/\D/g, "");
  if (!digitsOnly) return "";
  const parsed = Number.parseInt(digitsOnly, 10);
  const clamped = Math.min(9, Math.max(1, parsed));
  return String(clamped);
}

export function normalizeProfileRow(row) {
  return {
    temperature: sanitizeLevelInput(row?.temperature ?? row?.beanTemp ?? ""),
    fanSpeed: sanitizeLevelInput(row?.fanSpeed ?? row?.airTemp ?? ""),
    time: row?.time || "",
    description: row?.description || row?.notes || "",
  };
}

export function sanitizeProfileRows(rows) {
  return rows.map(normalizeProfileRow).filter((row) => row.temperature || row.fanSpeed || row.time);
}

export function parseClockString(value) {
  if (!value) return 0;
  const trimmed = String(value).trim();

  if (trimmed.includes(":")) {
    const [minutesPart, secondsPart] = trimmed.split(":");
    const minutes = Number.parseInt(minutesPart || "0", 10);
    const seconds = Number.parseInt(secondsPart || "0", 10);
    return (Number.isFinite(minutes) ? minutes : 0) * 60 + (Number.isFinite(seconds) ? seconds : 0);
  }

  const asNumber = Number.parseFloat(trimmed);
  if (!Number.isFinite(asNumber)) return 0;
  return Math.round(asNumber * 60);
}
