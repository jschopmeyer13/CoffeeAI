import { useEffect, useRef, useState } from "react";
import { BREW_METHODS, todayFn, uid } from "../../constants/coffee.js";
import { extractBrewRecipeFromImage, useGeminiAvailability } from "../../lib/gemini.js";
import { buildBrewStepTimeline, emptyBrewStep, isEspressoMethod, sanitizeBrewSteps } from "../../lib/brew.js";
import { Btn, Field, Inp, Sel, Txt } from "../ui.jsx";

function buildInitialForm(profile, mode) {
  if (!profile) {
    return {
      name: "",
      method: "AeroPress",
      dose: "",
      water: "",
      waterTemp: "93",
      brewTime: "",
      grindSize: "",
      portafilterUsed: "Regular",
      didPreinfusion: false,
      preinfusionSeconds: "",
      tastingNotes: "",
      notes: "",
      steps: [
        { label: "Bloom", duration: "30", notes: "Add initial water and stir." },
        { label: "Main pour / steep", duration: "90", notes: "Top up and let it brew." },
        { label: "Press / drawdown", duration: "30", notes: "Finish the brew." },
      ],
    };
  }

  return {
    name: mode === "copy" && profile.name ? `${profile.name} Copy` : profile.name || "",
    method: profile.method || "AeroPress",
    dose: profile.dose || "",
    water: profile.water || "",
    waterTemp: profile.waterTemp || "93",
    brewTime: profile.brewTime || "",
    grindSize: profile.grindSize || (isEspressoMethod(profile.method) ? "20" : ""),
    portafilterUsed: profile.portafilterUsed || "Regular",
    didPreinfusion: Boolean(profile.didPreinfusion),
    preinfusionSeconds: profile.preinfusionSeconds || "",
    tastingNotes: profile.tastingNotes || "",
    notes: profile.notes || "",
    steps: profile.steps?.length ? [...profile.steps, emptyBrewStep()] : [emptyBrewStep()],
  };
}

