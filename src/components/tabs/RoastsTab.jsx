import { useMemo, useState } from "react";
import { C, ROAST_LEVELS } from "../../constants/coffee.js";
import { isArchived } from "../../lib/inventory.js";
import { Badge, Btn, Empty, Header, MetricCard, OverflowMenu, Panel, SectionTabs, Stat, Toolbar, Inp, Sel } from "../ui.jsx";

function readHeatSetting(row) {
  return row?.temperature || row?.beanTemp || "--";
}

function readFanSetting(row) {
  return row?.fanSpeed || row?.airTemp || "--";
}

function ActionCard({ title, sub, buttonLabel, onClick, disabled = false }) {
  return (
    <div className="action-card">
      <div>
        <h3 className="action-card__title">{title}</h3>
        <p className="action-card__sub">{sub}</p>
      </div>
      <div>
        <Btn onClick={onClick} disabled={disabled}>
          {buttonLabel}
        </Btn>
      </div>
    </div>
  );
}

function sortInventory(items, sortValue) {
  const next = [...items];

  switch (sortValue) {
    case "name":
      return next.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    case "recent":
    default:
      return next.sort((a, b) => (b.updatedAt || b.createdAt || "").localeCompare(a.updatedAt || a.createdAt || ""));
  }
}

function sortProfiles(items, sortValue) {
  const next = [...items];

  switch (sortValue) {
    case "name":
      return next.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    case "steps":
      return next.sort((a, b) => (b.profileRows?.length || 0) - (a.profileRows?.length || 0));
    case "recent":
    default:
      return next.sort((a, b) => (b.updatedAt || b.savedAt || "").localeCompare(a.updatedAt || a.savedAt || ""));
  }
}

function sortRoasts(items, sortValue) {
  const next = [...items];

  switch (sortValue) {
    case "bean":
      return next.sort((a, b) => (a.greenBeanName || "").localeCompare(b.greenBeanName || ""));
    case "level":
      return next.sort((a, b) => (a.targetRoastLevel || "").localeCompare(b.targetRoastLevel || ""));
    case "recent":
    default:
      return next.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }
}

