export const JOURNAL_VERSION = 1;

export const JOURNAL_STORAGE_KEYS = {
  beans: "cf_beans",
  roastBeans: "cf_roast_beans",
  brews: "cf_brews",
  roasts: "cf_roasts",
  brewProfiles: "cf_brew_profiles",
  roastProfiles: "cf_roast_profiles",
};

function ensureArray(value) {
  return Array.isArray(value) ? value : [];
}

export function createEmptyJournal() {
  return {
    version: JOURNAL_VERSION,
    beans: [],
    roastBeans: [],
    brews: [],
    roasts: [],
    brewProfiles: [],
    roastProfiles: [],
  };
}

export function normalizeJournal(data) {
  const journal = createEmptyJournal();

  if (!data || typeof data !== "object") {
    return journal;
  }

  return {
    version: JOURNAL_VERSION,
    beans: ensureArray(data.beans),
    roastBeans: ensureArray(data.roastBeans),
    brews: ensureArray(data.brews),
    roasts: ensureArray(data.roasts),
    brewProfiles: ensureArray(data.brewProfiles),
    roastProfiles: ensureArray(data.roastProfiles),
  };
}

export function hasAnyJournalEntries(journal) {
  const normalized = normalizeJournal(journal);

  return (
    normalized.beans.length > 0
    || normalized.roastBeans.length > 0
    || normalized.brews.length > 0
    || normalized.roasts.length > 0
    || normalized.brewProfiles.length > 0
    || normalized.roastProfiles.length > 0
  );
}
