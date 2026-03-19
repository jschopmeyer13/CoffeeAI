import { useEffect, useMemo, useState } from "react";
import { BREW_METHODS, todayFn, uid } from "../../constants/coffee.js";
import { buildBrewStepTimeline, emptyBrewStep, formatBrewClock, isEspressoMethod, sanitizeBrewSteps } from "../../lib/brew.js";
import { Btn, Field, Inp, Sel, StarRating, Txt } from "../ui.jsx";

function buildInitialForm(beans) {
  return {
    beanId: beans[0]?.id || "",
    date: todayFn(),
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
    rating: 0,
    notes: "",
    steps: [
      { label: "Bloom", duration: "30", notes: "Add initial water and stir." },
      { label: "Main pour / steep", duration: "90", notes: "Top up and let it brew." },
      { label: "Press / drawdown", duration: "30", notes: "Finish the brew." },
    ],
    brewProfileId: "",
    brewProfileName: "",
  };
}

function buildNewProfilePayload(form, profileName) {
  const espresso = isEspressoMethod(form.method);

  return {
    id: uid(),
    name: profileName.trim(),
    method: form.method,
    dose: form.dose,
    water: espresso ? "" : form.water,
    waterTemp: espresso ? "" : form.waterTemp,
    brewTime: espresso ? "" : form.brewTime,
    grindSize: espresso ? form.grindSize || "20" : form.grindSize,
    portafilterUsed: espresso ? form.portafilterUsed || "Regular" : "",
    didPreinfusion: espresso ? Boolean(form.didPreinfusion) : false,
    preinfusionSeconds: espresso && form.didPreinfusion ? form.preinfusionSeconds : "",
    tastingNotes: espresso ? "" : form.tastingNotes,
    notes: form.notes,
    steps: espresso ? [] : sanitizeBrewSteps(form.steps),
    savedAt: todayFn(),
    updatedAt: todayFn(),
  };
}

