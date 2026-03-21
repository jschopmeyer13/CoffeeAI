import { useMemo, useState } from "react";
import { C } from "../../constants/coffee.js";
import { isEspressoMethod } from "../../lib/brew.js";
import { Badge, Btn, Empty, Header, MetricCard, OverflowMenu, Panel, StarRating, Stat, Toolbar, Inp, Sel } from "../ui.jsx";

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

function sortProfiles(items, value) {
  const next = [...items];

  switch (value) {
    case "name":
      return next.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    case "method":
      return next.sort((a, b) => (a.method || "").localeCompare(b.method || ""));
    case "recent":
    default:
      return next.sort((a, b) => (b.updatedAt || b.savedAt || "").localeCompare(a.updatedAt || a.savedAt || ""));
  }
}

function sortBrews(items, value, beanMap) {
  const next = [...items];

  switch (value) {
    case "rating":
      return next.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    case "bean":
      return next.sort((a, b) => (beanMap[a.beanId]?.name || "").localeCompare(beanMap[b.beanId]?.name || ""));
    case "recent":
    default:
      return next.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }
}

export default function BrewsTab({
  brews,
  beans,
  brewableBeanCount = beans.length,
  brewProfiles,
  onCreateRecipe,
  onEditRecipe,
  onCopyRecipe,
  onDeleteRecipe,
  onActiveBrew,
}) {
  const [recipeSearch, setRecipeSearch] = useState("");
  const [showRecipeFilters, setShowRecipeFilters] = useState(false);
  const [recipeSort, setRecipeSort] = useState("recent");
  const [logSearch, setLogSearch] = useState("");
  const [showLogFilters, setShowLogFilters] = useState(false);
  const [methodFilter, setMethodFilter] = useState("all");
  const [logSort, setLogSort] = useState("recent");

  const beanMap = useMemo(() => Object.fromEntries(beans.map((bean) => [bean.id, bean])), [beans]);

  const visibleProfiles = useMemo(() => {
    const query = recipeSearch.trim().toLowerCase();
    const next = brewProfiles.filter((profile) => {
      const haystack = [profile.name, profile.method, profile.notes, profile.tastingNotes].join(" ").toLowerCase();
      return !query || haystack.includes(query);
    });

    return sortProfiles(next, recipeSort);
  }, [brewProfiles, recipeSearch, recipeSort]);

  const visibleBrews = useMemo(() => {
    const query = logSearch.trim().toLowerCase();
    const next = brews.filter((brew) => {
      const bean = beanMap[brew.beanId];
      const matchesMethod = methodFilter === "all" || brew.method === methodFilter;
      const haystack = [
        brew.method,
        brew.brewProfileName,
        brew.notes,
        brew.tastingNotes,
        bean?.name,
        bean?.roaster,
      ].join(" ").toLowerCase();

      return matchesMethod && (!query || haystack.includes(query));
    });

    return sortBrews(next, logSort, beanMap);
  }, [beanMap, brews, logSearch, logSort, methodFilter]);

  const espressoBrews = brews.filter((brew) => isEspressoMethod(brew.method)).length;
  const avgRating = brews.filter((brew) => brew.rating > 0).length
    ? (brews.filter((brew) => brew.rating > 0).reduce((total, brew) => total + brew.rating, 0) / brews.filter((brew) => brew.rating > 0).length).toFixed(1)
    : "—";
  const uniqueMethods = new Set(brews.map((brew) => brew.method).filter(Boolean)).size;
  const recipeFiltersActive = recipeSort !== "recent";
  const logFiltersActive = methodFilter !== "all" || logSort !== "recent";

  return (
    <div>
      <Header
        eyebrow="Brewing"
        title="Brew Journal"
        sub="Recipes, live brews, and recent cups in one quieter workspace."
      />

      {/* <div className="metric-grid">
        <MetricCard label="Saved Recipes" value={brewProfiles.length} detail="Keep your go-to recipes close." />
        <MetricCard label="Logged Brews" value={brews.length} detail="A searchable record of your cups." />
        <MetricCard label="Avg Rating" value={avgRating} detail="A simple signal for how things are tasting." />
        <MetricCard label="Espresso Sessions" value={espressoBrews} detail={`${uniqueMethods} methods logged overall.`} tone="warm" />
      </div> */}

      <div className="action-grid" style={{ marginBottom: 18 }}>
        <ActionCard
          title="Active Brew"
          sub="Start a fresh cup, load a recipe if you want, and save only what mattered."
          buttonLabel="Start Brew"
          onClick={onActiveBrew}
          disabled={brewableBeanCount === 0}
        />
      </div>


        <ActionCard
          title="Saved Brew Recipes"
          sub="Store the brews you trust so sleepy mornings need fewer decisions."
          buttonLabel="Create Recipe"
          onClick={onCreateRecipe}
        />
        
      <Panel title="Saved Brew Recipes" sub="Compact recipe rows keep reusable brew guidance easy to scan.">
        <div className="search-shell">
          <div className="search-shell__top">
            <Inp value={recipeSearch} onChange={(event) => setRecipeSearch(event.target.value)} placeholder="Search recipe name, method, or notes" />
            <Btn variant="ghost" onClick={() => setShowRecipeFilters((prev) => !prev)} className="search-shell__toggle">
              {showRecipeFilters ? "Hide Filters" : recipeFiltersActive ? "Filters On" : "More Filters"}
            </Btn>
          </div>

          {showRecipeFilters && (
            <Toolbar className="search-shell__filters">
              <Sel value={recipeSort} onChange={(event) => setRecipeSort(event.target.value)}>
                <option value="recent">Sort: Recently Updated</option>
                <option value="name">Sort: Name</option>
                <option value="method">Sort: Method</option>
              </Sel>
            </Toolbar>
          )}
        </div>

        {visibleProfiles.length === 0 ? (
          <div style={{ fontSize: 13, color: C.muted }}>No saved recipes match those filters yet.</div>
        ) : (
          <div className="collection-list">
            {visibleProfiles.map((profile) => (
              <article key={profile.id} className="library-row">
                <div className="library-row__top">
                  <div style={{ minWidth: 0 }}>
                    <h3 className="library-row__title">{profile.name}</h3>
                    <div className="library-row__sub">
                      {profile.method || "Recipe"}
                      {profile.updatedAt ? ` · Updated ${profile.updatedAt}` : profile.savedAt ? ` · Saved ${profile.savedAt}` : ""}
                    </div>
                    <div className="library-row__meta">
                      <Badge label={profile.method || "Recipe"} color="var(--accent)" />
                      {isEspressoMethod(profile.method) && profile.portafilterUsed && <Badge label={profile.portafilterUsed} color="var(--espresso)" subtle />}
                      {!isEspressoMethod(profile.method) && profile.steps?.length > 0 && <Badge label={`${profile.steps.length} steps`} color="var(--muted)" subtle />}
                    </div>
                  </div>
                  <div className="mobile-inline-actions" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <Btn variant="ghost" onClick={() => onCopyRecipe(profile)}>Copy</Btn>
                    <OverflowMenu
                      items={[
                        { label: "Edit Recipe", onClick: () => onEditRecipe(profile) },
                        { label: "Delete Recipe", onClick: () => onDeleteRecipe(profile), danger: true },
                      ]}
                    />
                  </div>
                </div>

                <div className="library-row__footer">
                  <div className="library-row__stats">
                    {profile.dose && <span>{profile.dose}g dose</span>}
                    {!isEspressoMethod(profile.method) && profile.water && <span>{profile.water}g water</span>}
                    {profile.brewTime && <span>{profile.brewTime}</span>}
                    {profile.grindSize && <span>Grind {profile.grindSize}</span>}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </Panel>

      {brews.length === 0 ? (
        <Panel style={{ marginTop: 18 }}>
          <Empty
            title="No brews logged"
            sub={brewableBeanCount === 0 ? "Add an active bean first, then start brewing." : "Create a recipe or start an active brew session."}
            onAdd={brewableBeanCount > 0 ? onActiveBrew : null}
            addLabel="Start Brew"
          />
        </Panel>
      ) : (
        <Panel title="Brew History" sub="Search the log by bean, recipe, method, or tasting notes.">
          <div className="search-shell">
            <div className="search-shell__top">
              <Inp value={logSearch} onChange={(event) => setLogSearch(event.target.value)} placeholder="Search bean, method, recipe, or tasting notes" />
              <Btn variant="ghost" onClick={() => setShowLogFilters((prev) => !prev)} className="search-shell__toggle">
                {showLogFilters ? "Hide Filters" : logFiltersActive ? "Filters On" : "More Filters"}
              </Btn>
            </div>

            {showLogFilters && (
              <Toolbar className="search-shell__filters">
                <Sel value={methodFilter} onChange={(event) => setMethodFilter(event.target.value)}>
                  <option value="all">All methods</option>
                  {Array.from(new Set(brews.map((brew) => brew.method).filter(Boolean))).sort().map((method) => (
                    <option key={method} value={method}>{method}</option>
                  ))}
                </Sel>
                <Sel value={logSort} onChange={(event) => setLogSort(event.target.value)}>
                  <option value="recent">Sort: Recent</option>
                  <option value="rating">Sort: Rating</option>
                  <option value="bean">Sort: Bean</option>
                </Sel>
              </Toolbar>
            )}
          </div>

          <div className="collection-list">
            {visibleBrews.map((brew) => {
              const bean = beanMap[brew.beanId];
              const ratio = brew.dose && brew.water ? (parseFloat(brew.water) / parseFloat(brew.dose)).toFixed(1) : null;
              const espresso = isEspressoMethod(brew.method);

              return (
                <article key={brew.id} className="history-card">
                  <div className="history-card__top">
                    <div style={{ minWidth: 0 }}>
                      <div className="history-card__badges">
                        <Badge label={brew.method} color="var(--accent)" />
                        <Badge label={brew.date} color="var(--muted)" subtle />
                        {brew.brewProfileName && <Badge label={brew.brewProfileName} color="var(--espresso)" subtle />}
                        {espresso && brew.didPreinfusion && <Badge label={`Preinfusion${brew.preinfusionSeconds ? ` ${brew.preinfusionSeconds}s` : ""}`} color="var(--success)" subtle />}
                      </div>
                      <h3 className="history-card__title">{bean?.name || "Unknown bean"}</h3>
                      <div className="history-card__sub">{bean?.roaster || "Unknown roaster"}</div>
                      {brew.tastingNotes && (
                        <p style={{ margin: "10px 0 0", color: "var(--muted)", fontSize: 13, lineHeight: 1.65 }}>
                          {brew.tastingNotes}
                        </p>
                      )}
                    </div>
                    <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                      {brew.rating > 0 && <StarRating value={brew.rating} size={15} />}
                    </div>
                  </div>

                  <div className="history-card__bottom" style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--border-soft)" }}>
                    <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                      {brew.dose && <Stat label="Dose" value={`${brew.dose}g`} />}
                      {!espresso && ratio && <Stat label="Ratio" value={`1:${ratio}`} />}
                      {!espresso && brew.waterTemp && <Stat label="Temp" value={`${brew.waterTemp}°C`} />}
                      {brew.grindSize && <Stat label="Grind" value={brew.grindSize} />}
                      {brew.brewTime && <Stat label={espresso ? "Shot Time" : "Time"} value={brew.brewTime} />}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </Panel>
      )}
    </div>
  );
}
