import { useRef, useState } from "react";
import { ROAST_LEVELS, PROCESSES, todayFn, uid } from "../../constants/coffee.js";
import { readFileAsDataUrl } from "../../lib/files.js";
import { extractBeanDetailsFromImage, useGeminiAvailability } from "../../lib/gemini.js";
import { buildManagedInventoryRecord } from "../../lib/inventory.js";
import { Btn, Field, Inp, Sel, Txt } from "../ui.jsx";

function normalizeLinksInput(value) {
  return value
    .split("\n")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => (entry.startsWith("http://") || entry.startsWith("https://") ? entry : `https://${entry}`));
}

function buildInitialForm(bean, mode) {
  if (!bean) {
    return {
      name: "",
      origin: "",
      roaster: "",
      roastLevel: "Medium",
      variety: "",
      process: "Washed",
      purchaseDate: todayFn(),
      weight: "",
      notes: "",
      linksText: "",
      imageDataUrl: "",
    };
  }

  return {
    name: bean.name || "",
    origin: bean.origin || "",
    roaster: bean.roaster || "",
    roastLevel: bean.roastLevel || "Medium",
    variety: bean.variety || "",
    process: bean.process || "Washed",
    purchaseDate: mode === "repurchase" ? todayFn() : (bean.purchaseDate || todayFn()),
    weight: bean.weight || "",
    notes: bean.notes || "",
    linksText: Array.isArray(bean.links) ? bean.links.join("\n") : "",
    imageDataUrl: bean.imageDataUrl || "",
  };
}

export default function BeanForm({ onSave, onClose, bean = null, mode = "create" }) {
  const [form, setForm] = useState(() => buildInitialForm(bean, mode));
  const [scanState, setScanState] = useState({ loading: false, error: "", fileName: "" });
  const fileInputRef = useRef(null);
  const { enabled: canScan, requiresPasscode, authenticated } = useGeminiAvailability();

  const setField = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const mergeExtractedFields = (details) => {
    setForm((prev) => ({
      ...prev,
      name: details.name || prev.name,
      origin: details.origin || prev.origin,
      roaster: details.roaster || prev.roaster,
      roastLevel: details.roastLevel || prev.roastLevel,
      variety: details.variety || prev.variety,
      process: details.process || prev.process,
      weight: details.weight || prev.weight,
      notes: details.notes || prev.notes,
      linksText: details.links?.length ? details.links.join("\n") : prev.linksText,
    }));
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setScanState({ loading: true, error: "", fileName: file.name });

    try {
      const imageDataUrl = await readFileAsDataUrl(file);
      setForm((prev) => ({ ...prev, imageDataUrl }));

      if (canScan) {
        const details = await extractBeanDetailsFromImage(file);
        mergeExtractedFields(details);
      }

      setScanState({ loading: false, error: "", fileName: file.name });
    } catch (error) {
      setScanState({
        loading: false,
        error: error instanceof Error ? error.message : "Unable to scan this bag photo.",
        fileName: file.name,
      });
    } finally {
      event.target.value = "";
    }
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
        {(mode === "edit" || mode === "repurchase") && (
          <div style={{ marginBottom: 12, fontSize: 12, color: "#8b6c4a", lineHeight: 1.5 }}>
            {mode === "repurchase"
              ? "Repurchasing reactivates this bean and records a new purchase snapshot."
              : "Edit the current bean details without changing its place in the library."}
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#5c3317", marginBottom: 4 }}>Scan coffee bag with Gemini</div>
            <div style={{ fontSize: 12, color: "#8b6c4a", lineHeight: 1.5 }}>
              Upload a photo of the front or back of the bag and Roasti will save the image. If Gemini is configured, it will also try to prefill the bean details for you.
            </div>
          </div>
          <Btn variant="gold" onClick={() => fileInputRef.current?.click()} disabled={scanState.loading}>
            {scanState.loading ? "Processing..." : "Upload Bag Photo"}
          </Btn>
        </div>
        <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} style={{ display: "none" }} />
        {canScan === false && !requiresPasscode && (
          <div style={{ marginTop: 10, fontSize: 12, color: "#8b6c4a" }}>
            Add <code>GEMINI_API_KEY</code> to your Roasti server env file to enable auto-scanning. The image will still be saved without it.
          </div>
        )}
        {requiresPasscode && !authenticated && (
          <div style={{ marginTop: 10, fontSize: 12, color: "#8b6c4a" }}>
            Enter the shared Gemini passcode to enable bag scanning on this device.
          </div>
        )}
        {form.imageDataUrl && (
          <div style={{ marginTop: 12 }}>
            <img
              src={form.imageDataUrl}
              alt="Coffee bag preview"
              style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 10, border: "1px solid rgba(139, 108, 74, 0.18)" }}
            />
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
      <div className="mobile-stack-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
        <Field label="Bean Name *">
          <Inp value={form.name} onChange={setField("name")} placeholder="Ethiopia Yirgacheffe" />
        </Field>
        <Field label="Roaster *">
          <Inp value={form.roaster} onChange={setField("roaster")} placeholder="Intelligentsia" />
        </Field>
        <Field label="Origin">
          <Inp value={form.origin} onChange={setField("origin")} placeholder="Ethiopia, Gedeo Zone" />
        </Field>
        <Field label="Variety">
          <Inp value={form.variety} onChange={setField("variety")} placeholder="Heirloom Landraces" />
        </Field>
        <Field label="Roast Level">
          <Sel value={form.roastLevel} onChange={setField("roastLevel")}>
            {ROAST_LEVELS.map((level) => (
              <option key={level}>{level}</option>
            ))}
          </Sel>
        </Field>
        <Field label="Process">
          <Sel value={form.process} onChange={setField("process")}>
            {PROCESSES.map((process) => (
              <option key={process}>{process}</option>
            ))}
          </Sel>
        </Field>
        <Field label="Purchase Date">
          <Inp type="date" value={form.purchaseDate} onChange={setField("purchaseDate")} />
        </Field>
        <Field label="Bag Weight (g)">
          <Inp type="number" value={form.weight} onChange={setField("weight")} placeholder="250" />
        </Field>
      </div>
      <Field label="Notes / Bag Description">
        <Txt
          value={form.notes}
          onChange={setField("notes")}
          placeholder="Tasting notes from the bag, farm details, your first impressions..."
        />
      </Field>
      <div style={{ marginTop: 14 }}>
        <Field label="Links / QR URLs">
          <Txt
            value={form.linksText}
            onChange={setField("linksText")}
            placeholder={"One link per line\nhttps://roaster.com/coffee-name"}
          />
        </Field>
      </div>
      <div className="mobile-form-actions" style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 18 }}>
        <Btn variant="ghost" onClick={onClose}>
          Cancel
        </Btn>
        <Btn
          onClick={() => {
            if (!form.name || !form.roaster) return;
            const { linksText, ...rest } = form;
            onSave({
              ...buildManagedInventoryRecord({
                nextFields: {
                  ...rest,
                  links: normalizeLinksInput(form.linksText),
                  updatedAt: todayFn(),
                },
                existingItem: bean,
                mode,
              }),
              id: mode === "create" ? uid() : bean.id,
              createdAt: mode === "create" ? todayFn() : bean.createdAt,
            });
          }}
          disabled={!form.name || !form.roaster}
        >
          {mode === "edit" ? "Save Bean" : mode === "repurchase" ? "Repurchase Bean" : "Add Bean"}
        </Btn>
      </div>
    </div>
  );
}
