import { useMemo, useState } from "react";
import { C, ROAST_LEVELS } from "../../constants/coffee.js";
import { isArchived } from "../../lib/inventory.js";
import { Badge, Btn, Empty, Header, OverflowMenu, Panel, SectionTabs, Toolbar, Inp, Sel } from "../ui.jsx";

function readHeatSetting(row) {
  return row?.temperature || row?.beanTemp || "--";
}

function readFanSetting(row) {
  return row?.fanSpeed || row?.airTemp || "--";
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
  const [activeSection, setActiveSection] = useState("beans");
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
  const [expandedBeanIds, setExpandedBeanIds] = useState(() => new Set());
  const [expandedProfileIds, setExpandedProfileIds] = useState({});
  const [expandedRoastIds, setExpandedRoastIds] = useState(() => new Set());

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

  const activeBeans = visibleBeans.filter((bean) => !isArchived(bean));
  const archivedBeans = visibleBeans.filter((bean) => isArchived(bean));
  const beanFiltersActive = beanStatusFilter !== "active" || beanSort !== "recent";
  const profileFiltersActive = profileSort !== "recent";
  const roastFiltersActive = roastLevelFilter !== "all" || roastSort !== "recent";

  const sectionButtons = [
    { id: "beans", label: `Green Beans (${roastBeans.length})` },
    { id: "profiles", label: `Profiles (${roastProfiles.length})` },
    { id: "history", label: `Roasts (${roasts.length})` },
  ];

  const toggleBeanExpanded = (beanId) => {
    setExpandedBeanIds((prev) => {
      const next = new Set(prev);

      if (next.has(beanId)) {
        next.delete(beanId);
      } else {
        next.add(beanId);
      }

      return next;
    });
  };

  const toggleRoastExpanded = (roastId) => {
    setExpandedRoastIds((prev) => {
      const next = new Set(prev);

      if (next.has(roastId)) {
        next.delete(roastId);
      } else {
        next.add(roastId);
      }

      return next;
    });
  };

  return (
    <div>
      <Header
        eyebrow="Roasting"
        title="Roast Workspace"
        sub="Three tighter spaces: green beans, saved profiles, and roast history. Less jumping around, less scrolling on the phone."
        action={(
          <>
            <Btn variant="ghost" onClick={onCreateProfile}>Create Profile</Btn>
            {activeRoastBeanCount > 0 ? <Btn onClick={onActiveRoast}>Start Roast</Btn> : <Btn onClick={onAddBean}>Add Green Bean</Btn>}
          </>
        )}
      />

      <SectionTabs items={sectionButtons} value={activeSection} onChange={setActiveSection} />

      {activeSection === "beans" && (
        <div className="bean-library-layout">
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
            <Panel>
              <Empty
                title="No green beans match"
                sub="Try widening the filters or add a new green coffee to your queue."
                onAdd={onAddBean}
                addLabel="Add Green Bean"
              />
            </Panel>
          ) : (
            <>
              {activeBeans.length > 0 && (
                <section>
                  <div className="bean-library-section-head">
                    <div>
                      <div className="bean-library-section-head__eyebrow">Active green beans</div>
                      <h3 className="bean-library-section-head__title">Ready to roast</h3>
                    </div>
                    <div className="bean-library-section-head__count">{activeBeans.length} showing</div>
                  </div>

                  <div className="bean-gallery">
                    {activeBeans.map((bean) => {
                      const expanded = expandedBeanIds.has(bean.id);
                      const purchases = Array.isArray(bean.purchaseHistory) ? [...bean.purchaseHistory].reverse() : [];
                      const deleteDisabled = roasts.some((roast) => roast.beanId === bean.id);

                      return (
                        <article key={bean.id} className={`bean-card${expanded ? " is-expanded" : ""}`}>
                          <div className="bean-card__image-wrap">
                            {bean.imageDataUrl ? (
                              <img className="bean-card__image" src={bean.imageDataUrl} alt={bean.name} />
                            ) : (
                              <div className="bean-card__image bean-card__image--placeholder" aria-hidden="true">
                                <span>{(bean.name || "G").slice(0, 1)}</span>
                              </div>
                            )}

                            <div className="bean-card__badges">
                              {bean.process && <Badge label={bean.process} color="var(--muted)" subtle />}
                              {bean.weight && <Badge label={`${bean.weight}g`} color="var(--espresso)" subtle />}
                            </div>
                          </div>

                          <div className="bean-card__body">
                            <div className="bean-card__top">
                              <div style={{ minWidth: 0 }}>
                                <h3 className="bean-card__title">{bean.name}</h3>
                                <div className="bean-card__sub">
                                  {bean.origin || "Origin not set"}
                                  {bean.purchaseDate ? ` · ${bean.purchaseDate}` : ""}
                                </div>
                              </div>
                              <OverflowMenu
                                items={[
                                  { label: "Edit Bean", onClick: () => onEditBean(bean) },
                                  { label: "Archive Bean", onClick: () => onArchiveBean(bean) },
                                  {
                                    label: deleteDisabled ? "Delete Unavailable" : "Delete Bean",
                                    onClick: () => onDeleteBean(bean),
                                    disabled: deleteDisabled,
                                    danger: !deleteDisabled,
                                  },
                                ]}
                              />
                            </div>

                            <div className="bean-card__meta">
                              {bean.variety && <Badge label={bean.variety} color="var(--success)" subtle />}
                              {bean.weight && <Badge label={`${bean.weight}g`} color="var(--espresso)" subtle />}
                            </div>

                            <p className="bean-card__notes">
                              {bean.notes ? `${bean.notes.slice(0, 110)}${bean.notes.length > 110 ? "..." : ""}` : "No green coffee notes saved yet."}
                            </p>

                            <div className="bean-card__footer">
                              <div className="bean-card__stats">
                                <span>{purchases.length || 1} purchase{(purchases.length || 1) === 1 ? "" : "s"}</span>
                                {bean.updatedAt && <span>Updated {bean.updatedAt}</span>}
                              </div>
                              <Btn variant="ghost" onClick={() => toggleBeanExpanded(bean.id)}>
                                {expanded ? "Hide Details" : "Details"}
                              </Btn>
                            </div>

                            {expanded && (
                              <div className="bean-card__details">
                                {bean.notes && (
                                  <div style={{ color: "var(--muted)", fontSize: 13, lineHeight: 1.65 }}>{bean.notes}</div>
                                )}

                                <div className="bean-card__detail-grid">
                                  <div className="bean-card__detail">
                                    <span>Lifecycle</span>
                                    <strong>{bean.updatedAt ? `Updated ${bean.updatedAt}` : "Ready to roast"}</strong>
                                  </div>
                                  {bean.purchaseDate && (
                                    <div className="bean-card__detail">
                                      <span>Last purchase</span>
                                      <strong>{bean.purchaseDate}</strong>
                                    </div>
                                  )}
                                  {bean.weight && (
                                    <div className="bean-card__detail">
                                      <span>Current weight</span>
                                      <strong>{bean.weight}g</strong>
                                    </div>
                                  )}
                                </div>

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
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}

              {archivedBeans.length > 0 && (
                <Panel title="Archived Green Beans" sub="Older bags stay here without crowding the active roasting queue." action={<Btn onClick={onAddBean}>Add Green Bean</Btn>}>
                  <div className="collection-list">
                    {archivedBeans.map((bean) => {
                      const expanded = expandedBeanIds.has(bean.id);
                      const purchases = Array.isArray(bean.purchaseHistory) ? [...bean.purchaseHistory].reverse() : [];
                      const deleteDisabled = roasts.some((roast) => roast.beanId === bean.id);

                      return (
                        <article key={bean.id} className="library-row">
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
                                  <Badge label="Archived" color="var(--muted)" subtle />
                                  <OverflowMenu
                                    items={[
                                      { label: "Edit Bean", onClick: () => onEditBean(bean) },
                                      { label: "Repurchase Bean", onClick: () => onRepurchaseBean(bean) },
                                      {
                                        label: deleteDisabled ? "Delete Unavailable" : "Delete Bean",
                                        onClick: () => onDeleteBean(bean),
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
                            </div>
                          </div>

                          <div className="library-row__footer">
                            <div className="library-row__stats">
                              <span>{purchases.length || 1} purchase{(purchases.length || 1) === 1 ? "" : "s"}</span>
                              {bean.updatedAt && <span>Updated {bean.updatedAt}</span>}
                            </div>
                            <Btn variant="ghost" onClick={() => toggleBeanExpanded(bean.id)}>{expanded ? "Collapse" : "Details"}</Btn>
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
                    })}
                  </div>
                </Panel>
              )}
            </>
          )}
        </div>
      )}

      {activeSection === "profiles" && (
        <Panel title="Roast Profiles" sub="Profiles stay together in one place, with search first and details only when you need them." action={<Btn onClick={onCreateProfile}>Create Profile</Btn>}>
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
            <Empty
              title="No roast profiles match"
              sub="Create a profile or loosen the filters to bring one back into view."
              onAdd={onCreateProfile}
              addLabel="Create Profile"
            />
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
        <div className="bean-library-layout">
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
            <Panel>
              <Empty
                title="No roasts match"
                sub="Try a broader search or start your next roast."
                onAdd={activeRoastBeanCount > 0 ? onActiveRoast : null}
                addLabel="Start Roast"
              />
            </Panel>
          ) : (
            <section>
              <div className="bean-library-section-head">
                <div>
                  <div className="bean-library-section-head__eyebrow">Completed roasts</div>
                  <h3 className="bean-library-section-head__title">Recent batches</h3>
                </div>
                <div className="bean-library-section-head__count">{visibleRoasts.length} showing</div>
              </div>

              <div className="bean-gallery">
                {visibleRoasts.map((roast) => {
                  const expanded = expandedRoastIds.has(roast.id);
                  const loss = roast.greenWeight && roast.finalWeight
                    ? ((1 - parseFloat(roast.finalWeight) / parseFloat(roast.greenWeight)) * 100).toFixed(1)
                    : null;
                  const dtr = roast.developmentTime && roast.duration
                    ? ((parseFloat(roast.developmentTime) / 60 / parseFloat(roast.duration)) * 100).toFixed(1)
                    : null;

                  return (
                    <article key={roast.id} className={`bean-card${expanded ? " is-expanded" : ""}`}>
                      <div className="bean-card__image-wrap">
                        <div className="bean-card__image bean-card__image--placeholder" aria-hidden="true">
                          <span>{(roast.greenBeanName || "R").slice(0, 1)}</span>
                        </div>
                        <div className="bean-card__badges">
                          <Badge label={roast.targetRoastLevel || "Roast"} color="var(--accent)" />
                          {roast.roastProfileName && <Badge label={roast.roastProfileName} color="var(--espresso)" subtle />}
                        </div>
                      </div>

                      <div className="bean-card__body">
                        <div className="bean-card__top">
                          <div style={{ minWidth: 0 }}>
                            <h3 className="bean-card__title">{roast.greenBeanName || "Unknown bean"}</h3>
                            <div className="bean-card__sub">
                              {roast.origin || "Origin not set"}
                              {roast.date ? ` · ${roast.date}` : ""}
                            </div>
                          </div>
                          <Badge label="Completed" color="var(--muted)" subtle />
                        </div>

                        <div className="bean-card__meta">
                          {roast.process && <Badge label={roast.process} color="var(--muted)" subtle />}
                          {roast.variety && <Badge label={roast.variety} color="var(--success)" subtle />}
                        </div>

                        <p className="bean-card__notes">
                          {roast.notes ? `${roast.notes.slice(0, 110)}${roast.notes.length > 110 ? "..." : ""}` : "No roast notes saved yet."}
                        </p>

                        <div className="bean-card__footer">
                          <div className="bean-card__stats">
                            {roast.duration && <span>{roast.duration} min</span>}
                            {roast.firstCrack && <span>1C {roast.firstCrack} min</span>}
                            {loss && <span>{loss}% loss</span>}
                          </div>
                          <Btn variant="ghost" onClick={() => toggleRoastExpanded(roast.id)}>
                            {expanded ? "Hide Details" : "Details"}
                          </Btn>
                        </div>

                        {expanded && (
                          <div className="bean-card__details">
                            {roast.notes && (
                              <div style={{ color: "var(--muted)", fontSize: 13, lineHeight: 1.65 }}>{roast.notes}</div>
                            )}

                            <div className="bean-card__detail-grid">
                              {roast.duration && (
                                <div className="bean-card__detail">
                                  <span>Duration</span>
                                  <strong>{roast.duration} min</strong>
                                </div>
                              )}
                              {roast.firstCrack && (
                                <div className="bean-card__detail">
                                  <span>First crack</span>
                                  <strong>{roast.firstCrack} min</strong>
                                </div>
                              )}
                              {loss && (
                                <div className="bean-card__detail">
                                  <span>Weight loss</span>
                                  <strong>{loss}%</strong>
                                </div>
                              )}
                              {dtr && (
                                <div className="bean-card__detail">
                                  <span>DTR</span>
                                  <strong>{dtr}%</strong>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
