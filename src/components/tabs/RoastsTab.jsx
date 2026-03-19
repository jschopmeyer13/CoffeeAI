import { useState } from "react";
import { C } from "../../constants/coffee.js";
import { Badge, Btn, Empty, Header, Stat } from "../ui.jsx";

function readHeatSetting(row) {
  return row?.temperature || row?.beanTemp || "--";
}

function readFanSetting(row) {
  return row?.fanSpeed || row?.airTemp || "--";
}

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

function WorkspaceCard({ title, sub, action, children }) {
  return (
    <div style={{ background: C.white, border: `1.5px solid ${C.border}`, borderRadius: 12, padding: 16 }}>
      <div className="mobile-split-row" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: C.muted, marginBottom: 6 }}>
            {title}
          </div>
          {sub && <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.5 }}>{sub}</div>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

function SectionButton({ active, children, onClick }) {
  return (
    <button
      onClick={onClick}
      className="roast-subtab-button"
      style={{
        padding: "10px 14px",
        borderRadius: 999,
        border: active ? `1.5px solid ${C.gold}` : `1.5px solid ${C.border}`,
        background: active ? "rgba(214, 170, 91, 0.18)" : C.white,
        color: active ? C.dark : C.muted,
        fontSize: 13,
        fontWeight: 700,
        letterSpacing: "0.03em",
        fontFamily: "inherit",
        cursor: "pointer",
        whiteSpace: "nowrap",
        transition: "background 0.16s ease, border-color 0.16s ease, color 0.16s ease",
      }}
    >
      {children}
    </button>
  );
}

