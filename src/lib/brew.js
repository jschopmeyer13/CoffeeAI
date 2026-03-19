export function emptyBrewStep() {
  return {
    label: "",
    duration: "",
    notes: "",
  };
}

export function isEspressoMethod(method) {
  return String(method || "").trim().toLowerCase() === "espresso";
}

export function formatBrewClock(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds || 0));
  const minutes = String(Math.floor(safeSeconds / 60)).padStart(2, "0");
  const seconds = String(safeSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export function sanitizeBrewSteps(steps) {
  return steps.filter((step) => step.label || step.duration || step.notes);
}

export function buildBrewStepTimeline(steps) {
  let cursor = 0;
  return sanitizeBrewSteps(steps).map((step) => {
    const duration = Number(step.duration || 0);
    const start = cursor;
    const end = cursor + duration;
    cursor = end;
    return {
      ...step,
      duration,
      start,
      end,
    };
  });
}
