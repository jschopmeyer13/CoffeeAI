import { useEffect, useMemo, useRef, useState } from "react";
import { C, todayFn } from "./constants/coffee.js";
import { clearStoredGeminiPasscode, setStoredGeminiPasscode, useGeminiAvailability } from "./lib/gemini.js";
import { isArchived } from "./lib/inventory.js";
import { clearLegacyLocalJournal, fetchJournal, hasAnyJournalEntries, loadLegacyLocalJournal, saveJournal } from "./lib/storage.js";
import { createEmptyJournal } from "./lib/journal.js";
import BeanForm from "./components/forms/BeanForm.jsx";
import ActiveBrewForm from "./components/forms/ActiveBrewForm.jsx";
import BrewRecipeForm from "./components/forms/BrewRecipeForm.jsx";
import ActiveRoastForm from "./components/forms/ActiveRoastForm.jsx";
import RoastBeanForm from "./components/forms/RoastBeanForm.jsx";
import RoastProfileForm from "./components/forms/RoastProfileForm.jsx";
import BeansTab from "./components/tabs/BeansTab.jsx";
import BrewsTab from "./components/tabs/BrewsTab.jsx";
import RoastsTab from "./components/tabs/RoastsTab.jsx";
import ChatTab from "./components/tabs/ChatTab.jsx";
import { Btn, ConfirmDialog, Inp, Modal } from "./components/ui.jsx";

function normalizeHomeRoastLevel(value) {
  const raw = String(value || "").trim().toLowerCase();

  if (!raw) return "Medium";
  if (raw.includes("medium") && raw.includes("dark")) return "Medium-Dark";
  if (raw.includes("medium") && raw.includes("light")) return "Medium-Light";
  if (raw.includes("vienna") || raw.includes("french") || raw.includes("italian")) return "Dark";
  if (raw.includes("full city")) return "Medium-Dark";
  if (raw.includes("city+")) return "Medium";
  if (raw.includes("city")) return "Medium-Light";
  if (raw.includes("light")) return "Light";
  if (raw.includes("dark")) return "Dark";
  if (raw.includes("medium")) return "Medium";

  return "Medium";
}

function buildBeanFromRoast(roast, sourceBean) {
  return {
    id: `${roast.id}-bean`,
    name: roast.greenBeanName || sourceBean?.name || "Home Roast",
    origin: roast.origin || sourceBean?.origin || "",
    roaster: "Home Roasted",
    roastLevel: normalizeHomeRoastLevel(roast.targetRoastLevel),
    variety: roast.variety || sourceBean?.variety || "",
    process: roast.process || sourceBean?.process || "Other",
    purchaseDate: roast.date || "",
    weight: roast.finalWeight || "",
    purchaseHistory: [{
      id: `${roast.id}-purchase`,
      date: roast.date || "",
      weight: roast.finalWeight || "",
      notes: "",
    }],
    notes: [sourceBean?.notes, roast.notes].filter(Boolean).join("\n\n"),
    links: Array.isArray(sourceBean?.links) ? sourceBean.links : [],
    imageDataUrl: sourceBean?.imageDataUrl || "",
    homeRoast: true,
    sourceRoastId: roast.id,
    sourceRoastDate: roast.date || "",
    status: "active",
    archivedAt: "",
    createdAt: roast.createdAt || roast.date || "",
    updatedAt: roast.createdAt || roast.date || "",
  };
}

function upsertById(items, nextItem) {
  const existing = items.some((item) => item.id === nextItem.id);

  return existing
    ? items.map((item) => (item.id === nextItem.id ? nextItem : item))
    : [...items, nextItem];
}

function readErrorMessage(error, fallback) {
  return error instanceof Error ? error.message : fallback;
}

const MOBILE_DRAWER_TRANSITION_MS = 180;