export default function BrewRecipeForm({ profile, mode = "create", onSave, onClose }) {
  const [form, setForm] = useState(() => buildInitialForm(profile, mode));
  const [scanState, setScanState] = useState({ loading: false, error: "", fileName: "" });
  const fileInputRef = useRef(null);
  const { enabled: canScan, requiresPasscode, authenticated } = useGeminiAvailability();

  useEffect(() => {
    setForm(buildInitialForm(profile, mode));
  }, [profile, mode]);

  const setField = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const setBooleanField = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value === "true" }));
  const isEspresso = isEspressoMethod(form.method);
  const ratio = form.dose && form.water ? (parseFloat(form.water) / parseFloat(form.dose)).toFixed(1) : null;
  const totalPlannedSeconds = buildBrewStepTimeline(form.steps).at(-1)?.end || 0;

  const setMethod = (event) => {
    const method = event.target.value;
    const espresso = isEspressoMethod(method);
    setForm((prev) => ({
      ...prev,
      method,
      grindSize: espresso ? prev.grindSize || "20" : prev.grindSize,
      portafilterUsed: espresso ? prev.portafilterUsed || "Regular" : "",
      didPreinfusion: espresso ? prev.didPreinfusion : false,
      preinfusionSeconds: espresso && prev.didPreinfusion ? prev.preinfusionSeconds : "",
    }));
  };

  const handleImportImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setScanState({ loading: true, error: "", fileName: file.name });

    try {
      const recipe = await extractBrewRecipeFromImage(file);
      setForm((prev) => {
        const method = recipe.method || prev.method;
        const espresso = isEspressoMethod(method);
        return {
          ...prev,
          name: recipe.name || prev.name,
          method,
          dose: recipe.dose || prev.dose,
          water: recipe.water || prev.water,
          waterTemp: recipe.waterTemp || prev.waterTemp,
          brewTime: recipe.brewTime || prev.brewTime,
          grindSize: recipe.grindSize || (espresso ? prev.grindSize || "20" : prev.grindSize),
          notes: recipe.notes || prev.notes,
          steps: recipe.steps?.length ? [...recipe.steps, emptyBrewStep()] : prev.steps,
          portafilterUsed: espresso ? prev.portafilterUsed || "Regular" : prev.portafilterUsed,
        };
      });
      setScanState({ loading: false, error: "", fileName: file.name });
    } catch (error) {
      setScanState({
        loading: false,
        error: error instanceof Error ? error.message : "Unable to import this recipe screenshot.",
        fileName: file.name,
      });
    } finally {
      event.target.value = "";
    }
  };

  const updateStep = (index, key, value) => {
    setForm((prev) => ({
      ...prev,
      steps: prev.steps.map((step, stepIndex) => (stepIndex === index ? { ...step, [key]: value } : step)),
    }));
  };

  const addStep = () => {
    setForm((prev) => ({
      ...prev,
      steps: [...prev.steps, emptyBrewStep()],
    }));
  };

  const removeStep = (index) => {
    setForm((prev) => ({
      ...prev,
      steps: prev.steps.length === 1 ? [emptyBrewStep()] : prev.steps.filter((_, stepIndex) => stepIndex !== index),
    }));
  };

  return (
    <div>
      <div
        style={{
          marginBottom: 18,
          padding: 14,
          borderRadius: 10,
          background: "#f7efe2",
          border: "1px solid rgba(181, 98, 28, 0.18)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#5c3317", marginBottom: 4 }}>Import brew recipe from screenshot</div>
            <div style={{ fontSize: 12, color: "#8b6c4a", lineHeight: 1.5 }}>
              Upload a screenshot of a recipe card or brew guide and Roasti will try to prefill the recipe and steps with Gemini.
            </div>
          </div>
          <Btn variant="gold" onClick={() => fileInputRef.current?.click()} disabled={canScan === false || scanState.loading}>
            {scanState.loading ? "Importing..." : "Upload Screenshot"}
          </Btn>
        </div>
        <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImportImage} style={{ display: "none" }} />
        {canScan === false && !requiresPasscode && (
          <div style={{ marginTop: 10, fontSize: 12, color: "#8b6c4a" }}>
            Add <code>GEMINI_API_KEY</code> to your Roasti server env file to enable recipe screenshot import.
          </div>
        )}
        {requiresPasscode && !authenticated && (
          <div style={{ marginTop: 10, fontSize: 12, color: "#8b6c4a" }}>
            Enter the shared Gemini passcode to enable screenshot import on this device.
          </div>
        )}
        {scanState.fileName && !scanState.error && (
          <div style={{ marginTop: 10, fontSize: 12, color: "#8b6c4a" }}>
            Last image: {scanState.fileName}
          </div>
        )}
        {scanState.error && (
          <div style={{ marginTop: 10, fontSize: 12, color: "#9f3a20", lineHeight: 1.5 }}>
            {scanState.error}
          </div>
        )}
      </div>

      <div className="mobile-stack-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 18 }}>
        <Field label="Recipe Name *">
          <Inp value={form.name} onChange={setField("name")} placeholder={isEspresso ? "House Espresso" : "Daily AeroPress"} />
        </Field>
        <Field label="Brew Method">
          <Sel value={form.method} onChange={setMethod}>
            {BREW_METHODS.map((method) => (
              <option key={method}>{method}</option>
            ))}
          </Sel>
        </Field>
        <Field label="Dose (g)">
          <Inp type="number" value={form.dose} onChange={setField("dose")} placeholder="18" />
        </Field>
        <Field label="Grind Size">
          <Inp value={form.grindSize} onChange={setField("grindSize")} placeholder={isEspresso ? "20" : "18 clicks (DF54)"} />
        </Field>
        {isEspresso ? (
          <>
            <Field label="Portafilter Used">
              <Sel value={form.portafilterUsed || "Regular"} onChange={setField("portafilterUsed")}>
                <option>Regular</option>
                <option>Bottomless</option>
              </Sel>
            </Field>
            <Field label="Did You Do Preinfusion?">
              <Sel value={String(Boolean(form.didPreinfusion))} onChange={setBooleanField("didPreinfusion")}>
                <option value="false">No</option>
                <option value="true">Yes</option>
              </Sel>
            </Field>
            {form.didPreinfusion && (
              <Field label="Preinfusion Seconds">
                <Inp type="number" value={form.preinfusionSeconds} onChange={setField("preinfusionSeconds")} placeholder="5" />
              </Field>
            )}
          </>
        ) : (
          <>
            <Field label={`Water (g)${ratio ? ` · 1:${ratio}` : ""}`}>
              <Inp type="number" value={form.water} onChange={setField("water")} placeholder="240" />
            </Field>
            <Field label="Water Temp (°C)">
              <Inp type="number" value={form.waterTemp} onChange={setField("waterTemp")} placeholder="93" />
            </Field>
            <Field label={`Brew Time${totalPlannedSeconds ? ` · planned ${Math.floor(totalPlannedSeconds / 60)}:${String(totalPlannedSeconds % 60).padStart(2, "0")}` : ""}`}>
              <Inp value={form.brewTime} onChange={setField("brewTime")} placeholder="2:30" />
            </Field>
            <Field label="Tasting Goal / Flavor Notes">
              <Inp value={form.tastingNotes} onChange={setField("tastingNotes")} placeholder="Bright, floral, clean finish..." />
            </Field>
          </>
        )}
      </div>

      {!isEspresso && (
        <div
          style={{
            marginBottom: 18,
            borderRadius: 12,
            border: "1.5px solid rgba(139, 108, 74, 0.18)",
            overflow: "hidden",
            background: "#fffdf7",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "14px 16px", borderBottom: "1px solid rgba(139, 108, 74, 0.14)" }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#5c3317", marginBottom: 4 }}>Recipe steps</div>
              <div style={{ fontSize: 12, color: "#8b6c4a", lineHeight: 1.5 }}>
                Define the timed actions you want the active brew timer to follow.
              </div>
            </div>
            <Btn variant="ghost" onClick={addStep}>
              + Add Step
            </Btn>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="stack-table" style={{ width: "100%", borderCollapse: "collapse", minWidth: 640 }}>
              <thead>
                <tr style={{ background: "#f7efe2" }}>
                  <th style={{ textAlign: "left", padding: "12px 16px", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: "#8b6c4a" }}>Step</th>
                  <th style={{ textAlign: "left", padding: "12px 16px", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: "#8b6c4a" }}>Duration (sec)</th>
                  <th style={{ textAlign: "left", padding: "12px 16px", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: "#8b6c4a" }}>Notes / Cue</th>
                  <th style={{ width: 88 }} />
                </tr>
              </thead>
              <tbody>
                {form.steps.map((step, index) => (
                  <tr key={`recipe-step-${index}`} style={{ borderTop: "1px solid rgba(139, 108, 74, 0.12)" }}>
                    <td data-label="Step" style={{ padding: "10px 16px" }}>
                      <Inp value={step.label} onChange={(event) => updateStep(index, "label", event.target.value)} placeholder="Bloom" />
                    </td>
                    <td data-label="Duration (sec)" style={{ padding: "10px 16px" }}>
                      <Inp type="number" value={step.duration} onChange={(event) => updateStep(index, "duration", event.target.value)} placeholder="30" />
                    </td>
                    <td data-label="Notes / Cue" style={{ padding: "10px 16px" }}>
                      <Inp value={step.notes} onChange={(event) => updateStep(index, "notes", event.target.value)} placeholder="Pour to 60g and swirl." />
                    </td>
                    <td data-label="Actions" style={{ padding: "10px 16px", textAlign: "right" }}>
                      <Btn variant="ghost" onClick={() => removeStep(index)} disabled={form.steps.length === 1}>
                        Remove
                      </Btn>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Field label={isEspresso ? "Recipe Notes / Suggestions" : "Recipe Notes"}>
        <Txt
          value={form.notes}
          onChange={setField("notes")}
          placeholder={isEspresso ? "Dial-in notes, extraction behavior, suggestions for next time..." : "Context, intended agitation, bypass, tips..."}
        />
      </Field>

      <div className="mobile-form-actions" style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 18 }}>
        <Btn variant="ghost" onClick={onClose}>
          Cancel
        </Btn>
        <Btn
          onClick={() => {
            if (!form.name.trim()) return;
            const espressoPayload = isEspressoMethod(form.method);
            onSave({
              id: mode === "edit" && profile?.id ? profile.id : uid(),
              name: form.name.trim(),
              method: form.method,
              dose: form.dose,
              water: espressoPayload ? "" : form.water,
              waterTemp: espressoPayload ? "" : form.waterTemp,
              brewTime: espressoPayload ? "" : form.brewTime,
              grindSize: espressoPayload ? form.grindSize || "20" : form.grindSize,
              portafilterUsed: espressoPayload ? form.portafilterUsed || "Regular" : "",
              didPreinfusion: espressoPayload ? Boolean(form.didPreinfusion) : false,
              preinfusionSeconds: espressoPayload && form.didPreinfusion ? form.preinfusionSeconds : "",
              tastingNotes: espressoPayload ? "" : form.tastingNotes,
              notes: form.notes,
              steps: espressoPayload ? [] : sanitizeBrewSteps(form.steps),
              savedAt: mode === "edit" && profile?.savedAt ? profile.savedAt : todayFn(),
              updatedAt: todayFn(),
            });
            onClose();
          }}
          disabled={!form.name.trim()}
        >
          {mode === "edit" ? "Save Changes" : mode === "copy" ? "Save Copy" : "Save Recipe"}
        </Btn>
      </div>
    </div>
  );
}
