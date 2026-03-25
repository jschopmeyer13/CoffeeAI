import { useMemo, useState } from "react";
import { isEspressoMethod } from "../../lib/brew.js";
import { Badge, Btn, Empty, Header, OverflowMenu, Panel, StarRating, Toolbar, Inp, Sel } from "../ui.jsx";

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

function RecipeRow({ profile, onEditRecipe, onCopyRecipe, onDeleteRecipe }) {
  return (
    <article className="library-row">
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
  );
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
  const [expandedBrewIds, setExpandedBrewIds] = useState(() => new Set());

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

  const recipeFiltersActive = recipeSort !== "recent";
  const logFiltersActive = methodFilter !== "all" || logSort !== "recent";

  const toggleExpanded = (brewId) => {
    setExpandedBrewIds((prev) => {
      const next = new Set(prev);

      if (next.has(brewId)) {
        next.delete(brewId);
      } else {
        next.add(brewId);
      }

      return next;
    });
  };

  return (
    <div>
      <Header
        eyebrow="Brewing"
        title="Brew Journal"
        sub="Search first, scan visually, and reopen old brews without wading through a dashboard."
        action={(
          <>
            <Btn variant="ghost" onClick={onCreateRecipe}>Create Recipe</Btn>
            <Btn onClick={onActiveBrew} disabled={brewableBeanCount === 0}>Start Brew</Btn>
          </>
        )}
      />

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

      {brews.length === 0 ? (
        <Panel>
          <Empty
            title="No brews logged"
            sub={brewableBeanCount === 0 ? "Add an active bean first, then start brewing." : "Start a brew or save a recipe for later."}
            onAdd={brewableBeanCount > 0 ? onActiveBrew : null}
            addLabel="Start Brew"
          />
        </Panel>
      ) : (
        <div className="bean-library-layout">
          {visibleBrews.length > 0 ? (
            <section>
              <div className="bean-library-section-head">
                <div>
                  <div className="bean-library-section-head__eyebrow">Completed brews</div>
                  <h3 className="bean-library-section-head__title">Recent cups</h3>
                </div>
                <div className="bean-library-section-head__count">{visibleBrews.length} showing</div>
              </div>

              <div className="bean-gallery">
                {visibleBrews.map((brew) => {
                  const bean = beanMap[brew.beanId];
                  const expanded = expandedBrewIds.has(brew.id);
                  const ratio = brew.dose && brew.water ? (parseFloat(brew.water) / parseFloat(brew.dose)).toFixed(1) : null;
                  const espresso = isEspressoMethod(brew.method);
                  const summary = brew.tastingNotes || brew.notes || "No tasting notes saved yet.";

                  return (
                    <article key={brew.id} className={`bean-card${expanded ? " is-expanded" : ""}`}>
                      <div className="bean-card__image-wrap">
                        {bean?.imageDataUrl ? (
                          <img className="bean-card__image" src={bean.imageDataUrl} alt={bean?.name || "Brewed bean"} />
                        ) : (
                          <div className="bean-card__image bean-card__image--placeholder" aria-hidden="true">
                            <span>{(bean?.name || brew.method || "B").slice(0, 1)}</span>
                          </div>
                        )}

                        <div className="bean-card__badges">
                          <Badge label={brew.method || "Brew"} color="var(--accent)" />
                          {brew.brewProfileName && <Badge label={brew.brewProfileName} color="var(--espresso)" subtle />}
                        </div>
                      </div>

                      <div className="bean-card__body">
                        <div className="bean-card__top">
                          <div style={{ minWidth: 0 }}>
                            <h3 className="bean-card__title">{bean?.name || "Unknown bean"}</h3>
                            <div className="bean-card__sub">
                              {bean?.roaster || brew.method || "Brew log"}
                              {brew.date ? ` · ${brew.date}` : ""}
                            </div>
                          </div>
                          {brew.rating > 0 ? <StarRating value={brew.rating} size={16} /> : <Badge label="Logged" color="var(--muted)" subtle />}
                        </div>

                        <div className="bean-card__meta">
                          {bean?.origin && <Badge label={bean.origin} color="var(--espresso)" subtle />}
                          {espresso && brew.didPreinfusion && (
                            <Badge
                              label={`Preinfusion${brew.preinfusionSeconds ? ` ${brew.preinfusionSeconds}s` : ""}`}
                              color="var(--success)"
                              subtle
                            />
                          )}
                          {!espresso && ratio && <Badge label={`1:${ratio}`} color="var(--muted)" subtle />}
                        </div>

                        <p className="bean-card__notes">
                          {summary.slice(0, 110)}{summary.length > 110 ? "..." : ""}
                        </p>

                        <div className="bean-card__footer">
                          <div className="bean-card__stats">
                            {brew.dose && <span>{brew.dose}g dose</span>}
                            {brew.brewTime && <span>{brew.brewTime}</span>}
                            {brew.rating > 0 && <span>{brew.rating}★ rating</span>}
                          </div>
                          <Btn variant="ghost" onClick={() => toggleExpanded(brew.id)}>
                            {expanded ? "Hide Details" : "Details"}
                          </Btn>
                        </div>

                        {expanded && (
                          <div className="bean-card__details">
                            {(brew.tastingNotes || brew.notes) && (
                              <div style={{ color: "var(--muted)", fontSize: 13, lineHeight: 1.7 }}>
                                {brew.tastingNotes || brew.notes}
                              </div>
                            )}

                            <div className="bean-card__detail-grid">
                              <div className="bean-card__detail">
                                <span>Brew date</span>
                                <strong>{brew.date || "Not set"}</strong>
                              </div>
                              <div className="bean-card__detail">
                                <span>Method</span>
                                <strong>{brew.method || "Not set"}</strong>
                              </div>
                              {brew.brewTime && (
                                <div className="bean-card__detail">
                                  <span>{espresso ? "Shot time" : "Time"}</span>
                                  <strong>{brew.brewTime}</strong>
                                </div>
                              )}
                              {brew.dose && (
                                <div className="bean-card__detail">
                                  <span>Dose</span>
                                  <strong>{brew.dose}g</strong>
                                </div>
                              )}
                              {!espresso && ratio && (
                                <div className="bean-card__detail">
                                  <span>Ratio</span>
                                  <strong>1:{ratio}</strong>
                                </div>
                              )}
                              {!espresso && brew.waterTemp && (
                                <div className="bean-card__detail">
                                  <span>Water temp</span>
                                  <strong>{brew.waterTemp}°C</strong>
                                </div>
                              )}
                              {brew.grindSize && (
                                <div className="bean-card__detail">
                                  <span>Grind</span>
                                  <strong>{brew.grindSize}</strong>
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
          ) : (
            <Panel>
              <Empty
                title="No brews match those filters"
                sub="Try widening the filters or search for a different bean or method."
              />
            </Panel>
          )}

          <Panel title="Saved Brew Recipes" sub="Reusable recipes stay nearby when you want to repeat a great cup." action={<Btn onClick={onCreateRecipe}>Create Recipe</Btn>}>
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
              <div style={{ fontSize: 13, color: "var(--muted)" }}>No saved recipes match those filters yet.</div>
            ) : (
              <div className="collection-list">
                {visibleProfiles.map((profile) => (
                  <RecipeRow
                    key={profile.id}
                    profile={profile}
                    onEditRecipe={onEditRecipe}
                    onCopyRecipe={onCopyRecipe}
                    onDeleteRecipe={onDeleteRecipe}
                  />
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