function InventoryRow({ bean, expanded, onToggle, onEdit, onArchive, onRepurchase, onDelete, deleteDisabled = false }) {
  const archived = isArchived(bean);
  const purchases = Array.isArray(bean.purchaseHistory) ? [...bean.purchaseHistory].reverse() : [];

  return (
    <article className="library-row">
      <div className="library-row__summary">
        {bean.imageDataUrl && (
          <div className="library-row__media">
            <img src={bean.imageDataUrl} alt={bean.name} />
          </div>
        )}

        <div className="library-row__body">
          <div className="library-row__top">
            <div style={{ minWidth: 0 }}>
              <h3 className="library-row__title">{bean.name}</h3>
              <div className="library-row__sub">
                {bean.origin || "Origin not set"}
                {bean.purchaseDate ? ` · Last purchased ${bean.purchaseDate}` : ""}
              </div>
            </div>
            <div className="mobile-inline-actions" style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {archived && <Badge label="Archived" color="var(--muted)" subtle />}
              <OverflowMenu
                items={[
                  { label: "Edit Bean", onClick: () => onEdit(bean) },
                  archived
                    ? { label: "Repurchase Bean", onClick: () => onRepurchase(bean) }
                    : { label: "Archive Bean", onClick: () => onArchive(bean) },
                  {
                    label: deleteDisabled ? "Delete Unavailable" : "Delete Bean",
                    onClick: () => onDelete(bean),
                    disabled: deleteDisabled,
                    danger: !deleteDisabled,
                  },
                ]}
              />
            </div>
          </div>

          <div className="library-row__meta">
            {bean.process && <Badge label={bean.process} color="var(--muted)" subtle />}
            {bean.variety && <Badge label={bean.variety} color="var(--success)" subtle />}
            {bean.weight && <Badge label={`${bean.weight}g`} color="var(--espresso)" subtle />}
          </div>

          {bean.notes && !expanded && (
            <p style={{ margin: "12px 0 0", color: "var(--muted)", fontSize: 13, lineHeight: 1.6 }}>
              {bean.notes.slice(0, 140)}{bean.notes.length > 140 ? "..." : ""}
            </p>
          )}
        </div>
      </div>

      <div className="library-row__footer">
        <div className="library-row__stats">
          <span>{purchases.length || 1} purchase{(purchases.length || 1) === 1 ? "" : "s"}</span>
          {bean.updatedAt && <span>Updated {bean.updatedAt}</span>}
        </div>
        <Btn variant="ghost" onClick={onToggle}>{expanded ? "Collapse" : "Details"}</Btn>
      </div>

      {expanded && (
        <div className="library-row__details">
          {bean.notes && <div style={{ color: "var(--muted)", fontSize: 13, lineHeight: 1.65 }}>{bean.notes}</div>}
          {purchases.length > 0 && (
            <div>
              <div className="panel__title" style={{ marginBottom: 10 }}>Purchase History</div>
              <div className="mini-history">
                {purchases.slice(0, 4).map((purchase) => (
                  <div key={purchase.id} className="mini-history__row">
                    <span>{purchase.date || "Undated purchase"}</span>
                    <span>{purchase.weight ? `${purchase.weight}g` : "Weight not set"}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function RoastProfileRow({ profile, expanded, onToggle, onEditProfile, onCopyProfile, onDeleteProfile }) {
  return (
    <article className="library-row">
      <div className="library-row__top">
        <div style={{ minWidth: 0 }}>
          <h3 className="library-row__title">{profile.name}</h3>
          <div className="library-row__sub">
            {profile.updatedAt ? `Updated ${profile.updatedAt}` : profile.savedAt ? `Saved ${profile.savedAt}` : "No date yet"}
          </div>
          <div className="library-row__meta">
            {profile.targetRoastLevel && <Badge label={profile.targetRoastLevel} color="var(--accent)" />}
            {profile.profileRows?.length > 0 && <Badge label={`${profile.profileRows.length} steps`} color="var(--muted)" subtle />}
          </div>
        </div>
        <div className="mobile-inline-actions" style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Btn variant="ghost" onClick={() => onCopyProfile(profile)}>Copy</Btn>
          <OverflowMenu
            items={[
              { label: "Edit Profile", onClick: () => onEditProfile(profile) },
              { label: "Delete Profile", onClick: () => onDeleteProfile(profile), danger: true },
            ]}
          />
        </div>
      </div>

      <div className="library-row__footer">
        <div className="library-row__stats">
          {profile.chargeTemp && <span>Charge {profile.chargeTemp}</span>}
          <span>{profile.profileRows?.length || 0} planned steps</span>
        </div>
        <Btn variant="ghost" onClick={onToggle}>{expanded ? "Collapse" : "Details"}</Btn>
      </div>

      {expanded && (
        <div className="library-row__details">
          {profile.notes && <div style={{ color: "var(--muted)", fontSize: 13, lineHeight: 1.65 }}>{profile.notes}</div>}
          {profile.profileRows?.length > 0 && (
            <div style={{ overflowX: "auto" }}>
              <table className="roast-table" style={{ minWidth: 420 }}>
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
                    <tr key={`${profile.id}-${index}`} style={{ borderTop: "1px solid var(--border-soft)" }}>
                      <td style={{ padding: "8px 0", fontSize: 13 }}>{readFanSetting(row)}</td>
                      <td style={{ padding: "8px 0", fontSize: 13 }}>{readHeatSetting(row)}</td>
                      <td style={{ padding: "8px 0", fontSize: 13 }}>{row.time || "--:--"}</td>
                      <td style={{ padding: "8px 0", fontSize: 13, color: C.muted }}>{row.description || row.notes || ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function CompletedRoastCard({ roast }) {
  const loss = roast.greenWeight && roast.finalWeight
    ? ((1 - parseFloat(roast.finalWeight) / parseFloat(roast.greenWeight)) * 100).toFixed(1)
    : null;
  const dtr = roast.developmentTime && roast.duration
    ? ((parseFloat(roast.developmentTime) / 60 / parseFloat(roast.duration)) * 100).toFixed(1)
    : null;

  return (
    <article className="history-card">
      <div className="history-card__top">
        <div style={{ minWidth: 0 }}>
          <div className="history-card__badges">
            <Badge label={roast.targetRoastLevel || "Roast"} color="var(--accent)" />
            <Badge label={roast.date} color="var(--muted)" subtle />
            {roast.roastProfileName && <Badge label={roast.roastProfileName} color="var(--espresso)" subtle />}
          </div>
          <h3 className="history-card__title">{roast.greenBeanName || "Unknown bean"}</h3>
          <div className="history-card__sub">{roast.origin || "Origin not set"}</div>
          <div className="history-card__badges" style={{ marginTop: 10 }}>
            {roast.process && <Badge label={roast.process} color="var(--muted)" subtle />}
            {roast.variety && <Badge label={roast.variety} color="var(--success)" subtle />}
          </div>
          {roast.notes && (
            <p style={{ margin: "10px 0 0", color: "var(--muted)", fontSize: 13, lineHeight: 1.65 }}>
              {roast.notes}
            </p>
          )}
        </div>
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          {roast.duration && <Stat label="Duration" value={`${roast.duration} min`} />}
          {roast.firstCrack && <Stat label="1C" value={`${roast.firstCrack} min`} />}
          {loss && <Stat label="Loss" value={`${loss}%`} />}
          {dtr && <Stat label="DTR" value={`${dtr}%`} />}
        </div>
      </div>
    </article>
  );
}

export default function RoastsTab({
  roastBeans,
  activeRoastBeanCount = roastBeans.length,
  roasts,
  roastProfiles,
  onAddBean,
  onEditBean,
  onArchiveBean,
  onRepurchaseBean,
  onDeleteBean,
  onCreateProfile,
  onEditProfile,
  onCopyProfile,
  onDeleteProfile,
  onActiveRoast,
}) {
  const [activeSection, setActiveSection] = useState("overview");
  const [beanSearch, setBeanSearch] = useState("");
  const [showBeanFilters, setShowBeanFilters] = useState(false);
  const [beanStatusFilter, setBeanStatusFilter] = useState("active");
  const [beanSort, setBeanSort] = useState("recent");
  const [profileSearch, setProfileSearch] = useState("");
  const [showProfileFilters, setShowProfileFilters] = useState(false);
  const [profileSort, setProfileSort] = useState("recent");
  const [roastSearch, setRoastSearch] = useState("");
  const [showRoastFilters, setShowRoastFilters] = useState(false);
  const [roastLevelFilter, setRoastLevelFilter] = useState("all");
  const [roastSort, setRoastSort] = useState("recent");
  const [expandedBeanIds, setExpandedBeanIds] = useState({});
  const [expandedProfileIds, setExpandedProfileIds] = useState({});

  const visibleBeans = useMemo(() => {
    const query = beanSearch.trim().toLowerCase();
    const next = roastBeans.filter((bean) => {
      const archived = isArchived(bean);
      const matchesStatus = beanStatusFilter === "all"
        ? true
        : beanStatusFilter === "archived"
          ? archived
          : !archived;
      const haystack = [bean.name, bean.origin, bean.variety, bean.process, bean.notes].join(" ").toLowerCase();
      return matchesStatus && (!query || haystack.includes(query));
    });

    return sortInventory(next, beanSort);
  }, [beanSearch, beanSort, beanStatusFilter, roastBeans]);

  const visibleProfiles = useMemo(() => {
    const query = profileSearch.trim().toLowerCase();
    const next = roastProfiles.filter((profile) => {
      const haystack = [profile.name, profile.targetRoastLevel, profile.notes].join(" ").toLowerCase();
      return !query || haystack.includes(query);
    });

    return sortProfiles(next, profileSort);
  }, [profileSearch, profileSort, roastProfiles]);

  const visibleRoasts = useMemo(() => {
    const query = roastSearch.trim().toLowerCase();
    const next = roasts.filter((roast) => {
      const matchesLevel = roastLevelFilter === "all" || roast.targetRoastLevel === roastLevelFilter;
      const haystack = [roast.greenBeanName, roast.origin, roast.roastProfileName, roast.notes].join(" ").toLowerCase();
      return matchesLevel && (!query || haystack.includes(query));
    });

    return sortRoasts(next, roastSort);
  }, [roastLevelFilter, roastSearch, roastSort, roasts]);

  const overviewBeans = visibleBeans.slice(0, 3);
  const overviewProfiles = visibleProfiles.slice(0, 3);
  const overviewRoasts = visibleRoasts.slice(0, 3);

  const activeGreenBeans = roastBeans.filter((bean) => !isArchived(bean)).length;
  const archivedGreenBeans = roastBeans.filter((bean) => isArchived(bean)).length;
  const beanFiltersActive = beanStatusFilter !== "active" || beanSort !== "recent";
  const profileFiltersActive = profileSort !== "recent";
  const roastFiltersActive = roastLevelFilter !== "all" || roastSort !== "recent";

  const sectionButtons = [
    { id: "overview", label: `Overview (${roasts.length})` },
    { id: "beans", label: `Green Beans (${roastBeans.length})` },
    { id: "profiles", label: `Profiles (${roastProfiles.length})` },
    { id: "history", label: `History (${roasts.length})` },
  ];

  return (
    <div>
      <Header
        eyebrow="Roasting"
        title="Roast Workspace"
        sub="Green coffee, roast plans, and recent batches arranged so you can scan them fast."
        action={activeRoastBeanCount > 0 ? <Btn onClick={onActiveRoast}>Start Roast</Btn> : <Btn onClick={onAddBean}>Add Green Bean</Btn>}
      />

      {/* <div className="metric-grid">
        <MetricCard label="Active Green Beans" value={activeGreenBeans} detail="What is ready for the next roast." />
        <MetricCard label="Archived Green Beans" value={archivedGreenBeans} detail="Older bags kept out of the active queue." />
        <MetricCard label="Saved Profiles" value={roastProfiles.length} detail="Repeatable roast plans, easy to scan." />
        <MetricCard label="Completed Roasts" value={roasts.length} detail="Each batch stays connected to your brew side." tone="warm" />
      </div> */}

      <SectionTabs items={sectionButtons} value={activeSection} onChange={setActiveSection} />

      {activeSection === "overview" && (
        <div style={{ display: "grid", gap: 18 }}>
          <div className="action-grid">
            <ActionCard
              title="Green Bean Library"
              sub="Keep green coffee tidy and bring favorites back without extra clutter."
              buttonLabel="Add Green Bean"
              onClick={onAddBean}
            />
            <ActionCard
              title="Roast Profiles"
              sub="Save the roast paths you trust and adjust them over time."
              buttonLabel="Create Profile"
              onClick={onCreateProfile}
            />
            <ActionCard
              title="Active Roast"
              sub="Run the next batch with fewer taps and save the useful details."
              buttonLabel="Start Roast"
              onClick={onActiveRoast}
              disabled={activeRoastBeanCount === 0}
            />
          </div>

          <div className="split-grid">
            <Panel title="Recent Green Beans" sub="A quick look at the beans still shaping your roasting queue." action={<Btn variant="ghost" onClick={() => setActiveSection("beans")}>View All</Btn>}>
              {overviewBeans.length === 0 ? (
                <div style={{ fontSize: 13, color: C.muted }}>No green beans saved yet.</div>
              ) : (
                <div className="collection-list">
                  {overviewBeans.map((bean) => (
                    <InventoryRow
                      key={bean.id}
                      bean={bean}
                      expanded={!!expandedBeanIds[bean.id]}
                      onToggle={() => setExpandedBeanIds((prev) => ({ ...prev, [bean.id]: !prev[bean.id] }))}
                      onEdit={onEditBean}
                  onArchive={onArchiveBean}
                  onRepurchase={onRepurchaseBean}
                  onDelete={onDeleteBean}
                      deleteDisabled={roasts.some((roast) => roast.beanId === bean.id)}
                    />
                  ))}
                </div>
              )}
            </Panel>

            <Panel title="Recent Profiles" sub="Open the ones you actually use instead of scanning a long wall of detail." action={<Btn variant="ghost" onClick={() => setActiveSection("profiles")}>View All</Btn>}>
              {overviewProfiles.length === 0 ? (
                <div style={{ fontSize: 13, color: C.muted }}>No roast profiles saved yet.</div>
              ) : (
                <div className="collection-list">
                  {overviewProfiles.map((profile) => (
                    <RoastProfileRow
                      key={profile.id}
                      profile={profile}
                      expanded={!!expandedProfileIds[profile.id]}
                      onToggle={() => setExpandedProfileIds((prev) => ({ ...prev, [profile.id]: !prev[profile.id] }))}
                      onEditProfile={onEditProfile}
                      onCopyProfile={onCopyProfile}
                      onDeleteProfile={onDeleteProfile}
                    />
                  ))}
                </div>
              )}
            </Panel>
          </div>

          <Panel title="Recent Completed Roasts" sub="Your latest roasts stay front and center without overwhelming the rest of the workspace." action={<Btn variant="ghost" onClick={() => setActiveSection("history")}>View All</Btn>}>
            {overviewRoasts.length === 0 ? (
              <Empty
                title="No roasts logged"
                sub="Add a green bean, create a profile, and start your first roast."
                onAdd={activeRoastBeanCount > 0 ? onActiveRoast : null}
                addLabel="Start Roast"
              />
            ) : (
              <div className="collection-list">
                {overviewRoasts.map((roast) => (
                  <CompletedRoastCard key={roast.id} roast={roast} />
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}

      {activeSection === "beans" && (
        <Panel title="Green Bean Library" sub="Archive and repurchase keep your roastable inventory accurate without losing context." action={<Btn onClick={onAddBean}>+ Add Green Bean</Btn>}>
          <div className="search-shell">
            <div className="search-shell__top">
              <Inp value={beanSearch} onChange={(event) => setBeanSearch(event.target.value)} placeholder="Search bean, origin, process, or notes" />
              <Btn variant="ghost" onClick={() => setShowBeanFilters((prev) => !prev)} className="search-shell__toggle">
                {showBeanFilters ? "Hide Filters" : beanFiltersActive ? "Filters On" : "More Filters"}
              </Btn>
            </div>

            {showBeanFilters && (
              <Toolbar className="search-shell__filters">
                <Sel value={beanStatusFilter} onChange={(event) => setBeanStatusFilter(event.target.value)}>
                  <option value="active">Active</option>
                  <option value="archived">Archived</option>
                  <option value="all">All statuses</option>
                </Sel>
                <Sel value={beanSort} onChange={(event) => setBeanSort(event.target.value)}>
                  <option value="recent">Sort: Recently Updated</option>
                  <option value="name">Sort: Name</option>
                </Sel>
              </Toolbar>
            )}
          </div>

          {visibleBeans.length === 0 ? (
            <div style={{ fontSize: 13, color: C.muted }}>No green beans match those filters.</div>
          ) : (
            <div className="collection-list">
              {visibleBeans.map((bean) => (
                <InventoryRow
                  key={bean.id}
                  bean={bean}
                  expanded={!!expandedBeanIds[bean.id]}
                  onToggle={() => setExpandedBeanIds((prev) => ({ ...prev, [bean.id]: !prev[bean.id] }))}
                  onEdit={onEditBean}
                  onArchive={onArchiveBean}
                  onRepurchase={onRepurchaseBean}
                  onDelete={onDeleteBean}
                  deleteDisabled={roasts.some((roast) => roast.beanId === bean.id)}
                />
              ))}
            </div>
          )}
        </Panel>
      )}

      {activeSection === "profiles" && (
        <Panel title="Roast Profiles" sub="Profiles stay compact first, then expand only when you need the full schedule." action={<Btn onClick={onCreateProfile}>+ Create Profile</Btn>}>
          <div className="search-shell">
            <div className="search-shell__top">
              <Inp value={profileSearch} onChange={(event) => setProfileSearch(event.target.value)} placeholder="Search profile, level, or notes" />
              <Btn variant="ghost" onClick={() => setShowProfileFilters((prev) => !prev)} className="search-shell__toggle">
                {showProfileFilters ? "Hide Filters" : profileFiltersActive ? "Filters On" : "More Filters"}
              </Btn>
            </div>

            {showProfileFilters && (
              <Toolbar className="search-shell__filters">
                <Sel value={profileSort} onChange={(event) => setProfileSort(event.target.value)}>
                  <option value="recent">Sort: Recently Updated</option>
                  <option value="name">Sort: Name</option>
                  <option value="steps">Sort: Most Steps</option>
                </Sel>
              </Toolbar>
            )}
          </div>

          {visibleProfiles.length === 0 ? (
            <div style={{ fontSize: 13, color: C.muted }}>No roast profiles match those filters.</div>
          ) : (
            <div className="collection-list">
              {visibleProfiles.map((profile) => (
                <RoastProfileRow
                  key={profile.id}
                  profile={profile}
                  expanded={!!expandedProfileIds[profile.id]}
                  onToggle={() => setExpandedProfileIds((prev) => ({ ...prev, [profile.id]: !prev[profile.id] }))}
                  onEditProfile={onEditProfile}
                  onCopyProfile={onCopyProfile}
                  onDeleteProfile={onDeleteProfile}
                />
              ))}
            </div>
          )}
        </Panel>
      )}

      {activeSection === "history" && (
        <Panel title="Completed Roasts" sub="Search the roast history by bean name, profile, or roast level." action={activeRoastBeanCount > 0 ? <Btn onClick={onActiveRoast}>+ Start Roast</Btn> : null}>
          <div className="search-shell">
            <div className="search-shell__top">
              <Inp value={roastSearch} onChange={(event) => setRoastSearch(event.target.value)} placeholder="Search bean, origin, profile, or roast notes" />
              <Btn variant="ghost" onClick={() => setShowRoastFilters((prev) => !prev)} className="search-shell__toggle">
                {showRoastFilters ? "Hide Filters" : roastFiltersActive ? "Filters On" : "More Filters"}
              </Btn>
            </div>

            {showRoastFilters && (
              <Toolbar className="search-shell__filters">
                <Sel value={roastLevelFilter} onChange={(event) => setRoastLevelFilter(event.target.value)}>
                  <option value="all">All roast levels</option>
                  {ROAST_LEVELS.map((level) => (
                    <option key={level} value={level}>{level}</option>
                  ))}
                </Sel>
                <Sel value={roastSort} onChange={(event) => setRoastSort(event.target.value)}>
                  <option value="recent">Sort: Recent</option>
                  <option value="bean">Sort: Bean</option>
                  <option value="level">Sort: Roast Level</option>
                </Sel>
              </Toolbar>
            )}
          </div>

          {visibleRoasts.length === 0 ? (
            <Empty
              title="No roasts match those filters"
              sub="Try a broader search or start your next roast."
              onAdd={activeRoastBeanCount > 0 ? onActiveRoast : null}
              addLabel="Start Roast"
            />
          ) : (
            <div className="collection-list">
              {visibleRoasts.map((roast) => (
                <CompletedRoastCard key={roast.id} roast={roast} />
              ))}
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}
