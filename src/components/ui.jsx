import { useEffect, useRef, useState } from "react";
import { C } from "../constants/coffee.js";

const baseInput = {
  width: "100%",
  maxWidth: "100%",
  minWidth: 0,
  minHeight: 50,
  padding: "12px 15px",
  borderRadius: 16,
  border: `1.5px solid ${C.border}`,
  background: "rgba(255, 250, 244, 0.92)",
  color: "var(--ink)",
  fontFamily: "inherit",
  fontSize: 15,
  lineHeight: 1.5,
  outline: "none",
  boxSizing: "border-box",
  transition: "border-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease",
};

export function StarRating({ value, onChange, size = 18 }) {
  return (
    <div style={{ display: "flex", gap: 3 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          onClick={() => onChange?.(n)}
          style={{
            fontSize: size,
            lineHeight: 1,
            color: n <= value ? "var(--accent-strong)" : "var(--border)",
            cursor: onChange ? "pointer" : "default",
            transition: "color 0.1s",
          }}
        >
          ★
        </span>
      ))}
    </div>
  );
}

export function Badge({ label, color = "var(--accent)", subtle = false }) {
  return (
    <span
      className={`ui-badge${subtle ? " is-subtle" : ""}`}
      style={{
        background: subtle ? "var(--panel-soft)" : `${color}18`,
        color,
        borderColor: subtle ? "var(--border-soft)" : `${color}40`,
      }}
    >
      {label}
    </span>
  );
}

export function Field({ label, children, half, hint }) {
  return (
    <div style={{ gridColumn: half ? "span 1" : undefined, minWidth: 0 }}>
      <label className="ui-field-label">
        {label}
      </label>
      {children}
      {hint && <div className="ui-field-hint">{hint}</div>}
    </div>
  );
}

export function Inp({ className = "", type, ...props }) {
  return (
    <input
      type={type}
      className={`ui-input${type === "date" ? " ui-input--date" : ""}${className ? ` ${className}` : ""}`}
      style={baseInput}
      {...props}
    />
  );
}

export function Sel({ children, ...props }) {
  return (
    <div className="ui-select-wrap">
      <select
        className="ui-input ui-select"
        style={{ ...baseInput, cursor: "pointer", appearance: "none", WebkitAppearance: "none", paddingRight: 36 }}
        {...props}
      >
        {children}
      </select>
      <span className="ui-select-indicator" aria-hidden="true">▾</span>
    </div>
  );
}

export function Txt(props) {
  return <textarea className="ui-input" style={{ ...baseInput, minHeight: 108, resize: "vertical" }} {...props} />;
}

export function Btn({ children, variant = "primary", onClick, style, disabled, type = "button", title, className = "" }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`ui-btn ui-btn--${variant}${className ? ` ${className}` : ""}`}
      style={style}
    >
      {children}
    </button>
  );
}

export function MetricCard({ label, value, detail, tone = "default" }) {
  return (
    <div className={`metric-card metric-card--${tone}`}>
      <div className="metric-card__label">{label}</div>
      <div className="metric-card__value">{value}</div>
      {detail && <div className="metric-card__detail">{detail}</div>}
    </div>
  );
}

export function Panel({ title, sub, action, children, className = "", style }) {
  return (
    <section className={`panel${className ? ` ${className}` : ""}`} style={style}>
      {(title || action || sub) && (
        <div className="panel__header">
          <div>
            {title && <div className="panel__title">{title}</div>}
            {sub && <div className="panel__sub">{sub}</div>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Toolbar({ children, className = "" }) {
  return <div className={`toolbar${className ? ` ${className}` : ""}`}>{children}</div>;
}

export function Header({ title, sub, action, eyebrow }) {
  return (
    <div className="page-header">
      <div>
        {eyebrow && <div className="page-header__eyebrow">{eyebrow}</div>}
        <h2 className="page-header__title">{title}</h2>
        {sub && <p className="page-header__sub">{sub}</p>}
      </div>
      {action && <div className="page-header__action">{action}</div>}
    </div>
  );
}

export function Stat({ label, value }) {
  return (
    <div className="stat">
      <div className="stat__label">{label}</div>
      <div className="stat__value">{value}</div>
    </div>
  );
}

export function Empty({ icon, title, sub, onAdd, addLabel }) {
  return (
    <div className="empty-state">
      {icon ? <div className="empty-state__icon">{icon}</div> : null}
      <h3 className="empty-state__title">{title}</h3>
      <p className="empty-state__sub">{sub}</p>
      {onAdd && <Btn onClick={onAdd}>{addLabel}</Btn>}
    </div>
  );
}

export function SectionTabs({ items, value, onChange }) {
  return (
    <div className="section-tabs">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`section-tabs__button${value === item.id ? " is-active" : ""}`}
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function OverflowMenu({ items = [], align = "right", label = "More" }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="overflow-menu">
      <button type="button" className="overflow-menu__trigger" onClick={() => setOpen((prev) => !prev)} aria-label={label}>
        <span>{label}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className={`overflow-menu__panel overflow-menu__panel--${align}`}>
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              className={`overflow-menu__item${item.danger ? " is-danger" : ""}`}
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onClick?.();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Modal({ title, onClose, children, maxWidth = 720 }) {
  return (
    <div className="app-modal-shell">
      <div className="app-modal-frame" style={{ maxWidth }}>
        <div className="app-modal-header">
          <h3 className="app-modal-title">{title}</h3>
          <button type="button" className="app-modal-close" onClick={onClose} aria-label="Close dialog">
            ×
          </button>
        </div>
        <div className="app-modal-body">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, description, confirmLabel = "Confirm", onConfirm, onCancel, danger = false }) {
  return (
    <Modal title={title} onClose={onCancel} maxWidth={480}>
      <div style={{ display: "grid", gap: 18 }}>
        <p style={{ margin: 0, fontSize: 14, color: "var(--muted)", lineHeight: 1.6 }}>{description}</p>
        <div className="mobile-form-actions" style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
          <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
          <Btn variant={danger ? "danger" : "primary"} onClick={onConfirm}>{confirmLabel}</Btn>
        </div>
      </div>
    </Modal>
  );
}
