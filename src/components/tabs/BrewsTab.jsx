import { C } from "../../constants/coffee.js";
import { isEspressoMethod } from "../../lib/brew.js";
import { Badge, Btn, Empty, Header, StarRating, Stat } from "../ui.jsx";

function ActionCard({ title, sub, buttonLabel, onClick, disabled = false }) {
  return (
    <div
      style={{
        background: C.white,
        border: `1.5px solid ${C.border}`,
        borderRadius: 12,
        padding: 18,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 14,
      }}
    >
      <div>
        <div style={{ fontSize: 16, fontWeight: 700, color: C.dark, marginBottom: 6, fontFamily: "'Playfair Display', serif" }}>{title}</div>
        <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.5 }}>{sub}</div>
      </div>
      <div>
        <Btn onClick={onClick} disabled={disabled}>
          {buttonLabel}
        </Btn>
      </div>
    </div>
  );
}

export default function BrewsTab({ brews, beans, brewProfiles, onCreateRecipe, onEditRecipe, onCopyRecipe, onActiveBrew }) {
  const beanMap = Object.fromEntries(beans.map((bean) => [bean.id, bean]));
  const sortedBrews = [...brews].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div>
      <Header title="Brew Journal" sub={`${brews.length} session${brews.length !== 1 ? "s" : ""} recorded`} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14, marginBottom: 22 }}>
        <ActionCard
          title="1. Brew Recipes"
          sub="Create or import a reusable brew recipe, including timed brew steps and cues."
          buttonLabel="+ Create Recipe"
          onClick={onCreateRecipe}
        />
        <ActionCard
          title="2. Active Brew"
          sub="Choose a bean, optionally load a recipe, brew live with the timer, and save an adjusted version if you make changes."
          buttonLabel="+ Start Brew"
          onClick={onActiveBrew}
          disabled={beans.length === 0}
        />
      </div>

      <div style={{ marginBottom: 22, padding: 16, background: C.white, border: `1.5px solid ${C.border}`, borderRadius: 12 }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: C.muted, marginBottom: 10 }}>
          Saved Brew Recipes
        </div>
        {brewProfiles.length === 0 ? (
          <div style={{ fontSize: 13, color: C.muted }}>No brew recipes saved yet.</div>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {brewProfiles.map((profile) => (
                <div
                  key={profile.id}
                  className="mobile-split-row"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  border: `1px solid ${C.borderLt}`,
                  borderRadius: 10,
                  padding: "10px 12px",
                }}
              >
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: C.dark }}>{profile.name}</div>
                  <div style={{ fontSize: 12, color: C.muted }}>
                    {isEspressoMethod(profile.method)
                      ? [profile.method || "Recipe", profile.portafilterUsed, profile.grindSize ? `grind ${profile.grindSize}` : ""].filter(Boolean).join(" · ")
                      : `${profile.method || "Recipe"}${profile.steps?.length ? ` · ${profile.steps.length} steps` : ""}`}
                  </div>
                </div>
                <div className="mobile-inline-actions" style={{ display: "flex", gap: 8 }}>
                  <Btn variant="ghost" onClick={() => onCopyRecipe(profile)}>
                    Copy
                  </Btn>
                  <Btn variant="ghost" onClick={() => onEditRecipe(profile)}>
                    Edit
                  </Btn>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {sortedBrews.length === 0 ? (
        <Empty
          icon="📓"
          title="No brews logged"
          sub={beans.length === 0 ? "Add a bean first, then start brewing." : "Create a recipe or start an active brew session."}
          onAdd={beans.length > 0 ? onActiveBrew : null}
          addLabel="Start Brew"
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {sortedBrews.map((brew) => {
            const bean = beanMap[brew.beanId];
            const ratio = brew.dose && brew.water ? (parseFloat(brew.water) / parseFloat(brew.dose)).toFixed(1) : null;
            const espresso = isEspressoMethod(brew.method);

            return (
              <div key={brew.id} style={{ background: C.white, border: `1.5px solid ${C.border}`, borderRadius: 12, padding: "18px 22px" }}>
                <div className="mobile-split-row" style={{ display: "flex", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
                  <div style={{ flex: 1, minWidth: 180 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 7, flexWrap: "wrap" }}>
                      <Badge label={brew.method} />
                      <span style={{ fontSize: 12, color: C.muted }}>{brew.date}</span>
                      {brew.rating > 0 && <StarRating value={brew.rating} size={13} />}
                    </div>
                    <p style={{ margin: "0 0 3px", fontSize: 15, fontWeight: 700, color: C.dark, fontFamily: "'Playfair Display', serif" }}>
                      {bean?.name || "Unknown bean"}
                    </p>
                    {bean && <p style={{ margin: "0 0 6px", fontSize: 12, color: C.muted }}>{bean.roaster}</p>}
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: brew.tastingNotes ? 6 : 0 }}>
                      {brew.brewProfileName && <Badge label={brew.brewProfileName} color={C.brown} />}
                      {brew.steps?.length > 0 && !espresso && <Badge label={`${brew.steps.length} steps`} color={C.brown} />}
                      {espresso && brew.portafilterUsed && <Badge label={brew.portafilterUsed} color={C.brown} />}
                      {espresso && brew.didPreinfusion && <Badge label={`Preinfusion${brew.preinfusionSeconds ? ` ${brew.preinfusionSeconds}s` : ""}`} color={C.muted} />}
                    </div>
                    {brew.tastingNotes && <p style={{ margin: 0, fontSize: 13, color: C.muted, fontStyle: "italic" }}>{brew.tastingNotes}</p>}
                  </div>
                  <div style={{ display: "flex", gap: 18, flexShrink: 0, flexWrap: "wrap" }}>
                    {brew.dose && <Stat label="Dose" value={`${brew.dose}g`} />}
                    {espresso ? (
                      <>
                        {brew.portafilterUsed && <Stat label="Portafilter" value={brew.portafilterUsed} />}
                        {brew.brewTime && <Stat label="Shot Time" value={brew.brewTime} />}
                      </>
                    ) : (
                      <>
                        {ratio && <Stat label="Ratio" value={`1:${ratio}`} />}
                        {brew.waterTemp && <Stat label="Temp" value={`${brew.waterTemp}°C`} />}
                        {brew.brewTime && <Stat label="Time" value={brew.brewTime} />}
                      </>
                    )}
                    {brew.grindSize && <Stat label="Grind" value={brew.grindSize} />}
                  </div>
                </div>
                {brew.steps?.length > 0 && !espresso && (
                  <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${C.borderLt}` }}>
                    <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: C.muted, marginBottom: 8 }}>
                      Brew Steps
                    </div>
                    <div style={{ display: "grid", gap: 8 }}>
                      {brew.steps.map((step, index) => (
                        <div
                          key={`${brew.id}-step-${index}`}
                          className="mobile-step-grid"
                          style={{ display: "grid", gridTemplateColumns: "minmax(100px, 140px) minmax(90px, 110px) 1fr", gap: 12, fontSize: 13, color: C.dark }}
                        >
                          <div style={{ fontWeight: 700 }}>{step.label || `Step ${index + 1}`}</div>
                          <div style={{ color: C.muted }}>{step.duration ? `${step.duration}s` : "--"}</div>
                          <div style={{ color: C.muted }}>{step.notes || ""}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {brew.notes && (
                  <p style={{ margin: "12px 0 0", fontSize: 13, color: C.muted, paddingTop: 12, borderTop: `1px solid ${C.borderLt}` }}>{brew.notes}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
