import { useState } from "react";
import { C } from "../../constants/coffee.js";
import { Badge, Btn, Empty, Header } from "../ui.jsx";

export default function BeansTab({ beans, brews, onAdd }) {
  const [expandedBeanIds, setExpandedBeanIds] = useState(() => new Set());
  const brewCount = brews.reduce((acc, brew) => {
    acc[brew.beanId] = (acc[brew.beanId] || 0) + 1;
    return acc;
  }, {});

  const avgRating = (beanId) => {
    const ratings = brews.filter((brew) => brew.beanId === beanId && brew.rating > 0).map((brew) => brew.rating);
    return ratings.length ? (ratings.reduce((acc, rating) => acc + rating, 0) / ratings.length).toFixed(1) : null;
  };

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
      <Header title="Bean Library" sub={`${beans.length} coffee${beans.length !== 1 ? "s" : ""} in rotation`} action={<Btn onClick={onAdd}>+ Add Bean</Btn>} />
      {beans.length === 0 ? (
        <Empty icon="🫘" title="No beans yet" sub="Add your first coffee to get started" onAdd={onAdd} addLabel="Add Bean" />
      ) : (
        <div className="bean-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))", gap: 16 }}>
          {[...beans].reverse().map((bean) => (
            (() => {
              const expanded = expandedBeanIds.has(bean.id);
              const hasLinks = Array.isArray(bean.links) && bean.links.length > 0;

              return (
                <div
                  key={bean.id}
                  className="bean-card"
                  style={{
                    background: C.white,
                    border: `1.5px solid ${C.border}`,
                    borderRadius: 12,
                    padding: 20,
                  }}
                >
                  {bean.imageDataUrl && (
                    <div style={{ marginBottom: 14 }}>
                      <img
                        src={bean.imageDataUrl}
                        alt={bean.name}
                        style={{ width: "100%", height: 160, objectFit: "cover", borderRadius: 10, border: `1px solid ${C.borderLt}` }}
                      />
                    </div>
                  )}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
                    <div style={{ flex: 1, paddingRight: 8 }}>
                      <h3 style={{ margin: "0 0 3px", fontSize: 16, color: C.dark, fontFamily: "'Playfair Display', serif", lineHeight: 1.3 }}>{bean.name}</h3>
                      <p style={{ margin: 0, fontSize: 13, color: C.muted }}>{bean.roaster}</p>
                    </div>
                    <Badge label={bean.roastLevel} />
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: bean.notes ? 10 : 14 }}>
                    {bean.origin && <Badge label={bean.origin} color={C.brown} />}
                    {bean.process && <Badge label={bean.process} color={C.muted} />}
                    {bean.variety && <Badge label={bean.variety} color="#5a7a5a" />}
                  </div>
                  {bean.notes && (
                    <p style={{ margin: "0 0 12px", fontSize: 13, color: C.muted, lineHeight: 1.55, fontStyle: "italic" }}>
                      "{expanded ? bean.notes : `${bean.notes.slice(0, 100)}${bean.notes.length > 100 ? "..." : ""}`}"
                    </p>
                  )}
                  {expanded && (
                    <div style={{ marginBottom: 12, display: "grid", gap: 8 }}>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        {bean.purchaseDate && <Badge label={`Added ${bean.purchaseDate}`} color={C.brown} />}
                        {bean.sourceRoastDate && <Badge label={`Roasted ${bean.sourceRoastDate}`} color={C.accent} />}
                        {bean.homeRoast && <Badge label="Home Roast" color={C.accent} />}
                      </div>
                      {hasLinks && (
                        <div style={{ display: "grid", gap: 6 }}>
                          {bean.links.map((link) => (
                            <a
                              key={link}
                              href={link}
                              target="_blank"
                              rel="noreferrer"
                              style={{ color: C.accent, fontSize: 13, textDecoration: "none", wordBreak: "break-word" }}
                            >
                              {link}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  <div style={{ borderTop: `1px solid ${C.borderLt}`, paddingTop: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ fontSize: 12, color: C.muted }}>
                      {brewCount[bean.id] || 0} brew{brewCount[bean.id] !== 1 ? "s" : ""}
                    </div>
                    <div className="bean-card-footer" style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      {avgRating(bean.id) && <span style={{ fontSize: 12, color: C.muted }}>avg ★ {avgRating(bean.id)}</span>}
                      {bean.weight && <span style={{ fontSize: 12, color: C.muted }}>{bean.weight}g</span>}
                      <button
                        onClick={() => toggleExpanded(bean.id)}
                        style={{
                          background: "none",
                          border: "none",
                          color: C.accent,
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                          padding: 0,
                          fontFamily: "inherit",
                        }}
                      >
                        {expanded ? "Less" : "Expand"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()
          ))}
        </div>
      )}
    </div>
  );
}
