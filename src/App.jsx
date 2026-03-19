import { useEffect, useState } from "react";
import { C } from "./constants/coffee.js";
import { clearStoredGeminiPasscode, setStoredGeminiPasscode, useGeminiAvailability } from "./lib/gemini.js";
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
import { Btn, Inp, Modal } from "./components/ui.jsx";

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
    notes: [sourceBean?.notes, roast.notes].filter(Boolean).join("\n\n"),
    links: Array.isArray(sourceBean?.links) ? sourceBean.links : [],
    imageDataUrl: sourceBean?.imageDataUrl || "",
    homeRoast: true,
    sourceRoastId: roast.id,
    sourceRoastDate: roast.date || "",
    createdAt: roast.createdAt || roast.date || "",
  };
}

export default function App() {
  const [tab, setTab] = useState("beans");
  const [beans, setBeans] = useState([]);
  const [roastBeans, setRoastBeans] = useState([]);
  const [brews, setBrews] = useState([]);
  const [roasts, setRoasts] = useState([]);
  const [brewProfiles, setBrewProfiles] = useState([]);
  const [roastProfiles, setRoastProfiles] = useState([]);
  const [modal, setModal] = useState(null);
  const [editingBrewProfile, setEditingBrewProfile] = useState(null);
  const [brewProfileMode, setBrewProfileMode] = useState("create");
  const [editingRoastProfile, setEditingRoastProfile] = useState(null);
  const [roastProfileMode, setRoastProfileMode] = useState("create");
  const [ready, setReady] = useState(false);
  const [journalError, setJournalError] = useState("");
  const [geminiPasscode, setGeminiPasscode] = useState("");
  const [geminiAuthMessage, setGeminiAuthMessage] = useState("");
  const geminiAccess = useGeminiAvailability();

  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&display=swap";
    document.head.appendChild(link);

    return () => {
      document.head.removeChild(link);
    };
  }, []);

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
          setJournalError(error instanceof Error ? error.message : "Unable to load the shared journal.");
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

  const addBean = async (bean) => {
    try {
      await persistJournal(buildJournal({
        beans: [...beans, bean],
      }));
      setModal(null);
    } catch (error) {
      setJournalError(error instanceof Error ? error.message : "Unable to save the bean to the shared journal.");
    }
  };

  const addRoastBean = async (bean) => {
    try {
      await persistJournal(buildJournal({
        roastBeans: [...roastBeans, bean],
      }));
      setModal(null);
    } catch (error) {
      setJournalError(error instanceof Error ? error.message : "Unable to save the green bean to the shared journal.");
    }
  };

  const addBrew = async (brew) => {
    try {
      await persistJournal(buildJournal({
        brews: [...brews, brew],
      }));
      setModal(null);
    } catch (error) {
      setJournalError(error instanceof Error ? error.message : "Unable to save the brew to the shared journal.");
    }
  };

  const addRoast = async (roast) => {
    try {
      const sourceBean = roastBeans.find((bean) => bean.id === roast.beanId);
      const nextBeans = [...beans.filter((bean) => bean.sourceRoastId !== roast.id), buildBeanFromRoast(roast, sourceBean)];
      await persistJournal(buildJournal({
        beans: nextBeans,
        roasts: [...roasts, roast],
      }));
      setModal(null);
    } catch (error) {
      setJournalError(error instanceof Error ? error.message : "Unable to save the roast to the shared journal.");
    }
  };

  const saveBrewProfile = async (profile) => {
    const next = [...brewProfiles.filter((item) => item.id !== profile.id), profile].sort((a, b) => a.name.localeCompare(b.name));

    try {
      await persistJournal(buildJournal({
        brewProfiles: next,
      }));
      setEditingBrewProfile(null);
      setBrewProfileMode("create");
    } catch (error) {
      setJournalError(error instanceof Error ? error.message : "Unable to save the brew profile to the shared journal.");
    }
  };

  const saveRoastProfile = async (profile) => {
    const next = [...roastProfiles.filter((item) => item.id !== profile.id), profile].sort((a, b) => a.name.localeCompare(b.name));

    try {
      await persistJournal(buildJournal({
        roastProfiles: next,
      }));
      setEditingRoastProfile(null);
      setRoastProfileMode("create");
    } catch (error) {
      setJournalError(error instanceof Error ? error.message : "Unable to save the roast profile to the shared journal.");
    }
  };

  const tabs = [
    { id: "beans", label: "Beans", count: beans.length },
    { id: "brews", label: "Brews", count: brews.length },
    { id: "roasts", label: "Roasts", count: roasts.length },
    { id: "chat", label: "Chat", count: null },
  ];

  if (!ready) {
    return (
      <div
        style={{
          height: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: C.bg,
          fontFamily: "Georgia, serif",
          color: C.muted,
          fontSize: 16,
        }}
      >
        Loading your coffee journal...
      </div>
    );
  }

  return (
    <div className="app-shell" style={{ minHeight: "100vh", background: C.bg, fontFamily: "Georgia, serif" }}>
      <div style={{ background: C.dark, color: C.surface }}>
        <div className="app-header-inner" style={{ maxWidth: 920, margin: "0 auto", padding: "0 28px" }}>
          <div className="app-header-row" style={{ paddingTop: 22, paddingBottom: 0, display: "flex", alignItems: "flex-end", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
            <div>
              <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 22, color: C.gold, letterSpacing: "0.02em" }}>
                ☕ Coffee Schop
              </div>
              <div style={{ fontSize: 10, letterSpacing: "0.14em", textTransform: "uppercase", color: "#7a5a3a", marginTop: 2 }}>
                Coffee Journal
              </div>
            </div>
            <div style={{ fontSize: 12, color: "#5a3a1a", paddingBottom: 4 }}>
              {beans.length} beans · {brews.length} brews · {roasts.length} roasts
            </div>
          </div>
          <div className="app-tab-strip" style={{ display: "flex", gap: 0, marginTop: 14 }}>
            {tabs.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className="app-tab-button"
                style={{
                  padding: "11px 22px",
                  background: "none",
                  border: "none",
                  borderBottom: tab === item.id ? `2.5px solid ${C.gold}` : "2.5px solid transparent",
                  color: tab === item.id ? C.gold : "#7a5a3a",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "inherit",
                  letterSpacing: "0.04em",
                  transition: "color 0.15s",
                }}
              >
                {item.label}
                {item.count !== null && item.count > 0 && <span style={{ marginLeft: 6, fontSize: 11, opacity: 0.65 }}>({item.count})</span>}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="app-content" style={{ maxWidth: 920, margin: "0 auto", padding: "32px 28px" }}>
        {journalError && (
          <div
            style={{
              marginBottom: 18,
              padding: 16,
              background: "#fff0eb",
              border: "1.5px solid rgba(159, 58, 32, 0.25)",
              borderRadius: 12,
              color: "#7b2d19",
              fontSize: 13,
              lineHeight: 1.6,
            }}
          >
            Shared journal warning: {journalError}
          </div>
        )}
        {tab === "beans" && <BeansTab beans={beans} brews={brews} onAdd={() => setModal("bean")} />}
        {tab === "brews" && (
          <BrewsTab
            brews={brews}
            beans={beans}
            brewProfiles={brewProfiles}
            onCreateRecipe={() => {
              setEditingBrewProfile(null);
              setBrewProfileMode("create");
              setModal("brew-recipe");
            }}
            onEditRecipe={(profile) => {
              setEditingBrewProfile(profile);
              setBrewProfileMode("edit");
              setModal("brew-recipe");
            }}
            onCopyRecipe={(profile) => {
              setEditingBrewProfile(profile);
              setBrewProfileMode("copy");
              setModal("brew-recipe");
            }}
            onActiveBrew={() => setModal("active-brew")}
          />
        )}
        {tab === "roasts" && (
          <RoastsTab
            roastBeans={roastBeans}
            roasts={roasts}
            roastProfiles={roastProfiles}
            onAddBean={() => setModal("roast-bean")}
            onCreateProfile={() => {
              setEditingRoastProfile(null);
              setRoastProfileMode("create");
              setModal("roast-profile");
            }}
            onEditProfile={(profile) => {
              setEditingRoastProfile(profile);
              setRoastProfileMode("edit");
              setModal("roast-profile");
            }}
            onCopyProfile={(profile) => {
              setEditingRoastProfile(profile);
              setRoastProfileMode("copy");
              setModal("roast-profile");
            }}
            onActiveRoast={() => setModal("active-roast")}
          />
        )}
        {tab === "chat" && <ChatTab beans={beans} brews={brews} roasts={roasts} />}
      </div>

      {modal === "bean" && (
        <Modal title="Add New Bean" onClose={() => setModal(null)}>
          <BeanForm onSave={addBean} onClose={() => setModal(null)} />
        </Modal>
      )}
      {modal === "brew-recipe" && (
        <Modal
          title={brewProfileMode === "edit" ? "Edit Brew Recipe" : brewProfileMode === "copy" ? "Copy Brew Recipe" : "Create Brew Recipe"}
          onClose={() => setModal(null)}
          maxWidth={920}
        >
          <BrewRecipeForm profile={editingBrewProfile} mode={brewProfileMode} onSave={saveBrewProfile} onClose={() => setModal(null)} />
        </Modal>
      )}
      {modal === "active-brew" && (
        <Modal title="Active Brew" onClose={() => setModal(null)} maxWidth={920}>
          <ActiveBrewForm
            beans={beans}
            brewProfiles={brewProfiles}
            onSave={addBrew}
            onSaveProfile={saveBrewProfile}
            onClose={() => setModal(null)}
          />
        </Modal>
      )}
      {modal === "roast-bean" && (
        <Modal title="Add Green Bean" onClose={() => setModal(null)}>
          <RoastBeanForm onSave={addRoastBean} onClose={() => setModal(null)} />
        </Modal>
      )}
      {modal === "roast-profile" && (
        <Modal
          title={roastProfileMode === "edit" ? "Edit Roast Profile" : roastProfileMode === "copy" ? "Copy Roast Profile" : "Create Roast Profile"}
          onClose={() => setModal(null)}
          maxWidth={920}
        >
          <RoastProfileForm profile={editingRoastProfile} mode={roastProfileMode} onSave={saveRoastProfile} onClose={() => setModal(null)} />
        </Modal>
      )}
      {modal === "active-roast" && (
        <Modal title="Active Roast" onClose={() => setModal(null)} maxWidth={920}>
          <ActiveRoastForm
            beans={roastBeans}
            roastProfiles={roastProfiles}
            onSave={addRoast}
            onClose={() => setModal(null)}
          />
        </Modal>
      )}
      {geminiAccess.requiresPasscode && !geminiAccess.authenticated && (
        <Modal title="Unlock Gemini" onClose={() => {}} maxWidth={520}>
          <div>
            <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.6, marginBottom: 14 }}>
              Enter the shared passcode to enable chat and image scanning on this device.
            </div>
            {geminiAccess.statusHint && (
              <div
                style={{
                  marginBottom: 14,
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: geminiAccess.tone === "danger" ? "#fff1eb" : "#fff7ea",
                  border: geminiAccess.tone === "danger" ? "1px solid rgba(159, 58, 32, 0.18)" : `1px solid ${C.border}`,
                  fontSize: 12,
                  lineHeight: 1.5,
                  color: geminiAccess.tone === "danger" ? "#9f3a20" : C.muted,
                }}
              >
                {geminiAccess.statusLabel}: {geminiAccess.statusHint}
              </div>
            )}
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: C.muted, marginBottom: 5 }}>
                Gemini Passcode
              </div>
              <Inp
                type="password"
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
            <div className="mobile-form-actions" style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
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
