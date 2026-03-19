import { Fragment, useEffect, useRef, useState } from "react";
import { ROAST_LEVELS, todayFn, uid } from "../../constants/coffee.js";
import { emptyRoastProfileRow, sanitizeLevelInput, sanitizeProfileRows } from "../../lib/roast.js";
import { Btn, Field, Inp, Sel, Txt } from "../ui.jsx";

function buildInitialForm(profile, mode) {
  if (!profile) {
    return {
      name: "",
      targetRoastLevel: "Medium",
      chargeTemp: "",
      notes: "",
      profileRows: [emptyRoastProfileRow()],
    };
  }

  return {
    name: mode === "copy" && profile.name ? `${profile.name} Copy` : profile.name || "",
    targetRoastLevel: profile.targetRoastLevel || "Medium",
    chargeTemp: profile.chargeTemp || "",
    notes: profile.notes || "",
    profileRows: profile.profileRows?.length ? [...sanitizeProfileRows(profile.profileRows), emptyRoastProfileRow()] : [emptyRoastProfileRow()],
  };
}

export default function RoastProfileForm({ profile, mode = "create", onSave, onClose }) {
  const [form, setForm] = useState(() => buildInitialForm(profile, mode));
  const [expandedDescriptions, setExpandedDescriptions] = useState({});
  const [pendingFanFocusIndex, setPendingFanFocusIndex] = useState(null);
  const addStepButtonRef = useRef(null);

  useEffect(() => {
    setForm(buildInitialForm(profile, mode));
    setExpandedDescriptions({});
    setPendingFanFocusIndex(null);
  }, [profile, mode]);

  useEffect(() => {
    if (pendingFanFocusIndex === null) return undefined;
    const timerId = window.setTimeout(() => {
      setPendingFanFocusIndex(null);
    }, 250);
    return () => window.clearTimeout(timerId);
  }, [pendingFanFocusIndex, form.profileRows.length]);

  const setField = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const updateRow = (index, key, value) => {
    setForm((prev) => ({
      ...prev,
      profileRows: prev.profileRows.map((row, rowIndex) => (rowIndex === index ? { ...row, [key]: value } : row)),
    }));
  };

  const addRow = () => {
    setForm((prev) => {
      setPendingFanFocusIndex(prev.profileRows.length);
      return {
        ...prev,
        profileRows: [...prev.profileRows, emptyRoastProfileRow()],
      };
    });
  };

  const removeRow = (index) => {
    setForm((prev) => ({
      ...prev,
      profileRows: prev.profileRows.length === 1 ? [emptyRoastProfileRow()] : prev.profileRows.filter((_, rowIndex) => rowIndex !== index),
    }));
    setExpandedDescriptions((prev) => {
      const next = { ...prev };
      delete next[index];
      return next;
    });
  };

  const toggleDescription = (index) => {
    setExpandedDescriptions((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  const renderDescriptionPreview = (value) => {
    const trimmed = value?.trim();
    if (!trimmed) return "Add note";
    return trimmed.length > 18 ? `${trimmed.slice(0, 18)}...` : trimmed;
  };

  const handleTimeTab = (event) => {
    if (event.key !== "Tab" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    addStepButtonRef.current?.focus();
  };

  return (
    <div>
      <div className="mobile-stack-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 18 }}>
        <Field label="Profile Name *">
          <Inp value={form.name} onChange={setField("name")} placeholder="SR540 Ethiopia City+" />
        </Field>
        <Field label="Target Roast Level">
          <Sel value={form.targetRoastLevel} onChange={setField("targetRoastLevel")}>
            {ROAST_LEVELS.map((level) => (
              <option key={level}>{level}</option>
            ))}
          </Sel>
        </Field>
        <Field label="Charge Temp">
          <Inp value={form.chargeTemp} onChange={setField("chargeTemp")} placeholder="Machine temp or note" />
        </Field>
      </div>

      <div
        style={{
          marginBottom: 18,
          borderRadius: 12,
          border: "1.5px solid rgba(139, 108, 74, 0.18)",
          overflow: "hidden",
          background: "#fffdf7",
        }}
      >
        <div style={{ padding: "14px 16px", borderBottom: "1px solid rgba(139, 108, 74, 0.14)" }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: "#5c3317", marginBottom: 4 }}>Roast profile steps</div>
            <div style={{ fontSize: 12, color: "#8b6c4a", lineHeight: 1.5 }}>
              Define the heat, fan, and time changes you want the active roast timer to follow.
            </div>
          </div>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="roast-table roast-table--editable" style={{ width: "100%", borderCollapse: "collapse", minWidth: 420 }}>
            <colgroup>
              <col className="roast-col-fan" />
              <col className="roast-col-heat" />
              <col className="roast-col-time" />
              <col className="roast-col-description" />
              <col className="roast-col-action" />
            </colgroup>
            <thead>
              <tr style={{ background: "#f7efe2" }}>
                <th style={{ textAlign: "center", padding: "12px 8px", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: "#8b6c4a" }}>Fan</th>
                <th style={{ textAlign: "center", padding: "12px 8px", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: "#8b6c4a" }}>Heat</th>
                <th style={{ textAlign: "center", padding: "12px 8px", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: "#8b6c4a" }}>Time</th>
                <th style={{ textAlign: "left", padding: "12px 8px", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: "#8b6c4a" }}>Description</th>
                <th style={{ width: 38, textAlign: "center" }} />
              </tr>
            </thead>
            <tbody>
              {form.profileRows.map((row, index) => (
                <Fragment key={`profile-row-wrap-${index}`}>
                <tr key={`profile-row-${index}`} style={{ borderTop: "1px solid rgba(139, 108, 74, 0.12)" }}>
                  <td data-label="Fan" style={{ padding: "10px 8px" }}>
                    <Inp
                      autoFocus={pendingFanFocusIndex === index}
                      type="number"
                      min="1"
                      max="9"
                      step="1"
                      value={row.fanSpeed ?? ""}
                      onChange={(event) => updateRow(index, "fanSpeed", sanitizeLevelInput(event.target.value))}
                      placeholder="8"
                    />
                  </td>
                  <td data-label="Heat" style={{ padding: "10px 8px" }}>
                    <Inp
                      type="number"
                      min="1"
                      max="9"
                      step="1"
                      value={row.temperature ?? ""}
                      onChange={(event) => updateRow(index, "temperature", sanitizeLevelInput(event.target.value))}
                      placeholder="7"
                    />
                  </td>
                  <td data-label="Time" style={{ padding: "10px 8px" }}>
                    <Inp
                      value={row.time ?? ""}
                      onChange={(event) => updateRow(index, "time", event.target.value)}
                      onKeyDown={handleTimeTab}
                      placeholder="04:30"
                    />
                  </td>
                  <td data-label="Description" style={{ padding: "10px 8px" }}>
                    <button
                      type="button"
                      className={`roast-description-preview${row.description?.trim() ? "" : " is-empty"}`}
                      onClick={() => toggleDescription(index)}
                      style={{
                        width: "100%",
                        minHeight: 36,
                        padding: "6px 8px",
                        borderRadius: 10,
                        border: "1.5px solid rgba(139, 108, 74, 0.2)",
                        background: row.description?.trim() ? "#fff9f0" : "rgba(255, 249, 240, 0.65)",
                        color: row.description?.trim() ? "#5c3317" : "#9d866f",
                        fontSize: 13,
                        textAlign: "left",
                        cursor: "pointer",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {renderDescriptionPreview(row.description)}
                    </button>
                  </td>
                  <td data-label="Actions" className="roast-step-action" style={{ padding: "10px 8px", textAlign: "center" }}>
                    <button
                      className="roast-step-remove"
                      onClick={() => removeRow(index)}
                      disabled={form.profileRows.length === 1}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 999,
                        border: "1.5px solid rgba(161, 75, 43, 0.24)",
                        background: "linear-gradient(180deg, rgba(255, 244, 236, 0.98), rgba(249, 225, 214, 0.98))",
                        color: "#a14b2b",
                        boxShadow: "0 3px 10px rgba(161, 75, 43, 0.14)",
                        fontSize: 17,
                        lineHeight: 1,
                        cursor: form.profileRows.length === 1 ? "not-allowed" : "pointer",
                        opacity: form.profileRows.length === 1 ? 0.45 : 1,
                        fontFamily: "inherit",
                      }}
                    >
                      ×
                    </button>
                  </td>
                </tr>
                {expandedDescriptions[index] && (
                  <tr key={`profile-row-description-${index}`} className="roast-description-editor-row" style={{ borderTop: "1px solid rgba(139, 108, 74, 0.08)" }}>
                    <td colSpan={5} style={{ padding: "8px 8px 12px" }}>
                      <Inp
                        value={row.description ?? ""}
                        onChange={(event) => updateRow(index, "description", event.target.value)}
                        placeholder="Drying end, color change, reduce heat..."
                      />
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
        <div
          style={{
            padding: "12px 16px 14px",
            borderTop: "1px solid rgba(139, 108, 74, 0.12)",
            background: "linear-gradient(180deg, rgba(255, 253, 247, 0.92), rgba(252, 244, 233, 0.96))",
          }}
        >
          <button
            ref={addStepButtonRef}
            type="button"
            onClick={addRow}
            style={{
              width: "100%",
              minHeight: 42,
              borderRadius: 10,
              border: "1.5px dashed rgba(139, 108, 74, 0.34)",
              background: "rgba(255, 255, 255, 0.7)",
              color: "#7a5737",
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: "0.03em",
              fontFamily: "inherit",
              cursor: "pointer",
            }}
          >
            + Add Another Step
          </button>
        </div>
      </div>

      <Field label="Profile Notes">
        <Txt value={form.notes} onChange={setField("notes")} placeholder="Expected milestones, charge strategy, airflow changes..." />
      </Field>

      <div className="mobile-form-actions" style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 18 }}>
        <Btn variant="ghost" onClick={onClose}>
          Cancel
        </Btn>
        <Btn
          onClick={() => {
            if (!form.name.trim()) return;
            onSave({
              id: mode === "edit" && profile?.id ? profile.id : uid(),
              name: form.name.trim(),
              targetRoastLevel: form.targetRoastLevel,
              chargeTemp: form.chargeTemp,
              notes: form.notes,
              profileRows: sanitizeProfileRows(form.profileRows),
              savedAt: mode === "edit" && profile?.savedAt ? profile.savedAt : todayFn(),
              updatedAt: todayFn(),
            });
            onClose();
          }}
          disabled={!form.name.trim()}
        >
          {mode === "edit" ? "Save Changes" : mode === "copy" ? "Save Copy" : "Save Profile"}
        </Btn>
      </div>
    </div>
  );
}
