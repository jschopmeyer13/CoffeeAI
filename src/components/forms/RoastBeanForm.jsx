import { useRef, useState } from "react";
import { PROCESSES, todayFn, uid } from "../../constants/coffee.js";
import { readFileAsDataUrl } from "../../lib/files.js";
import { extractRoastDetailsFromImage, useGeminiAvailability } from "../../lib/gemini.js";
import { buildManagedInventoryRecord } from "../../lib/inventory.js";
import { Btn, Field, Inp, Sel, Txt } from "../ui.jsx";

function buildInitialForm(bean, mode) {
  if (!bean) {
    return {
      name: "",
      origin: "",
      variety: "",
      process: "",
      weight: "",
      purchaseDate: todayFn(),
      notes: "",
      imageDataUrl: "",
    };
  }

  return {
    name: bean.name || "",
    origin: bean.origin || "",
    variety: bean.variety || "",
    process: bean.process || "",
    weight: bean.weight || "",
    purchaseDate: mode === "repurchase" ? todayFn() : (bean.purchaseDate || todayFn()),
    notes: bean.notes || "",
    imageDataUrl: bean.imageDataUrl || "",
  };
}

export default function RoastBeanForm({ onSave, onClose, bean = null, mode = "create" }) {
  const [form, setForm] = useState(() => buildInitialForm(bean, mode));
  const [scanState, setScanState] = useState({ loading: false, error: "", fileName: "" });
  const fileInputRef = useRef(null);
  const { enabled: canScan, requiresPasscode, authenticated } = useGeminiAvailability();

  const setField = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setScanState({ loading: true, error: "", fileName: file.name });

    try {
      const imageDataUrl = await readFileAsDataUrl(file);
      setForm((prev) => ({ ...prev, imageDataUrl }));

      if (canScan) {
        const details = await extractRoastDetailsFromImage(file);
        setForm((prev) => ({
          ...prev,
          name: details.greenBeanName || prev.name,
          origin: details.origin || prev.origin,
          variety: details.variety || prev.variety,
          process: details.process || prev.process,
          weight: details.greenWeight || prev.weight,
          notes: details.notes || prev.notes,
          imageDataUrl,
        }));
      }

      setScanState({ loading: false, error: "", fileName: file.name });
    } catch (error) {
      setScanState({
        loading: false,
        error: error instanceof Error ? error.message : "Unable to scan this green coffee bag.",
        fileName: file.name,
      });
    } finally {
      event.target.value = "";
    }
  };

  return (
    <div style={{ minWidth: 0 }}>
      <div
        style={{
          marginBottom: 18,
          padding: 14,
          borderRadius: 10,
          background: "#f7efe2",
          border: "1px solid rgba(181, 98, 28, 0.18)",
        }}
      >
        {(mode === "edit" || mode === "repurchase") && (
          <div style={{ marginBottom: 12, fontSize: 12, color: "#8b6c4a", lineHeight: 1.5 }}>
            {mode === "repurchase"
              ? "Repurchasing reactivates this green bean and records a fresh bag purchase."
              : "Edit the current green bean details without removing roast history."}
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#5c3317", marginBottom: 4 }}>Scan green coffee bag with Gemini</div>
            <div style={{ fontSize: 12, color: "#8b6c4a", lineHeight: 1.5 }}>
              Upload a bag photo and Roasti will save the image. If Gemini is configured, it will also try to prefill the green bean details for you.
            </div>
          </div>
          <Btn variant="gold" onClick={() => fileInputRef.current?.click()} disabled={scanState.loading}>
            {scanState.loading ? "Processing..." : "Upload Bag Photo"}
          </Btn>
        </div>
        <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} style={{ display: "none" }} />
        {canScan === false && !requiresPasscode && (
          <div style={{ marginTop: 10, fontSize: 12, color: "#8b6c4a", overflowWrap: "anywhere" }}>
            Add <code>GEMINI_API_KEY</code> to your Roasti server env file to enable green bean scanning. The image will still be saved without it.
          </div>
        )}
        {requiresPasscode && !authenticated && (
          <div style={{ marginTop: 10, fontSize: 12, color: "#8b6c4a", overflowWrap: "anywhere" }}>
            Enter the shared Gemini passcode to enable green bean scanning on this device.
          </div>
        )}
        {form.imageDataUrl && (
          <div style={{ marginTop: 12 }}>
            <img
              src={form.imageDataUrl}
              alt="Green coffee bag preview"
              style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 10, border: "1px solid rgba(139, 108, 74, 0.18)" }}
            />
          </div>
        )}
        {scanState.fileName && !scanState.error && (
          <div style={{ marginTop: 10, fontSize: 12, color: "#8b6c4a", overflowWrap: "anywhere" }}>
            Last image: {scanState.fileName}
          </div>
        )}
        {scanState.error && (
          <div style={{ marginTop: 10, fontSize: 12, color: "#9f3a20", lineHeight: 1.5, overflowWrap: "anywhere" }}>
            {scanState.error}
          </div>
        )}
      </div>

      <div className="mobile-stack-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
        <Field label="Green Bean Name *">
          <Inp value={form.name} onChange={setField("name")} placeholder="Ethiopia Guji Natural" />
        </Field>
        <Field label="Origin">
          <Inp value={form.origin} onChange={setField("origin")} placeholder="Ethiopia, Guji Zone" />
        </Field>
        <Field label="Variety">
          <Inp value={form.variety} onChange={setField("variety")} placeholder="74110, 74112" />
        </Field>
        <Field label="Process">
          <Sel value={form.process} onChange={setField("process")}>
            <option value="">Select process</option>
            {PROCESSES.map((process) => (
              <option key={process}>{process}</option>
            ))}
          </Sel>
        </Field>
        <Field label="Bag Weight (g)">
          <Inp type="number" value={form.weight} onChange={setField("weight")} placeholder="1000" />
        </Field>
        <Field label="Purchase Date">
          <Inp type="date" value={form.purchaseDate} onChange={setField("purchaseDate")} />
        </Field>
      </div>

      <Field label="Bean Notes">
        <Txt value={form.notes} onChange={setField("notes")} placeholder="Farm, producer, elevation, intended roast ideas..." />
      </Field>

      <div className="mobile-form-actions" style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 18 }}>
        <Btn variant="ghost" onClick={onClose}>
          Cancel
        </Btn>
        <Btn
          onClick={() => {
            if (!form.name) return;
            onSave({
              ...buildManagedInventoryRecord({
                nextFields: {
                  ...form,
                  updatedAt: todayFn(),
                },
                existingItem: bean,
                mode,
              }),
              id: mode === "create" ? uid() : bean.id,
              createdAt: mode === "create" ? todayFn() : bean.createdAt,
            });
          }}
          disabled={!form.name}
        >
          {mode === "edit" ? "Save Bean" : mode === "repurchase" ? "Repurchase Bean" : "Add Bean"}
        </Btn>
      </div>
    </div>
  );
}