export default function ActiveBrewForm({ beans, brewProfiles, onSave, onSaveProfile, onClose }) {
  const [form, setForm] = useState(() => buildInitialForm(beans));
  const [selectedProfileId, setSelectedProfileId] = useState("");
  const [profileName, setProfileName] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const beanMap = useMemo(() => Object.fromEntries(beans.map((bean) => [bean.id, bean])), [beans]);
  const selectedBean = beanMap[form.beanId];
  const isEspresso = isEspressoMethod(form.method);

  useEffect(() => {
    if (!timerRunning) return undefined;

    const timerId = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [timerRunning]);

  const setField = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const setBooleanField = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value === "true" }));
  const ratio = form.dose && form.water ? (parseFloat(form.water) / parseFloat(form.dose)).toFixed(1) : null;
  const timeline = buildBrewStepTimeline(form.steps);
  const totalPlannedSeconds = timeline.length ? timeline[timeline.length - 1].end : 0;
  const activeStep = timeline.find((step) => elapsedSeconds >= step.start && elapsedSeconds < step.end) || null;
  const nextStep = timeline.find((step) => elapsedSeconds < step.start) || null;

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
      rating: espresso ? 0 : prev.rating,
    }));
  };

  const applyBrewProfile = (profileId) => {
    const profile = brewProfiles.find((item) => item.id === profileId);
    setSelectedProfileId(profileId);
    if (!profile) {
      setForm((prev) => ({
        ...prev,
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
        steps: [emptyBrewStep()],
        brewProfileId: "",
        brewProfileName: "",
      }));
      setProfileName("");
      return;
    }

    setForm((prev) => ({
      ...prev,
      method: profile.method || prev.method,
      dose: profile.dose || prev.dose,
      water: profile.water || prev.water,
      waterTemp: profile.waterTemp || prev.waterTemp,
      brewTime: profile.brewTime || prev.brewTime,
      grindSize: profile.grindSize || (isEspressoMethod(profile.method || prev.method) ? prev.grindSize || "20" : prev.grindSize),
      portafilterUsed: profile.portafilterUsed || prev.portafilterUsed || "Regular",
      didPreinfusion: Boolean(profile.didPreinfusion),
      preinfusionSeconds: profile.preinfusionSeconds || prev.preinfusionSeconds,
      tastingNotes: profile.tastingNotes || prev.tastingNotes,
      notes: profile.notes || prev.notes,
      steps: profile.steps?.length ? [...profile.steps, emptyBrewStep()] : [emptyBrewStep()],
      brewProfileId: profile.id,
      brewProfileName: profile.name,
    }));
    setProfileName(`${profile.name} v2`);
    setProfileMessage(`Loaded recipe "${profile.name}".`);
    setTimerRunning(false);
    setElapsedSeconds(0);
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

  const handleSaveAdjustedRecipe = () => {
    const trimmedName = profileName.trim();
    if (!trimmedName) {
      setProfileMessage("Add a new recipe name before saving the adjusted brew.");
      return;
    }

    const payload = buildNewProfilePayload(form, trimmedName);
    onSaveProfile(payload);
    setProfileMessage(`Saved adjusted recipe as "${trimmedName}".`);
    setSelectedProfileId(payload.id);
    setForm((prev) => ({
      ...prev,
      brewProfileId: payload.id,
      brewProfileName: payload.name,
    }));
  };

  return (
    <div>
      <div
        style={{
          marginBottom: 18,
          padding: 14,
          borderRadius: 10,
          background: "#fffaf1",
          border: "1px solid rgba(139, 108, 74, 0.18)",
        }}
      >
        <div className="mobile-stack-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Field label="Bean Used *">
            <Sel value={form.beanId} onChange={setField("beanId")}>
              {beans.map((bean) => (
                <option key={bean.id} value={bean.id}>
                  {bean.name} - {bean.roaster}
                </option>
              ))}
            </Sel>
          </Field>
          <Field label={isEspresso ? "Espresso Recipe" : "Brew Recipe"}>
            <Sel value={selectedProfileId} onChange={(event) => applyBrewProfile(event.target.value)}>
              <option value="">No recipe loaded</option>
              {brewProfiles.map((profile) => (
                <option key={profile.id} value={profile.id}>
                  {profile.name}
                </option>
              ))}
            </Sel>
          </Field>
        </div>
        <div style={{ marginTop: 10, fontSize: 12, color: "#8b6c4a" }}>
          {isEspresso
            ? "Pick a bean, optionally load an espresso recipe, then log the shot details and adjustments."
            : "Pick a bean, optionally load a saved recipe, then adjust it live if needed."}
        </div>
      </div>

      <div className="mobile-stack-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
        <Field label="Brew Method">
          <Sel value={form.method} onChange={setMethod}>
            {BREW_METHODS.map((method) => (
              <option key={method}>{method}</option>
            ))}
          </Sel>
        </Field>
        <Field label="Date">
          <Inp type="date" value={form.date} onChange={setField("date")} />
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
            <Field label="Brew Time">
              <Inp value={form.brewTime} onChange={setField("brewTime")} placeholder="2:30" />
            </Field>
          </>
        )}
      </div>

      <div
        style={{
          marginBottom: 18,
          padding: 16,
          borderRadius: 12,
          background: "#fff7ea",
          border: "1.5px solid rgba(181, 98, 28, 0.22)",
        }}
      >
        {isEspresso ? (
          <>
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#5c3317", marginBottom: 4 }}>Espresso shot recap</div>
              <div style={{ fontSize: 12, color: "#8b6c4a", lineHeight: 1.5 }}>
                Log the shot outcome and save a simplified espresso recipe if the changes worked.
              </div>
            </div>
            <div className="mobile-timer-save" style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "end" }}>
              <Field label="Save Adjusted Recipe As">
                <Inp value={profileName} onChange={(event) => setProfileName(event.target.value)} placeholder="House Espresso v2" />
              </Field>
              <Btn onClick={handleSaveAdjustedRecipe} style={{ height: 38 }}>
                Save As New Recipe
              </Btn>
            </div>
            {profileMessage && <div style={{ marginTop: 8, fontSize: 12, color: "#5c3317" }}>{profileMessage}</div>}
          </>
        ) : (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#5c3317", marginBottom: 4 }}>Active brew timer</div>
                <div style={{ fontSize: 12, color: "#8b6c4a", lineHeight: 1.5 }}>
                  Follow the recipe live, then save a modified version under a new name if the adjustments work better.
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Btn variant={timerRunning ? "ghost" : "dark"} onClick={() => setTimerRunning((prev) => !prev)}>
                  {timerRunning ? "Pause Timer" : elapsedSeconds > 0 ? "Resume Timer" : "Start Timer"}
                </Btn>
                <Btn variant="ghost" onClick={() => {
                  setTimerRunning(false);
                  setElapsedSeconds(0);
                }}>
                  Reset
                </Btn>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginBottom: 14 }}>
              <div style={{ padding: 14, borderRadius: 10, background: "#fffdf7", border: "1px solid rgba(139, 108, 74, 0.18)" }}>
                <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "#8b6c4a", marginBottom: 5 }}>Brew Clock</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: "#1b0e06" }}>{formatBrewClock(elapsedSeconds)}</div>
              </div>
              <div style={{ padding: 14, borderRadius: 10, background: "#fffdf7", border: "1px solid rgba(139, 108, 74, 0.18)" }}>
                <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "#8b6c4a", marginBottom: 5 }}>Current Step</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: "#1b0e06" }}>{activeStep?.label || "Ready"}</div>
                <div style={{ fontSize: 12, color: "#8b6c4a", marginTop: 4 }}>
                  {activeStep ? `${formatBrewClock(Math.max(activeStep.end - elapsedSeconds, 0))} remaining` : "Start when ready"}
                </div>
                {activeStep?.notes && <div style={{ fontSize: 12, color: "#5c3317", marginTop: 6 }}>{activeStep.notes}</div>}
              </div>
              <div style={{ padding: 14, borderRadius: 10, background: "#fffdf7", border: "1px solid rgba(139, 108, 74, 0.18)" }}>
                <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "#8b6c4a", marginBottom: 5 }}>Next Cue</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: "#1b0e06" }}>{nextStep?.label || "Complete"}</div>
                <div style={{ fontSize: 12, color: "#8b6c4a", marginTop: 4 }}>
                  {nextStep ? `Starts at ${formatBrewClock(nextStep.start)}` : totalPlannedSeconds ? `Planned finish ${formatBrewClock(totalPlannedSeconds)}` : "Add brew steps below"}
                </div>
                {nextStep?.notes && <div style={{ fontSize: 12, color: "#5c3317", marginTop: 6 }}>{nextStep.notes}</div>}
              </div>
            </div>

            <div className="mobile-timer-save" style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "end" }}>
              <Field label="Save Adjusted Recipe As">
                <Inp value={profileName} onChange={(event) => setProfileName(event.target.value)} placeholder="Daily AeroPress v2" />
              </Field>
              <Btn onClick={handleSaveAdjustedRecipe} style={{ height: 38 }}>
                Save As New Recipe
              </Btn>
            </div>
            {profileMessage && <div style={{ marginTop: 8, fontSize: 12, color: "#5c3317" }}>{profileMessage}</div>}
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
              <div style={{ fontSize: 14, fontWeight: 700, color: "#5c3317", marginBottom: 4 }}>Active brew schedule</div>
              <div style={{ fontSize: 12, color: "#8b6c4a", lineHeight: 1.5 }}>
                Adjust the step plan during the brew if you change your recipe.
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
                  <tr key={`active-brew-step-${index}`} style={{ borderTop: "1px solid rgba(139, 108, 74, 0.12)" }}>
                    <td data-label="Step" style={{ padding: "10px 16px" }}>
                      <Inp value={step.label} onChange={(event) => updateStep(index, "label", event.target.value)} placeholder="Bloom" />
                    </td>
                    <td data-label="Duration (sec)" style={{ padding: "10px 16px" }}>
                      <Inp type="number" value={step.duration} onChange={(event) => updateStep(index, "duration", event.target.value)} placeholder="30" />
                    </td>
                    <td data-label="Notes / Cue" style={{ padding: "10px 16px" }}>
                      <Inp value={step.notes} onChange={(event) => updateStep(index, "notes", event.target.value)} placeholder="Swirl after pouring." />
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

      {isEspresso ? (
        <>
          <Field label="Shot Time Recap">
            <Inp value={form.brewTime} onChange={setField("brewTime")} placeholder="28 sec" />
          </Field>
          <div style={{ marginTop: 14 }}>
            <Field label="Tasting Notes">
              <Txt value={form.tastingNotes} onChange={setField("tastingNotes")} placeholder="Sweet, syrupy, sour, bitter, balanced..." />
            </Field>
          </div>
        </>
      ) : (
        <>
          <Field label="Rating">
            <div style={{ padding: "4px 0" }}>
              <StarRating value={form.rating} onChange={(value) => setForm((prev) => ({ ...prev, rating: value }))} size={26} />
            </div>
          </Field>
          <div style={{ marginTop: 14 }}>
            <Field label="Tasting Notes">
              <Inp value={form.tastingNotes} onChange={setField("tastingNotes")} placeholder="Floral, jasmine, blueberry, clean finish..." />
            </Field>
          </div>
        </>
      )}

      <div style={{ marginTop: 14 }}>
        <Field label={isEspresso ? "Recipe Notes / Suggestions for Next Time" : "Additional Notes"}>
          <Txt value={form.notes} onChange={setField("notes")} placeholder={isEspresso ? "Shot behavior, what to change next, suggested adjustments..." : "What worked, adjustments to try, context..."} />
        </Field>
      </div>

      <div className="mobile-form-actions" style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 18 }}>
        <Btn variant="ghost" onClick={onClose}>
          Cancel
        </Btn>
        <Btn
          onClick={() => {
            if (!form.beanId || !form.dose) return;
            const espressoPayload = isEspressoMethod(form.method);
            onSave({
              ...form,
              water: espressoPayload ? "" : form.water,
              waterTemp: espressoPayload ? "" : form.waterTemp,
              grindSize: espressoPayload ? form.grindSize || "20" : form.grindSize,
              portafilterUsed: espressoPayload ? form.portafilterUsed || "Regular" : "",
              didPreinfusion: espressoPayload ? Boolean(form.didPreinfusion) : false,
              preinfusionSeconds: espressoPayload && form.didPreinfusion ? form.preinfusionSeconds : "",
              rating: espressoPayload ? 0 : form.rating,
              brewProfileId: form.brewProfileId,
              brewProfileName: form.brewProfileName,
              steps: espressoPayload ? [] : sanitizeBrewSteps(form.steps),
              id: uid(),
              createdAt: todayFn(),
            });
            onClose();
          }}
          disabled={!form.beanId || !form.dose}
        >
          Save Brew
        </Btn>
      </div>
    </div>
  );
}