function BeanCompactCard({ bean, expanded, onToggle }) {
  return (
    <div style={{ border: `1px solid ${C.borderLt}`, borderRadius: 12, padding: 12, background: "#fffdf7" }}>
      <div className="mobile-split-row" style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        {bean.imageDataUrl && (
          <img
            src={bean.imageDataUrl}
            alt={bean.name}
            style={{ width: 74, height: 74, objectFit: "cover", borderRadius: 10, border: `1px solid ${C.borderLt}`, flexShrink: 0 }}
          />
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: C.dark, marginBottom: 4, fontFamily: "'Playfair Display', serif" }}>{bean.name}</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
            {bean.process && <Badge label={bean.process} color={C.muted} />}
            {bean.origin && <Badge label={bean.origin} color={C.brown} />}
            {bean.variety && <Badge label={bean.variety} color="#5a7a5a" />}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <div style={{ fontSize: 12, color: C.muted }}>
              {bean.weight ? `${bean.weight}g` : "Weight not set"}
            </div>
            <Btn variant="ghost" onClick={onToggle}>
              {expanded ? "Less" : "Expand"}
            </Btn>
          </div>
        </div>
      </div>

      {expanded && (
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${C.borderLt}` }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12 }}>
            {bean.purchaseDate && <Stat label="Purchased" value={bean.purchaseDate} />}
            {bean.weight && <Stat label="Weight" value={`${bean.weight}g`} />}
            {bean.process && <Stat label="Process" value={bean.process} />}
            {bean.variety && <Stat label="Variety" value={bean.variety} />}
          </div>
          {bean.notes && <p style={{ margin: "12px 0 0", fontSize: 13, color: C.muted, lineHeight: 1.6 }}>{bean.notes}</p>}
          {bean.links?.length > 0 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
              {bean.links.map((link) => (
                <a key={link} href={link} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: C.accent, textDecoration: "none" }}>
                  {link}
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function RoastProfileCompactCard({ profile, expanded, onToggle, onEditProfile, onCopyProfile }) {
  return (
    <div style={{ border: `1px solid ${C.borderLt}`, borderRadius: 12, padding: 12, background: "#fffdf7" }}>
      <div className="mobile-split-row" style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: C.dark, marginBottom: 4, fontFamily: "'Playfair Display', serif" }}>{profile.name}</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
            {profile.targetRoastLevel && <Badge label={profile.targetRoastLevel} color="#8b4513" />}
            {profile.profileRows?.length > 0 && <Badge label={`${profile.profileRows.length} steps`} color={C.brown} />}
          </div>
          <div style={{ fontSize: 12, color: C.muted }}>
            {profile.updatedAt ? `Updated ${profile.updatedAt}` : profile.savedAt ? `Saved ${profile.savedAt}` : "No date yet"}
          </div>
        </div>
        <div className="mobile-inline-actions" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Btn variant="ghost" onClick={() => onCopyProfile(profile)}>
            Copy
          </Btn>
          <Btn variant="ghost" onClick={() => onEditProfile(profile)}>
            Edit
          </Btn>
          <Btn variant="ghost" onClick={onToggle}>
            {expanded ? "Less" : "Expand"}
          </Btn>
        </div>
      </div>

      {expanded && (
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${C.borderLt}` }}>
          {profile.notes && <p style={{ margin: "0 0 12px", fontSize: 13, color: C.muted, lineHeight: 1.6 }}>{profile.notes}</p>}
          {profile.profileRows?.length > 0 && (
            <div style={{ overflowX: "auto" }}>
              <table className="roast-table" style={{ width: "100%", borderCollapse: "collapse", minWidth: 440 }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: "left", padding: "0 0 8px", fontSize: 11, color: C.muted }}>Fan</th>
                    <th style={{ textAlign: "left", padding: "0 0 8px", fontSize: 11, color: C.muted }}>Heat</th>
                    <th style={{ textAlign: "left", padding: "0 0 8px", fontSize: 11, color: C.muted }}>Time</th>
                    <th style={{ textAlign: "left", padding: "0 0 8px", fontSize: 11, color: C.muted }}>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {profile.profileRows.map((row, index) => (
                    <tr key={`${profile.id}-row-${index}`} style={{ borderTop: `1px solid ${C.borderLt}` }}>
                      <td style={{ padding: "8px 0", fontSize: 13, color: C.dark }}>{readFanSetting(row)}</td>
                      <td style={{ padding: "8px 0", fontSize: 13, color: C.dark }}>{readHeatSetting(row)}</td>
                      <td style={{ padding: "8px 0", fontSize: 13, color: C.dark }}>{row.time || "--:--"}</td>
                      <td style={{ padding: "8px 0", fontSize: 13, color: C.muted }}>{row.description || row.notes || ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CompletedRoastCompactCard({ roast, expanded, onToggle }) {
  const loss = roast.greenWeight && roast.finalWeight
    ? ((1 - parseFloat(roast.finalWeight) / parseFloat(roast.greenWeight)) * 100).toFixed(1)
    : null;
  const dtr = roast.developmentTime && roast.duration
    ? ((parseFloat(roast.developmentTime) / 60 / parseFloat(roast.duration)) * 100).toFixed(1)
    : null;

  return (
    <div style={{ background: C.white, border: `1.5px solid ${C.border}`, borderRadius: 12, padding: "16px 18px" }}>
      <div className="mobile-split-row" style={{ display: "flex", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 180 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 7, flexWrap: "wrap" }}>
            <Badge label={roast.targetRoastLevel || "Roast"} color="#8b4513" />
            <span style={{ fontSize: 12, color: C.muted }}>{roast.date}</span>
          </div>
          <p style={{ margin: "0 0 3px", fontSize: 15, fontWeight: 700, color: C.dark, fontFamily: "'Playfair Display', serif" }}>{roast.greenBeanName}</p>
          {roast.origin && <p style={{ margin: 0, fontSize: 13, color: C.muted }}>{roast.origin}</p>}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
            {roast.process && <Badge label={roast.process} color={C.muted} />}
            {roast.variety && <Badge label={roast.variety} color="#5a7a5a" />}
            {roast.roastProfileName && <Badge label={roast.roastProfileName} color={C.brown} />}
          </div>
        </div>
        <div style={{ display: "flex", gap: 18, flexShrink: 0, flexWrap: "wrap" }}>
          {roast.duration && <Stat label="Duration" value={`${roast.duration} min`} />}
          {roast.firstCrack && <Stat label="1C" value={`${roast.firstCrack} min`} />}
          {loss && <Stat label="Loss" value={`${loss}%`} />}
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginTop: 12, flexWrap: "wrap" }}>
        <div style={{ fontSize: 12, color: C.muted }}>
          {dtr ? `DTR ${dtr}%` : roast.developmentClock ? `Development ${roast.developmentClock}` : "Tap to view full roast details"}
        </div>
        <Btn variant="ghost" onClick={onToggle}>
          {expanded ? "Less" : "Expand"}
        </Btn>
      </div>

      {expanded && (
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${C.borderLt}` }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12, marginBottom: roast.profileRows?.length ? 12 : 0 }}>
            {roast.greenWeight && <Stat label="Green" value={`${roast.greenWeight}g`} />}
            {roast.finalWeight && <Stat label="Final" value={`${roast.finalWeight}g`} />}
            {roast.developmentClock && <Stat label="Dev Clock" value={roast.developmentClock} />}
            {dtr && <Stat label="DTR" value={`${dtr}%`} />}
          </div>
          {roast.profileRows?.length > 0 && (
            <div style={{ overflowX: "auto" }}>
              <table className="roast-table" style={{ width: "100%", borderCollapse: "collapse", minWidth: 440 }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: "left", padding: "0 0 8px", fontSize: 11, color: C.muted }}>Fan</th>
                    <th style={{ textAlign: "left", padding: "0 0 8px", fontSize: 11, color: C.muted }}>Heat</th>
                    <th style={{ textAlign: "left", padding: "0 0 8px", fontSize: 11, color: C.muted }}>Time</th>
                    <th style={{ textAlign: "left", padding: "0 0 8px", fontSize: 11, color: C.muted }}>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {roast.profileRows.map((row, index) => (
                    <tr key={`${roast.id}-row-${index}`} style={{ borderTop: `1px solid ${C.borderLt}` }}>
                      <td style={{ padding: "8px 0", fontSize: 13, color: C.dark }}>{readFanSetting(row)}</td>
                      <td style={{ padding: "8px 0", fontSize: 13, color: C.dark }}>{readHeatSetting(row)}</td>
                      <td style={{ padding: "8px 0", fontSize: 13, color: C.dark }}>{row.time || "--:--"}</td>
                      <td style={{ padding: "8px 0", fontSize: 13, color: C.muted }}>{row.description || row.notes || ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {roast.notes && <p style={{ margin: "12px 0 0", fontSize: 13, color: C.muted, lineHeight: 1.6 }}>{roast.notes}</p>}
        </div>
      )}
    </div>
  );
}

export default function RoastsTab({
  roastBeans,
  roasts,
  roastProfiles,
  onAddBean,
  onCreateProfile,
  onEditProfile,
  onCopyProfile,
  onActiveRoast,
}) {
  const [activeSection, setActiveSection] = useState("overview");
  const [expandedBeanIds, setExpandedBeanIds] = useState({});
  const [expandedProfileIds, setExpandedProfileIds] = useState({});
  const [expandedRoastIds, setExpandedRoastIds] = useState({});

  const sortedBeans = [...roastBeans].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  const sortedProfiles = [...roastProfiles].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  const sortedRoasts = [...roasts].sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  const overviewBeans = sortedBeans.slice(0, 3);
  const overviewProfiles = sortedProfiles.slice(0, 3);
  const overviewRoasts = sortedRoasts.slice(0, 3);

  const toggleExpanded = (setter, id) => setter((prev) => ({ ...prev, [id]: !prev[id] }));

  const sectionButtons = [
    { id: "overview", label: `Overview (${roasts.length})` },
    { id: "beans", label: `Green Beans (${roastBeans.length})` },
    { id: "profiles", label: `Roast Profiles (${roastProfiles.length})` },
    { id: "history", label: `Completed Roasts (${roasts.length})` },
  ];

  return (
    <div>
      <Header
        title="Roast Workspace"
        sub={`${roastBeans.length} green beans · ${roastProfiles.length} profiles · ${roasts.length} completed roasts`}
      />

      <div className="roast-subtab-strip" style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 6, marginBottom: 18 }}>
        {sectionButtons.map((section) => (
          <SectionButton key={section.id} active={activeSection === section.id} onClick={() => setActiveSection(section.id)}>
            {section.label}
          </SectionButton>
        ))}
      </div>

      {activeSection === "overview" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
            <ActionCard
              title="1. Add Green Bean"
              sub="Save a green coffee with bag photo scanning so you can roast it later."
              buttonLabel="+ Add Bean"
              onClick={onAddBean}
            />
            <ActionCard
              title="2. Roast Profiles"
              sub="Create and edit named roast profiles with heat, fan, and timing steps."
              buttonLabel="+ Create Profile"
              onClick={onCreateProfile}
            />
            <ActionCard
              title="3. Active Roast"
              sub="Choose a saved bean, optionally load a roast profile, then roast live with timer, first crack tracking, and notes."
              buttonLabel="+ Start Roast"
              onClick={onActiveRoast}
              disabled={roastBeans.length === 0}
            />
          </div>

          <div className="mobile-stack-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <WorkspaceCard
              title="Green Bean Library"
              sub={roastBeans.length === 0 ? "No green beans saved yet." : "Recent green beans ready to roast."}
              action={<Btn variant="ghost" onClick={() => setActiveSection("beans")}>View all</Btn>}
            >
              {overviewBeans.length === 0 ? (
                <div style={{ fontSize: 13, color: C.muted }}>Add your first green bean to start building the library.</div>
              ) : (
                <div style={{ display: "grid", gap: 10 }}>
                  {overviewBeans.map((bean) => (
                    <BeanCompactCard
                      key={bean.id}
                      bean={bean}
                      expanded={!!expandedBeanIds[bean.id]}
                      onToggle={() => toggleExpanded(setExpandedBeanIds, bean.id)}
                    />
                  ))}
                </div>
              )}
            </WorkspaceCard>

            <WorkspaceCard
              title="Saved Roast Profiles"
              sub={roastProfiles.length === 0 ? "No roast profiles saved yet." : "Recent profiles you can reuse or adjust."}
              action={<Btn variant="ghost" onClick={() => setActiveSection("profiles")}>View all</Btn>}
            >
              {overviewProfiles.length === 0 ? (
                <div style={{ fontSize: 13, color: C.muted }}>Create a roast profile to guide active roasts.</div>
              ) : (
                <div style={{ display: "grid", gap: 10 }}>
                  {overviewProfiles.map((profile) => (
                    <RoastProfileCompactCard
                      key={profile.id}
                      profile={profile}
                      expanded={!!expandedProfileIds[profile.id]}
                      onToggle={() => toggleExpanded(setExpandedProfileIds, profile.id)}
                      onEditProfile={onEditProfile}
                      onCopyProfile={onCopyProfile}
                    />
                  ))}
                </div>
              )}
            </WorkspaceCard>
          </div>

          <WorkspaceCard
            title="Completed Roasts"
            sub={roasts.length === 0 ? "No completed roasts logged yet." : "Your most recent completed roasts."}
            action={<Btn variant="ghost" onClick={() => setActiveSection("history")}>View all</Btn>}
          >
            {overviewRoasts.length === 0 ? (
              <Empty
                icon="🔥"
                title="No roasts logged"
                sub="Add a green bean, create a profile, and start your first active roast."
                onAdd={roastBeans.length > 0 ? onActiveRoast : null}
                addLabel="Start Roast"
              />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {overviewRoasts.map((roast) => (
                  <CompletedRoastCompactCard
                    key={roast.id}
                    roast={roast}
                    expanded={!!expandedRoastIds[roast.id]}
                    onToggle={() => toggleExpanded(setExpandedRoastIds, roast.id)}
                  />
                ))}
              </div>
            )}
          </WorkspaceCard>
        </div>
      )}

      {activeSection === "beans" && (
        <WorkspaceCard
          title="Green Bean Library"
          sub="Compact cards keep the library easy to scan. Expand a bean for more details."
          action={<Btn onClick={onAddBean}>+ Add Bean</Btn>}
        >
          {sortedBeans.length === 0 ? (
            <div style={{ fontSize: 13, color: C.muted }}>No green beans saved yet.</div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {sortedBeans.map((bean) => (
                <BeanCompactCard
                  key={bean.id}
                  bean={bean}
                  expanded={!!expandedBeanIds[bean.id]}
                  onToggle={() => toggleExpanded(setExpandedBeanIds, bean.id)}
                />
              ))}
            </div>
          )}
        </WorkspaceCard>
      )}

      {activeSection === "profiles" && (
        <WorkspaceCard
          title="Roast Profiles"
          sub="Keep reusable profiles compact by default, then expand the ones you want to inspect."
          action={<Btn onClick={onCreateProfile}>+ Create Profile</Btn>}
        >
          {sortedProfiles.length === 0 ? (
            <div style={{ fontSize: 13, color: C.muted }}>No roast profiles saved yet.</div>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {sortedProfiles.map((profile) => (
                <RoastProfileCompactCard
                  key={profile.id}
                  profile={profile}
                  expanded={!!expandedProfileIds[profile.id]}
                  onToggle={() => toggleExpanded(setExpandedProfileIds, profile.id)}
                  onEditProfile={onEditProfile}
                  onCopyProfile={onCopyProfile}
                />
              ))}
            </div>
          )}
        </WorkspaceCard>
      )}

      {activeSection === "history" && (
        <WorkspaceCard
          title="Completed Roasts"
          sub="Recent roasts stay compact first, with schedules and notes only when you open them."
          action={roastBeans.length > 0 ? <Btn onClick={onActiveRoast}>+ Start Roast</Btn> : null}
        >
          {sortedRoasts.length === 0 ? (
            <Empty
              icon="🔥"
              title="No roasts logged"
              sub="Add a green bean, create a profile, and start your first active roast."
              onAdd={roastBeans.length > 0 ? onActiveRoast : null}
              addLabel="Start Roast"
            />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {sortedRoasts.map((roast) => (
                <CompletedRoastCompactCard
                  key={roast.id}
                  roast={roast}
                  expanded={!!expandedRoastIds[roast.id]}
                  onToggle={() => toggleExpanded(setExpandedRoastIds, roast.id)}
                />
              ))}
            </div>
          )}
        </WorkspaceCard>
      )}
    </div>
  );
}
