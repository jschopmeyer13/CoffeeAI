import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { todayFn, uid } from "../../constants/coffee.js";
import {
  emptyRoastProfileRow,
  formatClock,
  formatMinutes,
  parseClockString,
  roastStageTargets,
  sanitizeLevelInput,
  sanitizeProfileRows,
} from "../../lib/roast.js";
import { Btn, Field, Inp, Sel, Txt } from "../ui.jsx";

const ROAST_STAGE_WINDOW_SECONDS = 10;
const ROAST_STAGE_WINDOW_HALF = ROAST_STAGE_WINDOW_SECONDS / 2;
const ROAST_LIVE_REFRESH_MS = 50;

function buildInitialForm(beans) {
  return {
    beanId: beans[0]?.id || "",
    date: todayFn(),
    finalWeight: "",
    targetRoastLevel: "Medium",
    chargeTemp: "",
    duration: "",
    firstCrack: "",
    developmentTime: "",
    notes: "",
    profileRows: [emptyRoastProfileRow()],
    roastProfileId: "",
    roastProfileName: "",
  };
}

export default function ActiveRoastForm({ beans, roastProfiles, onSave, onClose }) {
  const [form, setForm] = useState(() => buildInitialForm(beans));
  const [selectedProfileId, setSelectedProfileId] = useState("");
  const [timerRunning, setTimerRunning] = useState(false);
  const [roastStopped, setRoastStopped] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [firstCrackAtMs, setFirstCrackAtMs] = useState(null);
  const [expandedDescriptions, setExpandedDescriptions] = useState({});
  const [pendingFanFocusIndex, setPendingFanFocusIndex] = useState(null);
  const addStepButtonRef = useRef(null);
  const runStartedAtRef = useRef(null);
  const elapsedBeforeRunRef = useRef(0);
  const latestElapsedMsRef = useRef(0);

  const beanMap = useMemo(() => Object.fromEntries(beans.map((bean) => [bean.id, bean])), [beans]);
  const selectedBean = beanMap[form.beanId];

  useEffect(() => {
    if (!timerRunning) return undefined;

    runStartedAtRef.current = performance.now();
    setElapsedMs(latestElapsedMsRef.current);

    const tick = () => {
      const nextElapsedMs = elapsedBeforeRunRef.current + (performance.now() - runStartedAtRef.current);
      latestElapsedMsRef.current = nextElapsedMs;
      setElapsedMs(nextElapsedMs);
    };

    const timerId = window.setInterval(tick, ROAST_LIVE_REFRESH_MS);

    return () => {
      window.clearInterval(timerId);
    };
  }, [timerRunning]);

  useEffect(() => {
    if (pendingFanFocusIndex === null) return undefined;
    const timerId = window.setTimeout(() => {
      setPendingFanFocusIndex(null);
    }, 250);
    return () => window.clearTimeout(timerId);
  }, [pendingFanFocusIndex, form.profileRows.length]);

  const setField = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  const firstCrackAtSeconds = firstCrackAtMs === null ? null : Math.floor(firstCrackAtMs / 1000);
  const liveDevelopmentMs = firstCrackAtMs !== null ? Math.max(elapsedMs - firstCrackAtMs, 0) : 0;
  const liveDevelopmentSeconds = Math.floor(liveDevelopmentMs / 1000);
  const effectiveDuration = form.duration || formatMinutes(elapsedSeconds);
  const effectiveFirstCrack = form.firstCrack || formatMinutes(firstCrackAtSeconds ?? 0);
  const effectiveDevelopmentTime = form.developmentTime || (firstCrackAtSeconds !== null ? String(liveDevelopmentSeconds) : "");
  const loss = selectedBean?.weight && form.finalWeight
    ? ((1 - parseFloat(form.finalWeight) / parseFloat(selectedBean.weight)) * 100).toFixed(1)
    : null;
  const dtr = effectiveDevelopmentTime && effectiveDuration
    ? ((parseFloat(effectiveDevelopmentTime) / 60 / parseFloat(effectiveDuration)) * 100).toFixed(1)
    : null;

  const plannedRows = sanitizeProfileRows(form.profileRows);
  const plannedTimeline = plannedRows
    .map((row) => ({ ...row, seconds: parseClockString(row.time) }))
    .filter((row) => row.seconds >= 0)
    .sort((a, b) => a.seconds - b.seconds);
  const currentPlannedStep = plannedTimeline.filter((row) => row.seconds <= elapsedSeconds).at(-1) || null;
  const nextPlannedStep = plannedTimeline.find((row) => row.seconds > elapsedSeconds) || null;
  const developmentTimelineMax = (roastStageTargets.at(-1)?.secondsAfterFirstCrack || 0) + ROAST_STAGE_WINDOW_HALF;

  const toggleTimer = () => {
    setRoastStopped(false);

    if (timerRunning) {
      elapsedBeforeRunRef.current = latestElapsedMsRef.current;
      setTimerRunning(false);
      return;
    }

    latestElapsedMsRef.current = elapsedBeforeRunRef.current;
    setTimerRunning(true);
  };

  const resetTracker = () => {
    runStartedAtRef.current = null;
    elapsedBeforeRunRef.current = 0;
    latestElapsedMsRef.current = 0;
    setTimerRunning(false);
    setRoastStopped(false);
    setElapsedMs(0);
    setFirstCrackAtMs(null);
    setForm((prev) => ({
      ...prev,
      duration: "",
      firstCrack: "",
      developmentTime: "",
    }));
  };

  const markFirstCrack = () => {
    if (elapsedMs <= 0) return;
    setFirstCrackAtMs(latestElapsedMsRef.current || elapsedMs);
  };

  const stopRoast = () => {
    if (elapsedSeconds === 0) return;
    elapsedBeforeRunRef.current = latestElapsedMsRef.current;
    setTimerRunning(false);
    setRoastStopped(true);
    setForm((prev) => ({
      ...prev,
      duration: formatMinutes(elapsedSeconds),
      firstCrack: firstCrackAtSeconds === null ? prev.firstCrack : formatMinutes(firstCrackAtSeconds),
      developmentTime: firstCrackAtSeconds === null ? prev.developmentTime : String(liveDevelopmentSeconds),
    }));
  };

  const applyProfile = (profileId) => {
    const profile = roastProfiles.find((item) => item.id === profileId);
    setSelectedProfileId(profileId);
    if (!profile) {
      setForm((prev) => ({
        ...prev,
        targetRoastLevel: "Medium",
        chargeTemp: "",
        notes: "",
        profileRows: [emptyRoastProfileRow()],
        roastProfileId: "",
        roastProfileName: "",
      }));
      return;
    }

    setForm((prev) => ({
      ...prev,
      targetRoastLevel: profile.targetRoastLevel || prev.targetRoastLevel,
      chargeTemp: profile.chargeTemp || prev.chargeTemp,
      notes: profile.notes || prev.notes,
      profileRows: profile.profileRows?.length ? [...sanitizeProfileRows(profile.profileRows), emptyRoastProfileRow()] : [emptyRoastProfileRow()],
      roastProfileId: profile.id,
      roastProfileName: profile.name,
    }));
  };

  const updateProfileRow = (index, key, value) => {
    setForm((prev) => ({
      ...prev,
      profileRows: prev.profileRows.map((row, rowIndex) => (rowIndex === index ? { ...row, [key]: value } : row)),
    }));
  };

  const addProfileRow = () => {
    setForm((prev) => {
      setPendingFanFocusIndex(prev.profileRows.length);
      return {
        ...prev,
        profileRows: [...prev.profileRows, emptyRoastProfileRow()],
      };
    });
  };

  const removeProfileRow = (index) => {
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

  const estimatedStages = roastStageTargets.map((stage) => {
    if (firstCrackAtMs === null) {
      return {
        ...stage,
        clock: "--:--",
        remaining: null,
        reached: false,
        windowStart: Math.max(stage.secondsAfterFirstCrack - ROAST_STAGE_WINDOW_HALF, 0),
        windowEnd: stage.secondsAfterFirstCrack + ROAST_STAGE_WINDOW_HALF,
        windowStartClock: "--:--",
        windowEndClock: "--:--",
        timelinePosition: (stage.secondsAfterFirstCrack / developmentTimelineMax) * 100,
        windowOffset: (Math.max(stage.secondsAfterFirstCrack - ROAST_STAGE_WINDOW_HALF, 0) / developmentTimelineMax) * 100,
        windowWidth: (ROAST_STAGE_WINDOW_SECONDS / developmentTimelineMax) * 100,
        state: "waiting",
        statusLabel: "Waiting for first crack",
      };
    }

    const stageTime = firstCrackAtMs / 1000 + stage.secondsAfterFirstCrack;
    const windowStart = Math.max(stage.secondsAfterFirstCrack - ROAST_STAGE_WINDOW_HALF, 0);
    const windowEnd = stage.secondsAfterFirstCrack + ROAST_STAGE_WINDOW_HALF;
    const windowStartClock = formatClock(firstCrackAtMs / 1000 + windowStart);
    const windowEndClock = formatClock(firstCrackAtMs / 1000 + windowEnd);
    const state = liveDevelopmentMs < windowStart * 1000
      ? "upcoming"
      : liveDevelopmentMs <= windowEnd * 1000
        ? "active"
        : "reached";

    return {
      ...stage,
      clock: formatClock(stageTime),
      remaining: stageTime - elapsedSeconds,
      reached: elapsedSeconds >= stageTime,
      windowStart,
      windowEnd,
      windowStartClock,
      windowEndClock,
      timelinePosition: (stage.secondsAfterFirstCrack / developmentTimelineMax) * 100,
      windowOffset: (windowStart / developmentTimelineMax) * 100,
      windowWidth: ((windowEnd - windowStart) / developmentTimelineMax) * 100,
      state,
      statusLabel: state === "active"
        ? `In range · ${windowStartClock}-${windowEndClock}`
        : state === "upcoming"
          ? `Opens in ${formatClock(windowStart - liveDevelopmentMs / 1000)}`
          : `Passed · ${windowStartClock}-${windowEndClock}`,
    };
  });

  const developmentProgress = firstCrackAtMs === null || developmentTimelineMax <= 0
    ? 0
    : Math.min(liveDevelopmentMs / (developmentTimelineMax * 1000), 1) * 100;
  const activeStage = estimatedStages.find((stage) => stage.state === "active") || null;
  const nextStage = estimatedStages.find((stage) => stage.state === "upcoming") || null;
  const lastReachedStage = [...estimatedStages].reverse().find((stage) => stage.state === "reached") || null;
  const developmentSummary = firstCrackAtMs === null
    ? "Mark first crack to start the roast level timeline."
    : activeStage
      ? `${activeStage.label} window is active.`
      : nextStage
        ? `${nextStage.label} opens in ${formatClock(nextStage.windowStart - liveDevelopmentMs / 1000)}.`
        : `${lastReachedStage?.label || roastStageTargets.at(-1)?.label || "Final"} window has passed.`;

  return (
    <div>
      <div className="mobile-stack-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 18 }}>
        <Field label="Green Bean *">
          <Sel value={form.beanId} onChange={setField("beanId")}>
            {beans.map((bean) => (
              <option key={bean.id} value={bean.id}>
                {bean.name}
              </option>
            ))}
          </Sel>
        </Field>
        <Field label="Roast Profile">
          <Sel value={selectedProfileId} onChange={(event) => applyProfile(event.target.value)}>
            <option value="">No roast profile</option>
            {roastProfiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.name}
              </option>
            ))}
          </Sel>
        </Field>
        <Field label="Target Roast Level">
          <Inp value={form.targetRoastLevel} onChange={setField("targetRoastLevel")} placeholder="City+" />
        </Field>
        <Field label="Charge Temp">
          <Inp value={form.chargeTemp} onChange={setField("chargeTemp")} placeholder="Starting machine setting" />
        </Field>
        <Field label={selectedBean?.weight ? `Final Weight (g)${loss ? ` · ${loss}% loss` : ""}` : "Final Weight (g)"}>
          <Inp type="number" value={form.finalWeight} onChange={setField("finalWeight")} placeholder="150" />
        </Field>
        <Field label="Date">
          <Inp type="date" value={form.date} onChange={setField("date")} />
        </Field>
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
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: "#5c3317", marginBottom: 4 }}>Active roast tracker</div>
            <div style={{ fontSize: 12, color: "#8b6c4a", lineHeight: 1.5 }}>
              Start the roast, follow the planned heat and fan changes from your selected profile, mark first crack live, then stop the roast to fill in the timing fields.
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Btn
              variant={timerRunning ? "ghost" : "dark"}
              onClick={toggleTimer}
            >
              {timerRunning ? "Pause Timer" : elapsedSeconds > 0 ? "Resume Timer" : "Start Timer"}
            </Btn>
            <Btn variant="ghost" onClick={resetTracker}>
              Reset
            </Btn>
            <Btn variant="gold" onClick={markFirstCrack} disabled={elapsedSeconds === 0}>
              {firstCrackAtSeconds === null ? "Mark First Crack" : "Re-Mark First Crack"}
            </Btn>
            <Btn
              variant="primary"
              onClick={stopRoast}
              disabled={elapsedSeconds === 0}
              style={{
                background: roastStopped ? "#8f3f23" : "#b24f2a",
                color: "#fffaf4",
              }}
            >
              {roastStopped ? "Roast Stopped" : "Stop Roast"}
            </Btn>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginBottom: 14 }}>
          <div style={{ padding: 14, borderRadius: 10, background: "#fffdf7", border: "1px solid rgba(139, 108, 74, 0.18)" }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "#8b6c4a", marginBottom: 5 }}>Roast Clock</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: "#1b0e06" }}>{formatClock(elapsedSeconds)}</div>
          </div>
          <div style={{ padding: 14, borderRadius: 10, background: "#fffdf7", border: "1px solid rgba(139, 108, 74, 0.18)" }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "#8b6c4a", marginBottom: 5 }}>Current Setting</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#1b0e06" }}>
              {currentPlannedStep ? `F${currentPlannedStep.fanSpeed} / H${currentPlannedStep.temperature}` : "Waiting"}
            </div>
            <div style={{ fontSize: 12, color: "#8b6c4a", marginTop: 4 }}>
              {currentPlannedStep ? `Since ${currentPlannedStep.time || formatClock(currentPlannedStep.seconds)}` : "Start the timer"}
            </div>
            {currentPlannedStep?.description && <div style={{ fontSize: 12, color: "#5c3317", marginTop: 6 }}>{currentPlannedStep.description}</div>}
          </div>
          <div style={{ padding: 14, borderRadius: 10, background: "#fffdf7", border: "1px solid rgba(139, 108, 74, 0.18)" }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "#8b6c4a", marginBottom: 5 }}>Next Change</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#1b0e06" }}>
              {nextPlannedStep ? `F${nextPlannedStep.fanSpeed} / H${nextPlannedStep.temperature}` : "No more changes"}
            </div>
            <div style={{ fontSize: 12, color: "#8b6c4a", marginTop: 4 }}>
              {nextPlannedStep ? `At ${nextPlannedStep.time || formatClock(nextPlannedStep.seconds)}` : "Profile complete"}
            </div>
            {nextPlannedStep?.description && <div style={{ fontSize: 12, color: "#5c3317", marginTop: 6 }}>{nextPlannedStep.description}</div>}
          </div>
          {/* <div style={{ padding: 14, borderRadius: 10, background: "#fffdf7", border: "1px solid rgba(139, 108, 74, 0.18)" }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "#8b6c4a", marginBottom: 5 }}>Development</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: "#1b0e06" }}>
              {firstCrackAtSeconds === null ? "--:--" : formatClock(liveDevelopmentSeconds)}
            </div>
          </div> */}
        </div>

        <div className="roast-stage-timeline">
          <div className="roast-stage-timeline__header">
            <div>
              <div className="roast-stage-timeline__eyebrow">Roast level timeline</div>
              <div className="roast-stage-timeline__title">Development progression after first crack</div>
            </div>
            <div className="roast-stage-timeline__summary">
              {firstCrackAtSeconds === null ? "--:--" : formatClock(liveDevelopmentSeconds)}
            </div>
          </div>

          <div className="roast-stage-timeline__sub">
            {developmentSummary}
          </div>

          <div className="roast-stage-timeline__track">
            <div className="roast-stage-timeline__rail">
              <div className="roast-stage-timeline__base" />
              <div className="roast-stage-timeline__fill" style={{ transform: `scaleX(${developmentProgress / 100})` }} />
            </div>
            {estimatedStages.map((stage) => (
              <div
                key={`${stage.label}-window`}
                className={`roast-stage-timeline__window is-${stage.state}`}
                style={{
                  left: `${stage.windowOffset}%`,
                  width: `${stage.windowWidth}%`,
                }}
              />
            ))}
            {estimatedStages.map((stage) => (
              <div
                key={stage.label}
                className={`roast-stage-timeline__marker is-${stage.state}`}
                style={{ left: `${stage.timelinePosition}%` }}
              >
                <span className="roast-stage-timeline__dot" />
              </div>
            ))}
          </div>

          <div className="roast-stage-timeline__levels">
            {estimatedStages.map((stage) => (
              <div key={`${stage.label}-label`} className={`roast-stage-timeline__level is-${stage.state}`}>
                <div className="roast-stage-timeline__level-name">{stage.label}</div>
                <div className="roast-stage-timeline__level-time">{stage.clock}</div>
                <div className="roast-stage-timeline__level-range">
                  {firstCrackAtSeconds === null ? "Window starts after first crack" : `${stage.windowStartClock}-${stage.windowEndClock}`}
                </div>
                <div className="roast-stage-timeline__level-status">{stage.statusLabel}</div>
              </div>
            ))}
          </div>
        </div>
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
            <div style={{ fontSize: 14, fontWeight: 700, color: "#5c3317", marginBottom: 4 }}>Planned roast schedule</div>
            <div style={{ fontSize: 12, color: "#8b6c4a", lineHeight: 1.5 }}>
              You can tweak the loaded profile before or during the roast and the timer will follow these times.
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
                <Fragment key={`active-roast-row-wrap-${index}`}>
                <tr key={`active-roast-row-${index}`} style={{ borderTop: "1px solid rgba(139, 108, 74, 0.12)" }}>
                  <td data-label="Fan" style={{ padding: "10px 8px" }}>
                    <Inp
                      autoFocus={pendingFanFocusIndex === index}
                      type="number"
                      min="1"
                      max="9"
                      step="1"
                      value={row.fanSpeed ?? ""}
                      onChange={(event) => updateProfileRow(index, "fanSpeed", sanitizeLevelInput(event.target.value))}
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
                      onChange={(event) => updateProfileRow(index, "temperature", sanitizeLevelInput(event.target.value))}
                      placeholder="7"
                    />
                  </td>
                  <td data-label="Time" style={{ padding: "10px 8px" }}>
                    <Inp
                      value={row.time ?? ""}
                      onChange={(event) => updateProfileRow(index, "time", event.target.value)}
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
                      onClick={() => removeProfileRow(index)}
                      disabled={form.profileRows.length === 1}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 999,
                        border: "1.5px solid rgba(161, 75, 43, 0.24)",
                        background: "#fff6f1",
                        color: "#a14b2b",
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
                  <tr key={`active-roast-row-description-${index}`} className="roast-description-editor-row" style={{ borderTop: "1px solid rgba(139, 108, 74, 0.08)" }}>
                    <td colSpan={5} style={{ padding: "8px 8px 12px" }}>
                      <Inp
                        value={row.description ?? ""}
                        onChange={(event) => updateProfileRow(index, "description", event.target.value)}
                        placeholder="Drop fan, stabilize, listen for 1C..."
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
            background: "#fdf8ee",
          }}
        >
          <button
            ref={addStepButtonRef}
            type="button"
            onClick={addProfileRow}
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

      <div className="mobile-stack-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
        <Field label={`Total Duration (min)${effectiveDuration ? ` · live ${effectiveDuration}` : ""}`}>
          <Inp type="number" value={form.duration} onChange={setField("duration")} placeholder="12" />
        </Field>
        <Field label={`First Crack (min)${effectiveFirstCrack ? ` · live ${effectiveFirstCrack}` : ""}`}>
          <Inp type="number" value={form.firstCrack} onChange={setField("firstCrack")} placeholder="8.5" />
        </Field>
        <Field label={`Development Time (sec)${dtr ? ` · DTR ${dtr}%` : ""}`}>
          <Inp type="number" value={form.developmentTime} onChange={setField("developmentTime")} placeholder={effectiveDevelopmentTime || "75"} />
        </Field>
      </div>

      <Field label="Roast Notes">
        <Txt value={form.notes} onChange={setField("notes")} placeholder="Observations, audible crack notes, smoke, color progression..." />
      </Field>

      <div className="mobile-form-actions" style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 18 }}>
        <Btn variant="ghost" onClick={onClose}>
          Cancel
        </Btn>
        <Btn
          onClick={() => {
            if (!form.beanId) return;
            onSave({
              ...form,
              greenBeanName: selectedBean?.name || "",
              origin: selectedBean?.origin || "",
              variety: selectedBean?.variety || "",
              process: selectedBean?.process || "",
              greenWeight: selectedBean?.weight || "",
              duration: effectiveDuration,
              firstCrack: effectiveFirstCrack,
              developmentTime: effectiveDevelopmentTime,
              firstCrackClock: firstCrackAtSeconds === null ? "" : formatClock(firstCrackAtSeconds),
              developmentClock: firstCrackAtSeconds === null ? "" : formatClock(liveDevelopmentSeconds),
              profileRows: sanitizeProfileRows(form.profileRows),
              id: uid(),
              createdAt: todayFn(),
            });
          }}
          disabled={!form.beanId}
        >
          Save Roast
        </Btn>
      </div>
    </div>
  );
}
