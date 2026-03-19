import { C } from "../constants/coffee.js";

const baseInput = {
  width: "100%",
  maxWidth: "100%",
  minWidth: 0,
  padding: "8px 12px",
  minHeight: 40,
  background: C.white,
  border: `1.5px solid ${C.border}`,
  borderRadius: 6,
  fontSize: 14,
  lineHeight: 1.4,
  color: C.dark,
  outline: "none",
  fontFamily: "inherit",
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
            color: n <= value ? C.gold : C.border,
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

export function Badge({ label, color = C.accent }) {
  return (
    <span
      style={{
        background: `${color}18`,
        color,
        border: `1px solid ${color}40`,
        borderRadius: 4,
        padding: "2px 9px",
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </span>
  );
}

export function Field({ label, children, half }) {
  return (
    <div style={{ gridColumn: half ? "span 1" : undefined, minWidth: 0 }}>
      <label
        style={{
          display: "block",
          fontSize: 10,
          fontWeight: 800,
          letterSpacing: "0.1em",
          textTransform: "uppercase",
          color: C.muted,
          marginBottom: 5,
        }}
      >
        {label}
      </label>
      {children}
    </div>
  );
}

export function Inp(props) {
  return <input style={baseInput} {...props} />;
}

export function Sel({ children, ...props }) {
  return (
    <select style={{ ...baseInput, cursor: "pointer", height: 40, appearance: "none", WebkitAppearance: "none" }} {...props}>
      {children}
    </select>
  );
}

export function Txt(props) {
  return <textarea style={{ ...baseInput, minHeight: 72, resize: "vertical" }} {...props} />;
}

export function Btn({ children, variant = "primary", onClick, style, disabled }) {
  const variants = {
    primary: { background: C.accent, color: "#fff" },
    ghost: { background: "transparent", color: C.muted, border: `1.5px solid ${C.border}` },
    dark: { background: C.dark, color: "#fff" },
    gold: { background: C.gold, color: C.dark },
  };

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: "9px 20px",
        border: "none",
        borderRadius: 7,
        fontSize: 13,
        fontWeight: 700,
        letterSpacing: "0.03em",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.55 : 1,
        fontFamily: "inherit",
        transition: "opacity 0.15s, transform 0.1s",
        ...variants[variant],
        ...style,
      }}
    >
      {children}
    </button>
  );
}

export function Modal({ title, onClose, children, maxWidth = 580 }) {
  return (
    <div
      className="app-modal-shell"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15,7,2,0.6)",
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        overflowX: "hidden",
      }}
    >
      <div
        className="app-modal-frame"
        style={{
          background: C.surface,
          borderRadius: 14,
          width: "100%",
          maxWidth,
          maxHeight: "92vh",
          overflowY: "auto",
          overflowX: "hidden",
          boxShadow: "0 24px 70px rgba(0,0,0,0.4)",
        }}
      >
        <div
          className="app-modal-header"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "22px 26px 16px",
            borderBottom: `1px solid ${C.border}`,
            position: "sticky",
            top: 0,
            background: C.surface,
            zIndex: 1,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 19, color: C.dark, fontFamily: "'Playfair Display', serif" }}>{title}</h3>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              fontSize: 24,
              cursor: "pointer",
              color: C.muted,
              lineHeight: 1,
              padding: "0 4px",
            }}
          >
            ×
          </button>
        </div>
        <div className="app-modal-body" style={{ padding: "22px 26px", overflowX: "hidden" }}>{children}</div>
      </div>
    </div>
  );
}

export function Empty({ icon, title, sub, onAdd, addLabel }) {
  return (
    <div style={{ textAlign: "center", padding: "64px 24px" }}>
      <div style={{ fontSize: 52, marginBottom: 16 }}>{icon}</div>
      <h3 style={{ margin: "0 0 8px", fontFamily: "'Playfair Display', serif", fontSize: 22, color: C.dark }}>{title}</h3>
      <p style={{ margin: "0 0 24px", fontSize: 14, color: C.muted }}>{sub}</p>
      {onAdd && <Btn onClick={onAdd}>{addLabel}</Btn>}
    </div>
  );
}

export function Stat({ label, value }) {
  return (
    <div>
      <div
        style={{
          fontSize: 10,
          fontWeight: 800,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: C.muted,
          marginBottom: 2,
        }}
      >
        {label}
      </div>
      <div style={{ fontSize: 14, color: C.dark, fontWeight: 600 }}>{value}</div>
    </div>
  );
}

export function Header({ title, sub, action }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24, flexWrap: "wrap", gap: 12 }}>
      <div>
        <h2 style={{ margin: "0 0 4px", fontFamily: "'Playfair Display', serif", fontSize: 26, color: C.dark }}>{title}</h2>
        {sub && <p style={{ margin: 0, fontSize: 14, color: C.muted }}>{sub}</p>}
      </div>
      {action}
    </div>
  );
}