export default function App() {
  const [page, setPage] = useState("beans");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mobileNavRendered, setMobileNavRendered] = useState(false);
  const [beans, setBeans] = useState([]);
  const [roastBeans, setRoastBeans] = useState([]);
  const [brews, setBrews] = useState([]);
  const [roasts, setRoasts] = useState([]);
  const [brewProfiles, setBrewProfiles] = useState([]);
  const [roastProfiles, setRoastProfiles] = useState([]);
  const [modal, setModal] = useState(null);
  const [ready, setReady] = useState(false);
  const [journalError, setJournalError] = useState("");
  const [geminiPasscode, setGeminiPasscode] = useState("");
  const [geminiAuthMessage, setGeminiAuthMessage] = useState("");
  const geminiAccess = useGeminiAvailability();
  const mobileNavCloseTimerRef = useRef(0);
  const mobileNavAnimationRef = useRef(0);

  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;700;800&family=Playfair+Display:wght@400;600;700&display=swap";
    document.head.appendChild(link);

    return () => {
      document.head.removeChild(link);
    };
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleEscape(event) {
      if (event.key === "Escape") {
        closeMobileNav();
      }
    }

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleEscape);
    };
  }, [mobileNavOpen]);

  useEffect(() => () => {
    window.clearTimeout(mobileNavCloseTimerRef.current);
    window.cancelAnimationFrame(mobileNavAnimationRef.current);
  }, []);

  const openMobileNav = () => {
    window.clearTimeout(mobileNavCloseTimerRef.current);
    setMobileNavRendered(true);
    mobileNavAnimationRef.current = window.requestAnimationFrame(() => {
      setMobileNavOpen(true);
    });
  };

  const closeMobileNav = () => {
    window.cancelAnimationFrame(mobileNavAnimationRef.current);
    setMobileNavOpen(false);
    window.clearTimeout(mobileNavCloseTimerRef.current);
    mobileNavCloseTimerRef.current = window.setTimeout(() => {
      setMobileNavRendered(false);
    }, MOBILE_DRAWER_TRANSITION_MS);
  };

  const applyJournal = (journal) => {
    setBeans(journal.beans);
    setRoastBeans(journal.roastBeans);
    setBrews(journal.brews);
    setRoasts(journal.roasts);
    setBrewProfiles(journal.brewProfiles);
    setRoastProfiles(journal.roastProfiles);
  };

  const buildJournal = (overrides = {}) => ({
    ...createEmptyJournal(),
    beans,
    roastBeans,
    brews,
    roasts,
    brewProfiles,
    roastProfiles,
    ...overrides,
  });

  const persistJournal = async (nextJournal) => {
    const savedJournal = await saveJournal(nextJournal);
    applyJournal(savedJournal);
    setJournalError("");
    return savedJournal;
  };

  const closeModal = () => setModal(null);

  useEffect(() => {
    let cancelled = false;

    async function loadSharedJournal() {
      try {
        const { journal, source } = await fetchJournal();
        let nextJournal = journal;

        if (source !== "file") {
          const legacyJournal = loadLegacyLocalJournal();

          if (hasAnyJournalEntries(legacyJournal)) {
            nextJournal = await saveJournal(legacyJournal);
            clearLegacyLocalJournal();
          }
        }

        if (!cancelled) {
          applyJournal(nextJournal);
        }
      } catch (error) {
        if (!cancelled) {
          const fallbackJournal = loadLegacyLocalJournal();
          applyJournal(fallbackJournal);
          setJournalError(readErrorMessage(error, "Unable to load the shared journal."));
        }
      } finally {
        if (!cancelled) {
          setReady(true);
        }
      }
    }

    loadSharedJournal();

    return () => {
      cancelled = true;
    };
  }, []);

  const activeBeans = useMemo(() => beans.filter((bean) => !isArchived(bean)), [beans]);
  const activeRoastBeans = useMemo(() => roastBeans.filter((bean) => !isArchived(bean)), [roastBeans]);

  const runJournalUpdate = async (buildNextJournal, errorMessage, onSuccess = closeModal) => {
    try {
      await persistJournal(buildNextJournal());
      onSuccess?.();
    } catch (error) {
      setJournalError(readErrorMessage(error, errorMessage));
    }
  };

  const saveBeanEntry = async (bean) => {
    await runJournalUpdate(
      () => buildJournal({ beans: upsertById(beans, bean) }),
      "Unable to save the bean to the shared journal.",
    );
  };

  const saveRoastBeanEntry = async (bean) => {
    await runJournalUpdate(
      () => buildJournal({ roastBeans: upsertById(roastBeans, bean) }),
      "Unable to save the green bean to the shared journal.",
    );
  };

  const addBrew = async (brew) => {
    await runJournalUpdate(
      () => buildJournal({ brews: [...brews, brew] }),
      "Unable to save the brew to the shared journal.",
    );
  };

  const addRoast = async (roast) => {
    await runJournalUpdate(
      () => {
        const sourceBean = roastBeans.find((bean) => bean.id === roast.beanId);
        const nextHomeRoastBean = buildBeanFromRoast(roast, sourceBean);
        const nextBeans = upsertById(beans.filter((bean) => bean.sourceRoastId !== roast.id), nextHomeRoastBean);

        return buildJournal({
          beans: nextBeans,
          roasts: [...roasts, roast],
        });
      },
      "Unable to save the roast to the shared journal.",
    );
  };

  const saveBrewProfile = async (profile) => {
    await runJournalUpdate(
      () => buildJournal({
        brewProfiles: upsertById(brewProfiles, profile).sort((a, b) => a.name.localeCompare(b.name)),
      }),
      "Unable to save the brew profile to the shared journal.",
    );
  };

  const saveRoastProfile = async (profile) => {
    await runJournalUpdate(
      () => buildJournal({
        roastProfiles: upsertById(roastProfiles, profile).sort((a, b) => a.name.localeCompare(b.name)),
      }),
      "Unable to save the roast profile to the shared journal.",
    );
  };

  const archiveInventoryItem = (collectionName, item, label) => {
    setModal({
      type: "confirm",
      title: `Archive ${label}?`,
      description: `This keeps ${label.toLowerCase()} searchable but removes it from default active selectors. You can repurchase it later to reactivate it.`,
      confirmLabel: "Archive",
      onConfirm: async () => {
        await runJournalUpdate(
          () => buildJournal({
            [collectionName]: (collectionName === "beans" ? beans : roastBeans).map((entry) => (
              entry.id === item.id
                ? {
                    ...entry,
                    status: "archived",
                    archivedAt: todayFn(),
                    updatedAt: todayFn(),
                  }
                : entry
            )),
          }),
          `Unable to archive ${label.toLowerCase()}.`,
        );
      },
    });
  };

  const deleteBean = (bean) => {
    if (bean.homeRoast) {
      setJournalError("Home roasted beans are derived from completed roasts and can only be managed from the roast history.");
      return;
    }

    if (brews.some((brew) => brew.beanId === bean.id)) {
      setJournalError("This bean has brew history, so it cannot be deleted. Archive it instead if you want to hide it from active workflows.");
      return;
    }

    setModal({
      type: "confirm",
      title: `Delete ${bean.name}?`,
      description: "This permanently removes the bean record from the shared journal. This cannot be undone.",
      confirmLabel: "Delete Bean",
      danger: true,
      onConfirm: async () => {
        await runJournalUpdate(
          () => buildJournal({ beans: beans.filter((item) => item.id !== bean.id) }),
          "Unable to delete the bean from the shared journal.",
        );
      },
    });
  };

  const deleteRoastBean = (bean) => {
    if (roasts.some((roast) => roast.beanId === bean.id)) {
      setJournalError("This green bean has roast history, so it cannot be deleted. Archive it instead if you want to keep the history but remove it from active inventory.");
      return;
    }

    setModal({
      type: "confirm",
      title: `Delete ${bean.name}?`,
      description: "This permanently removes the green bean record from the shared journal. This cannot be undone.",
      confirmLabel: "Delete Bean",
      danger: true,
      onConfirm: async () => {
        await runJournalUpdate(
          () => buildJournal({ roastBeans: roastBeans.filter((item) => item.id !== bean.id) }),
          "Unable to delete the green bean from the shared journal.",
        );
      },
    });
  };

  const deleteBrewProfile = (profile) => {
    setModal({
      type: "confirm",
      title: `Delete ${profile.name}?`,
      description: "Past brew logs keep their stored snapshot data, but this recipe will no longer be available to reuse.",
      confirmLabel: "Delete Recipe",
      danger: true,
      onConfirm: async () => {
        await runJournalUpdate(
          () => buildJournal({ brewProfiles: brewProfiles.filter((item) => item.id !== profile.id) }),
          "Unable to delete the brew recipe from the shared journal.",
        );
      },
    });
  };

  const deleteRoastProfile = (profile) => {
    setModal({
      type: "confirm",
      title: `Delete ${profile.name}?`,
      description: "Completed roasts keep their stored profile snapshot, but this reusable roast profile will be removed.",
      confirmLabel: "Delete Profile",
      danger: true,
      onConfirm: async () => {
        await runJournalUpdate(
          () => buildJournal({ roastProfiles: roastProfiles.filter((item) => item.id !== profile.id) }),
          "Unable to delete the roast profile from the shared journal.",
        );
      },
    });
  };

  const navItems = [
    { id: "beans", label: "Beans", shortLabel: "Beans", count: activeBeans.length },
    { id: "brews", label: "Brews", shortLabel: "Brews", count: brews.length },
    { id: "roasts", label: "Roasts", shortLabel: "Roasts", count: roasts.length },
    { id: "chat", label: "Chat", shortLabel: "Chat", count: null },
  ];

  const currentPageMeta = navItems.find((item) => item.id === page) || navItems[0];

  if (!ready) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          color: "var(--muted)",
          fontFamily: "var(--font-ui)",
          fontSize: 15,
        }}
      >
        Loading your coffee journal...
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <div className="app-sidebar__inner">
          <div className="app-brand">
            <div className="app-brand__mark" aria-hidden="true">R</div>
            <div className="app-brand__title">Roasti</div>
            <div className="app-brand__sub">Coffee Journal</div>
          </div>

          <nav className="app-sidebar__nav">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`app-nav__button${page === item.id ? " is-active" : ""}`}
                onClick={() => {
                  setPage(item.id);
                  closeMobileNav();
                }}
              >
                <span className="app-nav__label">
                  <span>{item.label}</span>
                </span>
                {item.count !== null && <span className="app-nav__count">{item.count}</span>}
              </button>
            ))}
          </nav>

          <div className="app-sidebar__footer">
            <div className="sidebar-note">
              <div className="sidebar-note__label">Live Inventory</div>
              <div className="sidebar-note__value">
                {activeBeans.length} brewable beans
                <br />
                {activeRoastBeans.length} roastable greens
              </div>
            </div>
            <div className="sidebar-note">
              <div className="sidebar-note__label">Journal Totals</div>
              <div className="sidebar-note__value">
                {brews.length} brews logged
                <br />
                {roasts.length} roasts completed
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <div className="app-mobile-bar">
          <div>
            <div className="app-mobile-bar__meta">Roasti</div>
            <h1 className="app-mobile-bar__title">{currentPageMeta.label}</h1>
          </div>
          <button
            type="button"
            className="app-mobile-menu-button"
            onClick={openMobileNav}
            aria-label="Open navigation menu"
          >
            <span className="app-mobile-menu-button__bars" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </button>
          <div className="app-mobile-bar__meta app-mobile-bar__summary">
            {activeBeans.length} beans · {brews.length} brews · {roasts.length} roasts
          </div>
        </div>

        <main className="app-main-inner">
          {journalError && (
            <div className="status-banner status-banner--danger">
              Shared journal warning: {journalError}
            </div>
          )}

          {page === "beans" && (
            <BeansTab
              beans={beans}
              brews={brews}
              onAdd={() => setModal({ type: "bean-form", mode: "create" })}
              onEdit={(bean) => setModal({ type: "bean-form", mode: "edit", item: bean })}
              onArchive={(bean) => archiveInventoryItem("beans", bean, bean.name)}
              onRepurchase={(bean) => setModal({ type: "bean-form", mode: "repurchase", item: bean })}
              onDelete={deleteBean}
            />
          )}

          {page === "brews" && (
            <BrewsTab
              brews={brews}
              beans={beans}
              brewableBeanCount={activeBeans.length}
              brewProfiles={brewProfiles}
              onCreateRecipe={() => setModal({ type: "brew-recipe-form", mode: "create" })}
              onEditRecipe={(profile) => setModal({ type: "brew-recipe-form", mode: "edit", item: profile })}
              onCopyRecipe={(profile) => setModal({ type: "brew-recipe-form", mode: "copy", item: profile })}
              onDeleteRecipe={deleteBrewProfile}
              onActiveBrew={() => setModal({ type: "active-brew" })}
            />
          )}

          {page === "roasts" && (
            <RoastsTab
              roastBeans={roastBeans}
              activeRoastBeanCount={activeRoastBeans.length}
              roasts={roasts}
              roastProfiles={roastProfiles}
              onAddBean={() => setModal({ type: "roast-bean-form", mode: "create" })}
              onEditBean={(bean) => setModal({ type: "roast-bean-form", mode: "edit", item: bean })}
              onArchiveBean={(bean) => archiveInventoryItem("roastBeans", bean, bean.name)}
              onRepurchaseBean={(bean) => setModal({ type: "roast-bean-form", mode: "repurchase", item: bean })}
              onDeleteBean={deleteRoastBean}
              onCreateProfile={() => setModal({ type: "roast-profile-form", mode: "create" })}
              onEditProfile={(profile) => setModal({ type: "roast-profile-form", mode: "edit", item: profile })}
              onCopyProfile={(profile) => setModal({ type: "roast-profile-form", mode: "copy", item: profile })}
              onDeleteProfile={deleteRoastProfile}
              onActiveRoast={() => setModal({ type: "active-roast" })}
            />
          )}

          {page === "chat" && <ChatTab beans={beans} brews={brews} roasts={roasts} />}
        </main>
      </div>

      {mobileNavRendered && (
        <div className={`app-mobile-drawer${mobileNavOpen ? " is-open" : ""}`}>
          <button type="button" className="app-mobile-drawer__scrim" onClick={closeMobileNav} aria-label="Close navigation menu" />
          <div className="app-mobile-drawer__panel">
            <div className="app-mobile-drawer__header">
              <div>
                <div className="app-mobile-bar__meta">Navigation</div>
                <div className="app-mobile-drawer__title">Roasti</div>
              </div>
              <button type="button" className="app-mobile-menu-button" onClick={closeMobileNav}>
                <span className="app-mobile-menu-button__close">Close</span>
              </button>
            </div>

            <nav className="app-mobile-drawer__nav">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`app-nav__button${page === item.id ? " is-active" : ""}`}
                  onClick={() => {
                    setPage(item.id);
                    closeMobileNav();
                  }}
                >
                  <span className="app-nav__label">
                    <span>{item.label}</span>
                  </span>
                  {item.count !== null && <span className="app-nav__count">{item.count}</span>}
                </button>
              ))}
            </nav>

            <div className="app-mobile-drawer__stats">
              <div className="sidebar-note">
                <div className="sidebar-note__label">Live Inventory</div>
                <div className="sidebar-note__value">
                  {activeBeans.length} brewable beans
                  <br />
                  {activeRoastBeans.length} roastable greens
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {modal?.type === "bean-form" && (
        <Modal title={modal.mode === "edit" ? "Edit Bean" : modal.mode === "repurchase" ? "Repurchase Bean" : "Add New Bean"} onClose={closeModal}>
          <BeanForm bean={modal.item} mode={modal.mode} onSave={saveBeanEntry} onClose={closeModal} />
        </Modal>
      )}

      {modal?.type === "roast-bean-form" && (
        <Modal title={modal.mode === "edit" ? "Edit Green Bean" : modal.mode === "repurchase" ? "Repurchase Green Bean" : "Add Green Bean"} onClose={closeModal}>
          <RoastBeanForm bean={modal.item} mode={modal.mode} onSave={saveRoastBeanEntry} onClose={closeModal} />
        </Modal>
      )}

      {modal?.type === "brew-recipe-form" && (
        <Modal
          title={modal.mode === "edit" ? "Edit Brew Recipe" : modal.mode === "copy" ? "Copy Brew Recipe" : "Create Brew Recipe"}
          onClose={closeModal}
          maxWidth={920}
        >
          <BrewRecipeForm profile={modal.item} mode={modal.mode} onSave={saveBrewProfile} onClose={closeModal} />
        </Modal>
      )}

      {modal?.type === "active-brew" && (
        <Modal title="Active Brew" onClose={closeModal} maxWidth={920}>
          <ActiveBrewForm
            beans={activeBeans}
            brewProfiles={brewProfiles}
            onSave={addBrew}
            onSaveProfile={saveBrewProfile}
            onClose={closeModal}
          />
        </Modal>
      )}

      {modal?.type === "roast-profile-form" && (
        <Modal
          title={modal.mode === "edit" ? "Edit Roast Profile" : modal.mode === "copy" ? "Copy Roast Profile" : "Create Roast Profile"}
          onClose={closeModal}
          maxWidth={920}
        >
          <RoastProfileForm profile={modal.item} mode={modal.mode} onSave={saveRoastProfile} onClose={closeModal} />
        </Modal>
      )}

      {modal?.type === "active-roast" && (
        <Modal title="Active Roast" onClose={closeModal} maxWidth={920}>
          <ActiveRoastForm
            beans={activeRoastBeans}
            roastProfiles={roastProfiles}
            onSave={addRoast}
            onClose={closeModal}
          />
        </Modal>
      )}

      {modal?.type === "confirm" && (
        <ConfirmDialog
          title={modal.title}
          description={modal.description}
          confirmLabel={modal.confirmLabel}
          danger={Boolean(modal.danger)}
          onCancel={closeModal}
          onConfirm={() => modal.onConfirm?.()}
        />
      )}

      {geminiAccess.requiresPasscode && !geminiAccess.authenticated && (
        <Modal title="Unlock Gemini" onClose={() => {}} maxWidth={520}>
          <div>
            <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.6, marginBottom: 14 }}>
              Enter the shared passcode to enable chat and image scanning on this device.
            </div>
            {geminiAccess.statusHint && (
              <div className={`status-banner ${geminiAccess.tone === "danger" ? "status-banner--danger" : "status-banner--muted"}`} style={{ marginBottom: 14 }}>
                {geminiAccess.statusLabel}: {geminiAccess.statusHint}
              </div>
            )}
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: C.muted, marginBottom: 5 }}>
                Gemini Passcode
              </div>
              <Inp
                type="password"
                name="roasti-gemini-shared-passcode"
                autoComplete="new-password"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                data-bwignore="true"
                data-1p-ignore="true"
                data-lpignore="true"
                value={geminiPasscode}
                onChange={(event) => {
                  setGeminiPasscode(event.target.value);
                  setGeminiAuthMessage("");
                }}
                placeholder="Enter shared passcode"
              />
            </div>
            {(geminiAuthMessage || geminiAccess.error) && (
              <div style={{ marginBottom: 14, fontSize: 12, color: geminiAccess.error ? "#9f3a20" : C.muted }}>
                {geminiAccess.error || geminiAuthMessage}
              </div>
            )}
            <div className="mobile-form-actions">
              <Btn
                onClick={() => {
                  if (!geminiPasscode.trim()) return;
                  setStoredGeminiPasscode(geminiPasscode);
                  setGeminiAuthMessage("Saved passcode for this browser session.");
                }}
              >
                Unlock Gemini
              </Btn>
              <Btn
                variant="ghost"
                onClick={() => {
                  clearStoredGeminiPasscode();
                  setGeminiPasscode("");
                  setGeminiAuthMessage("");
                }}
              >
                Reset
              </Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
