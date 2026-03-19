import { createEmptyJournal, hasAnyJournalEntries, JOURNAL_STORAGE_KEYS, normalizeJournal } from "./journal.js";

const canUseStorage = () => typeof window !== "undefined" && typeof window.localStorage !== "undefined";

function loadJsonFromLocalStorage(key) {
  if (!canUseStorage()) return [];

  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function loadLegacyLocalJournal() {
  return normalizeJournal({
    beans: loadJsonFromLocalStorage(JOURNAL_STORAGE_KEYS.beans),
    roastBeans: loadJsonFromLocalStorage(JOURNAL_STORAGE_KEYS.roastBeans),
    brews: loadJsonFromLocalStorage(JOURNAL_STORAGE_KEYS.brews),
    roasts: loadJsonFromLocalStorage(JOURNAL_STORAGE_KEYS.roasts),
    brewProfiles: loadJsonFromLocalStorage(JOURNAL_STORAGE_KEYS.brewProfiles),
    roastProfiles: loadJsonFromLocalStorage(JOURNAL_STORAGE_KEYS.roastProfiles),
  });
}

export function clearLegacyLocalJournal() {
  if (!canUseStorage()) return;

  Object.values(JOURNAL_STORAGE_KEYS).forEach((key) => {
    try {
      window.localStorage.removeItem(key);
    } catch {}
  });
}

export async function fetchJournal() {
  const response = await fetch("/api/journal");
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.error || `Journal request failed (${response.status}).`);
  }

  return {
    journal: normalizeJournal(data),
    source: response.headers.get("x-roasti-journal-source") || "file",
  };
}

export async function saveJournal(journal) {
  const response = await fetch("/api/journal", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(normalizeJournal(journal)),
  });
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.error || `Unable to save the shared journal (${response.status}).`);
  }

  return normalizeJournal(data || createEmptyJournal());
}

export { hasAnyJournalEntries };
