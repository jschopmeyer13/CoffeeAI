import { todayFn, uid } from "../constants/coffee.js";

export function isArchived(item) {
  return item?.status === "archived";
}

export function normalizePurchaseHistory(value, fallback = {}) {
  const entries = Array.isArray(value) ? value : [];
  const fallbackDate = fallback.purchaseDate || fallback.createdAt || "";
  const fallbackWeight = fallback.weight || "";
  const seededEntries = entries.length > 0
    ? entries
    : (fallbackDate || fallbackWeight
        ? [{
            id: `${fallback.id || "inventory"}-purchase-0`,
            date: fallbackDate,
            weight: fallbackWeight,
            notes: "",
          }]
        : []);

  return seededEntries
    .map((entry, index) => ({
      id: entry?.id || `${fallback.id || "inventory"}-purchase-${index}`,
      date: entry?.date || entry?.purchaseDate || "",
      weight: entry?.weight || "",
      notes: entry?.notes || "",
    }))
    .filter((entry) => entry.date || entry.weight || entry.notes)
    .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
}

export function buildPurchaseEntry({ date = todayFn(), weight = "", notes = "" } = {}) {
  return {
    id: uid(),
    date,
    weight,
    notes,
  };
}

export function buildManagedInventoryRecord({ nextFields, existingItem = null, mode = "create" }) {
  const base = existingItem || {};
  const purchaseDate = nextFields.purchaseDate || base.purchaseDate || todayFn();
  const weight = nextFields.weight || "";
  let purchaseHistory = normalizePurchaseHistory(base.purchaseHistory, base);

  if (mode === "repurchase") {
    purchaseHistory = normalizePurchaseHistory([
      ...purchaseHistory,
      buildPurchaseEntry({ date: purchaseDate, weight }),
    ], base);
  } else if (mode === "create") {
    purchaseHistory = normalizePurchaseHistory([
      buildPurchaseEntry({ date: purchaseDate, weight }),
    ], base);
  } else if (purchaseHistory.length === 0) {
    purchaseHistory = normalizePurchaseHistory([
      buildPurchaseEntry({ date: purchaseDate, weight }),
    ], base);
  } else {
    const nextHistory = [...purchaseHistory];
    const lastIndex = nextHistory.length - 1;
    nextHistory[lastIndex] = {
      ...nextHistory[lastIndex],
      date: purchaseDate || nextHistory[lastIndex].date,
      weight: weight || nextHistory[lastIndex].weight,
    };
    purchaseHistory = normalizePurchaseHistory(nextHistory, base);
  }

  return {
    ...base,
    ...nextFields,
    purchaseDate,
    weight,
    status: mode === "repurchase" ? "active" : nextFields.status || base.status || "active",
    archivedAt: mode === "repurchase" ? "" : (nextFields.archivedAt ?? base.archivedAt ?? ""),
    purchaseHistory,
  };
}
