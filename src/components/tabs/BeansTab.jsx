import { useMemo, useState } from "react";
import { PROCESSES, ROAST_LEVELS } from "../../constants/coffee.js";
import { isArchived } from "../../lib/inventory.js";
import { Badge, Btn, Empty, Header, MetricCard, OverflowMenu, Panel, Toolbar, Inp, Sel } from "../ui.jsx";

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
  const trackedBrewCount = brews.length;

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
        sub="Browse your active coffees, keep older purchases archived, and surface the beans that deserve another brew session."
        action={<Btn onClick={onAdd}>+ Add Bean</Btn>}
      />

      <div className="metric-grid">
        <MetricCard label="Active Beans" value={activeCount} detail="Default brew suggestions pull from these beans first." />
        <MetricCard label="Archived Beans" value={archivedCount} detail="Archived coffees stay searchable without cluttering active workflows." />
        <MetricCard label="Home Roasts" value={homeRoastCount} detail="Completed roasts still land here as brewable, read-only beans." tone="warm" />
        <MetricCard label="Total Brews" value={trackedBrewCount} detail="Use the log to spot repeat favorites and dialed-in beans." />
      </div>

      <Toolbar>
        <Inp value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search beans, roasters, origins, or notes" />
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
        <div className="collection-list">
          {filteredBeans.map((bean) => {
            const expanded = expandedBeanIds.has(bean.id);
            const archived = isArchived(bean);
            const rating = avgRatings[bean.id];
            const purchases = Array.isArray(bean.purchaseHistory) ? [...bean.purchaseHistory].reverse() : [];
            const hasLinks = Array.isArray(bean.links) && bean.links.length > 0;
            const hasBrews = (brewCount[bean.id] || 0) > 0;
            const canManage = !bean.homeRoast;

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
                    <span>{brewCount[bean.id] || 0} brews</span>
                    {rating && <span>Avg rating {rating}★</span>}
                    {bean.weight && <span>{bean.weight}g</span>}
                    <span>{purchases.length || 1} purchase{(purchases.length || 1) === 1 ? "" : "s"}</span>
                  </div>

                  <div className="mobile-inline-actions" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <Btn variant="ghost" onClick={() => toggleExpanded(bean.id)}>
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

                    <div className="metric-grid" style={{ marginBottom: 0 }}>
                      {bean.purchaseDate && <MetricCard label="Current Purchase" value={bean.purchaseDate} detail="Latest purchase snapshot stored for this bean." />}
                      {bean.weight && <MetricCard label="Current Weight" value={`${bean.weight}g`} detail="Used for quick context in selectors and inventory views." />}
                      <MetricCard label="Lifecycle" value={archived ? "Archived" : "Active"} detail={bean.updatedAt ? `Updated ${bean.updatedAt}` : "Ready to brew"} />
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
          })}
        </div>
      )}
    </div>
  );
}
