import { useMemo, useState } from "react";
import { PROCESSES, ROAST_LEVELS } from "../../constants/coffee.js";
import { isArchived } from "../../lib/inventory.js";
import { Badge, Btn, Empty, Header, OverflowMenu, Panel, Toolbar, Inp, Sel } from "../ui.jsx";

function readAverageRating(brews, beanId) {
  const ratings = brews.filter((brew) => brew.beanId === beanId && brew.rating > 0).map((brew) => brew.rating);
  return ratings.length ? (ratings.reduce((total, rating) => total + rating, 0) / ratings.length).toFixed(1) : null;
}

function sortBeans(items, sortValue, brewCount, avgRatings) {
  const next = [...items];

  switch (sortValue) {
    case "name":
      return next.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    case "brews":
      return next.sort((a, b) => (brewCount[b.id] || 0) - (brewCount[a.id] || 0));
    case "rating":
      return next.sort((a, b) => parseFloat(avgRatings[b.id] || "0") - parseFloat(avgRatings[a.id] || "0"));
    case "recent":
    default:
      return next.sort((a, b) => (b.updatedAt || b.createdAt || "").localeCompare(a.updatedAt || a.createdAt || ""));
  }
}

function BeanListRow({
  bean,
  expanded,
  rating,
  purchases,
  hasLinks,
  hasBrews,
  canManage,
  brewCountValue,
  onToggle,
  onEdit,
  onArchive,
  onRepurchase,
  onDelete,
}) {
  const archived = isArchived(bean);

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
                {bean.roaster || "Unknown roaster"}
                {bean.purchaseDate ? ` · Last purchased ${bean.purchaseDate}` : ""}
              </div>
            </div>

            <div className="library-row__actions">
              <Badge label={bean.roastLevel || "Coffee"} color="var(--accent)" />
              {bean.homeRoast && <Badge label="Home Roast" color="var(--success)" />}
              {archived && <Badge label="Archived" color="var(--muted)" subtle />}
            </div>
          </div>

          <div className="library-row__meta">
            {bean.origin && <Badge label={bean.origin} color="var(--espresso)" subtle />}
            {bean.process && <Badge label={bean.process} color="var(--muted)" subtle />}
            {bean.variety && <Badge label={bean.variety} color="var(--success)" subtle />}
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
          <span>{brewCountValue} brews</span>
          {rating && <span>Avg rating {rating}★</span>}
          {bean.weight && <span>{bean.weight}g</span>}
          <span>{purchases.length || 1} purchase{(purchases.length || 1) === 1 ? "" : "s"}</span>
        </div>

        <div className="mobile-inline-actions" style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Btn variant="ghost" onClick={onToggle}>
            {expanded ? "Collapse" : "Details"}
          </Btn>
          {canManage ? (
            <OverflowMenu
              items={[
                { label: "Edit Bean", onClick: () => onEdit(bean) },
                archived
                  ? { label: "Repurchase Bean", onClick: () => onRepurchase(bean) }
                  : { label: "Archive Bean", onClick: () => onArchive(bean) },
                {
                  label: hasBrews ? "Delete Unavailable" : "Delete Bean",
                  onClick: () => onDelete(bean),
                  disabled: hasBrews,
                  danger: !hasBrews,
                },
              ]}
            />
          ) : (
            <Badge label="Managed from Roasts" color="var(--muted)" subtle />
          )}
        </div>
      </div>

      {expanded && (
        <div className="library-row__details">
          {bean.notes && (
            <div style={{ color: "var(--muted)", fontSize: 13, lineHeight: 1.7 }}>
              {bean.notes}
            </div>
          )}

          <div className="bean-card__detail-grid">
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
            <div className="bean-card__detail">
              <span>Lifecycle</span>
              <strong>{archived ? "Archived" : bean.updatedAt ? `Updated ${bean.updatedAt}` : "Ready to brew"}</strong>
            </div>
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

          {hasLinks && (
            <div style={{ display: "grid", gap: 8 }}>
              <div className="panel__title" style={{ marginBottom: 0 }}>Saved Links</div>
              {bean.links.map((link) => (
                <a key={link} href={link} target="_blank" rel="noreferrer" style={{ color: "var(--accent)", wordBreak: "break-word", fontSize: 13 }}>
                  {link}
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export default function BeansTab({
  beans,
  brews,
  onAdd,
  onEdit,
  onArchive,
  onRepurchase,
  onDelete,
}) {
  const [expandedBeanIds, setExpandedBeanIds] = useState(() => new Set());
  const [search, setSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState("active");
  const [roastLevelFilter, setRoastLevelFilter] = useState("all");
  const [processFilter, setProcessFilter] = useState("all");
  const [sortValue, setSortValue] = useState("recent");

  const brewCount = useMemo(() => brews.reduce((acc, brew) => {
    acc[brew.beanId] = (acc[brew.beanId] || 0) + 1;
    return acc;
  }, {}), [brews]);

  const avgRatings = useMemo(() => Object.fromEntries(beans.map((bean) => [bean.id, readAverageRating(brews, bean.id)])), [beans, brews]);

  const filteredBeans = useMemo(() => {
    const query = search.trim().toLowerCase();
    const next = beans.filter((bean) => {
      const archived = isArchived(bean);
      const matchesStatus = statusFilter === "all"
        ? true
        : statusFilter === "archived"
          ? archived
          : !archived;
      const matchesRoastLevel = roastLevelFilter === "all" || bean.roastLevel === roastLevelFilter;
      const matchesProcess = processFilter === "all" || bean.process === processFilter;
      const haystack = [
        bean.name,
        bean.roaster,
        bean.origin,
        bean.variety,
        bean.notes,
      ].join(" ").toLowerCase();

      return matchesStatus && matchesRoastLevel && matchesProcess && (!query || haystack.includes(query));
    });

    return sortBeans(next, sortValue, brewCount, avgRatings);
  }, [avgRatings, beans, brewCount, processFilter, roastLevelFilter, search, sortValue, statusFilter]);

  const activeCount = beans.filter((bean) => !isArchived(bean) && !bean.homeRoast).length;
  const archivedCount = beans.filter((bean) => isArchived(bean)).length;
  const homeRoastCount = beans.filter((bean) => bean.homeRoast).length;
  const activeBeans = filteredBeans.filter((bean) => !isArchived(bean));
  const archivedBeans = filteredBeans.filter((bean) => isArchived(bean));

  const toggleExpanded = (beanId) => {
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

  return (
    <div>
      <Header
        eyebrow="Inventory"
        title="Bean Library"
        sub="See what is ready to brew first. The active shelf is visual and simple, with older coffees tucked below."
        action={<Btn onClick={onAdd}>Log Bean</Btn>}
      />

      {/* <section className="bean-library-hero">
        <div>
          <div className="bean-library-hero__eyebrow">Available now</div>
          <h3 className="bean-library-hero__title">{activeCount} active beans on the shelf</h3>
          <p className="bean-library-hero__sub">
            {homeRoastCount > 0
              ? `${homeRoastCount} home roast${homeRoastCount === 1 ? "" : "s"} ready to brew too.`
              : "Use search and filters only when you need them."}
          </p>
        </div>
        <div className="bean-library-hero__stats">
          <div className="bean-library-hero__stat">
            <span>Archived</span>
            <strong>{archivedCount}</strong>
          </div>
          <div className="bean-library-hero__stat">
            <span>Home roasts</span>
            <strong>{homeRoastCount}</strong>
          </div>
        </div>
      </section> */}

      <div className="search-shell">
        <div className="search-shell__top">
          <Inp value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search beans, roasters, origins, or notes" />
          <Btn variant="ghost" onClick={() => setShowFilters((prev) => !prev)} className="search-shell__toggle">
            {showFilters ? "Hide Filters" : "More Filters"}
          </Btn>
        </div>

        {showFilters && (
          <Toolbar className="search-shell__filters">
            <Sel value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
              <option value="all">All statuses</option>
            </Sel>
            <Sel value={roastLevelFilter} onChange={(event) => setRoastLevelFilter(event.target.value)}>
              <option value="all">All roast levels</option>
              {ROAST_LEVELS.map((level) => (
                <option key={level} value={level}>{level}</option>
              ))}
            </Sel>
            <Sel value={processFilter} onChange={(event) => setProcessFilter(event.target.value)}>
              <option value="all">All processes</option>
              {PROCESSES.map((process) => (
                <option key={process} value={process}>{process}</option>
              ))}
            </Sel>
            <Sel value={sortValue} onChange={(event) => setSortValue(event.target.value)}>
              <option value="recent">Sort: Recently Updated</option>
              <option value="name">Sort: Name</option>
              <option value="brews">Sort: Most Brewed</option>
              <option value="rating">Sort: Highest Rated</option>
            </Sel>
          </Toolbar>
        )}
      </div>

      {filteredBeans.length === 0 ? (
        <Panel>
          <Empty
            title="No beans match those filters"
            sub={beans.length === 0 ? "Add your first coffee to start building a library." : "Try widening the filters or switch to archived items."}
            onAdd={beans.length === 0 ? onAdd : null}
            addLabel="Add Bean"
          />
        </Panel>
      ) : (
        <div className="bean-library-layout">
          {activeBeans.length > 0 && (
            <section>
              <div className="bean-library-section-head">
                <div>
                  <div className="bean-library-section-head__eyebrow">Active beans</div>
                  <h3 className="bean-library-section-head__title">Ready to brew</h3>
                </div>
                <div className="bean-library-section-head__count">{activeBeans.length} showing</div>
              </div>

              <div className="bean-gallery">
                {activeBeans.map((bean) => {
                  const expanded = expandedBeanIds.has(bean.id);
                  const rating = avgRatings[bean.id];
                  const purchases = Array.isArray(bean.purchaseHistory) ? [...bean.purchaseHistory].reverse() : [];
                  const hasLinks = Array.isArray(bean.links) && bean.links.length > 0;
                  const hasBrews = (brewCount[bean.id] || 0) > 0;
                  const canManage = !bean.homeRoast;

                  return (
                    <article key={bean.id} className={`bean-card${expanded ? " is-expanded" : ""}`}>
                      <div className="bean-card__image-wrap">
                        {bean.imageDataUrl ? (
                          <img className="bean-card__image" src={bean.imageDataUrl} alt={bean.name} />
                        ) : (
                          <div className="bean-card__image bean-card__image--placeholder" aria-hidden="true">
                            <span>{(bean.name || "B").slice(0, 1)}</span>
                          </div>
                        )}

                        <div className="bean-card__badges">
                          <Badge label={bean.roastLevel || "Coffee"} color="var(--accent)" />
                          {bean.homeRoast && <Badge label="Home Roast" color="var(--success)" />}
                        </div>
                      </div>

                      <div className="bean-card__body">
                        <div className="bean-card__top">
                          <div style={{ minWidth: 0 }}>
                            <h3 className="bean-card__title">{bean.name}</h3>
                            <div className="bean-card__sub">
                              {bean.roaster || "Unknown roaster"}
                              {bean.purchaseDate ? ` · ${bean.purchaseDate}` : ""}
                            </div>
                          </div>
                          {canManage ? (
                            <OverflowMenu
                              items={[
                                { label: "Edit Bean", onClick: () => onEdit(bean) },
                                { label: "Archive Bean", onClick: () => onArchive(bean) },
                                {
                                  label: hasBrews ? "Delete Unavailable" : "Delete Bean",
                                  onClick: () => onDelete(bean),
                                  disabled: hasBrews,
                                  danger: !hasBrews,
                                },
                              ]}
                            />
                          ) : (
                            <Badge label="Managed from Roasts" color="var(--muted)" subtle />
                          )}
                        </div>

                        <div className="bean-card__meta">
                          {bean.origin && <Badge label={bean.origin} color="var(--espresso)" subtle />}
                          {bean.process && <Badge label={bean.process} color="var(--muted)" subtle />}
                          {bean.variety && <Badge label={bean.variety} color="var(--success)" subtle />}
                        </div>

                        <p className="bean-card__notes">
                          {bean.notes
                            ? `${bean.notes.slice(0, 110)}${bean.notes.length > 110 ? "..." : ""}`
                            : "No tasting notes saved yet."}
                        </p>

                        <div className="bean-card__footer">
                          <div className="bean-card__stats">
                            <span>{brewCount[bean.id] || 0} brews</span>
                            {rating && <span>{rating}★ avg</span>}
                            {bean.weight && <span>{bean.weight}g left</span>}
                          </div>
                          <Btn variant="ghost" onClick={() => toggleExpanded(bean.id)}>
                            {expanded ? "Hide Details" : "Details"}
                          </Btn>
                        </div>

                        {expanded && (
                          <div className="bean-card__details">
                            {bean.notes && (
                              <div style={{ color: "var(--muted)", fontSize: 13, lineHeight: 1.7 }}>
                                {bean.notes}
                              </div>
                            )}

                            <div className="bean-card__detail-grid">
                              <div className="bean-card__detail">
                                <span>Lifecycle</span>
                                <strong>{bean.updatedAt ? `Updated ${bean.updatedAt}` : "Ready to brew"}</strong>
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

                            {hasLinks && (
                              <div style={{ display: "grid", gap: 8 }}>
                                <div className="panel__title" style={{ marginBottom: 0 }}>Saved Links</div>
                                {bean.links.map((link) => (
                                  <a key={link} href={link} target="_blank" rel="noreferrer" style={{ color: "var(--accent)", wordBreak: "break-word", fontSize: 13 }}>
                                    {link}
                                  </a>
                                ))}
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
            <Panel
              title="Archived Beans"
              sub="Older coffees stay searchable here without taking over the main shelf."
            >
              <div className="collection-list">
                {archivedBeans.map((bean) => {
                  const expanded = expandedBeanIds.has(bean.id);
                  const rating = avgRatings[bean.id];
                  const purchases = Array.isArray(bean.purchaseHistory) ? [...bean.purchaseHistory].reverse() : [];
                  const hasLinks = Array.isArray(bean.links) && bean.links.length > 0;
                  const hasBrews = (brewCount[bean.id] || 0) > 0;
                  const canManage = !bean.homeRoast;

                  return (
                    <BeanListRow
                      key={bean.id}
                      bean={bean}
                      expanded={expanded}
                      rating={rating}
                      purchases={purchases}
                      hasLinks={hasLinks}
                      hasBrews={hasBrews}
                      canManage={canManage}
                      brewCountValue={brewCount[bean.id] || 0}
                      onToggle={() => toggleExpanded(bean.id)}
                      onEdit={onEdit}
                      onArchive={onArchive}
                      onRepurchase={onRepurchase}
                      onDelete={onDelete}
                    />
                  );
                })}
              </div>
            </Panel>
          )}

          {activeBeans.length === 0 && archivedBeans.length > 0 && (
            <Panel>
              <Empty
                title="No active beans match"
                sub="Try widening the filters, or switch to archived items to browse older coffees."
              />
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}
