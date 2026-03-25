import { normalizePurchaseHistory } from "./inventory.js";

export const JOURNAL_VERSION = 2;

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

function normalizeInventoryItem(item) {
  if (!item || typeof item !== "object") {
    return null;
  }

  const purchaseHistory = normalizePurchaseHistory(item.purchaseHistory, item);
  const lastPurchase = purchaseHistory[purchaseHistory.length - 1] || null;
  const homeRoast = Boolean(item.homeRoast);

  return {
    ...item,
    links: ensureArray(item.links).filter(Boolean),
    notes: item.notes || "",
    imageDataUrl: item.imageDataUrl || "",
    purchaseDate: item.purchaseDate || lastPurchase?.date || "",
    weight: item.weight || lastPurchase?.weight || "",
    purchaseHistory,
    status: homeRoast ? "active" : (item.status === "archived" ? "archived" : "active"),
    archivedAt: homeRoast ? "" : (item.archivedAt || ""),
    updatedAt: item.updatedAt || item.createdAt || "",
  };
}

function normalizeInventoryCollection(value) {
  return ensureArray(value)
    .map((item) => normalizeInventoryItem(item))
    .filter(Boolean);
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
    beans: normalizeInventoryCollection(data.beans),
    roastBeans: normalizeInventoryCollection(data.roastBeans),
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
