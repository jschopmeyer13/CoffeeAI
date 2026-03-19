import { useEffect, useRef, useState } from "react";
import { C } from "../../constants/coffee.js";
import { sendCoffeeChat, useGeminiAvailability } from "../../lib/gemini.js";
import { Btn, Header } from "../ui.jsx";

function renderInlineMarkdown(text) {
  const parts = [];
  const pattern = /(\*\*([^*]+)\*\*|\*([^*]+)\*)/g;
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    if (match[2]) {
      parts.push(
        <strong key={`strong-${match.index}`} style={{ fontWeight: 700 }}>
          {match[2]}
        </strong>,
      );
    } else if (match[3]) {
      parts.push(
        <em key={`em-${match.index}`} style={{ fontStyle: "italic" }}>
          {match[3]}
        </em>,
      );
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}

function MarkdownMessage({ content }) {
  const lines = content.split("\n");
  const blocks = [];
  let paragraph = [];
  let listItems = [];

  const flushParagraph = () => {
    if (!paragraph.length) return;
    blocks.push({
      type: "paragraph",
      content: paragraph.join(" "),
    });
    paragraph = [];
  };

  const flushList = () => {
    if (!listItems.length) return;
    blocks.push({
      type: "list",
      items: listItems,
    });
    listItems = [];
  };

  lines.forEach((line) => {
    const trimmed = line.trim();
    const bulletMatch = trimmed.match(/^[-*]\s+(.*)$/);

    if (!trimmed) {
      flushParagraph();
      flushList();
      return;
    }

    if (bulletMatch) {
      flushParagraph();
      listItems.push(bulletMatch[1]);
      return;
    }

    flushList();
    paragraph.push(trimmed);
  });

  flushParagraph();
  flushList();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {blocks.map((block, index) => {
        if (block.type === "list") {
          return (
            <ul key={`list-${index}`} style={{ margin: 0, paddingLeft: 20 }}>
              {block.items.map((item, itemIndex) => (
                <li key={`item-${itemIndex}`} style={{ marginBottom: 4 }}>
                  {renderInlineMarkdown(item)}
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={`paragraph-${index}`} style={{ margin: 0 }}>
            {renderInlineMarkdown(block.content)}
          </p>
        );
      })}
    </div>
  );
}

export default function ChatTab({ beans, brews, roasts }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);
  const {
    enabled: canChat,
    requiresPasscode,
    authenticated,
    error: chatError,
    status,
    statusLabel,
    statusHint,
    tone,
  } = useGeminiAvailability();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const checkingAvailability = canChat === null;
  const passcodeLocked = requiresPasscode && !authenticated;
  const sendDisabled = checkingAvailability || loading || canChat === false || passcodeLocked || !input.trim();
  const disabledReason = loading
    ? "Roasti is thinking..."
    : checkingAvailability
      ? "Checking the local AI backend..."
      : passcodeLocked
        ? statusHint || chatError || "Enter the shared Gemini passcode to enable chat on this device."
        : canChat === false
          ? statusHint || chatError || "Gemini chat is unavailable right now."
          : !input.trim()
            ? "Type a message to enable send."
            : "";

  const statusTheme = tone === "success"
    ? { background: "#eef7f0", border: "1px solid rgba(67, 123, 77, 0.2)", color: "#2f6a3a" }
    : tone === "warning"
      ? { background: "#fff7ea", border: "1px solid rgba(181, 98, 28, 0.2)", color: "#8b6c4a" }
      : tone === "danger"
        ? { background: "#fff1eb", border: "1px solid rgba(159, 58, 32, 0.18)", color: "#9f3a20" }
        : { background: "#f3efe9", border: `1px solid ${C.border}`, color: C.muted };

  const send = async () => {
    if (sendDisabled) return;

    const userMsg = { role: "user", content: input.trim() };
    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setInput("");
    setLoading(true);

    try {
      const reply = await sendCoffeeChat({
        messages: newHistory,
      });
      setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
    } catch (error) {
      const fallback = error instanceof Error ? error.message : "Connection error. Please try again.";
      setMessages((prev) => [...prev, { role: "assistant", content: fallback }]);
    } finally {
      setLoading(false);
    }
  };

  const suggestions = [
    "What should I brew today?",
    "Analyze my recent brew logs",
    "Tips to improve my AeroPress technique",
    "What does my roast data tell you?",
    "Recommend what to pull out next",
  ];

  return (
    <div className="chat-shell" style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 210px)", minHeight: 480 }}>
      <Header title="Coffee Assistant" sub={`Knows your full journal · ${beans.length} beans · ${brews.length} brews · ${roasts.length} roasts`} />
      <div
        style={{
          marginBottom: 12,
          padding: "12px 14px",
          borderRadius: 10,
          ...statusTheme,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ fontSize: 13, fontWeight: 700 }}>
            {statusLabel}
          </div>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.8 }}>
            {status.replaceAll("_", " ")}
          </div>
        </div>
        <div style={{ marginTop: 4, fontSize: 12, lineHeight: 1.5 }}>
          {statusHint}
        </div>
      </div>
      {chatError ? (
        <div
          style={{
            marginBottom: 12,
            padding: "12px 14px",
            background: "#fff1eb",
            border: "1px solid rgba(159, 58, 32, 0.18)",
            borderRadius: 10,
            fontSize: 13,
            color: "#9f3a20",
            lineHeight: 1.5,
          }}
        >
          Technical detail: {chatError}
        </div>
      ) : canChat === false && !requiresPasscode ? (
        <div
          style={{
            marginBottom: 12,
            padding: "12px 14px",
            background: "#f7efe2",
            border: `1px solid ${C.border}`,
            borderRadius: 10,
            fontSize: 13,
            color: C.muted,
          }}
        >
          Add <code>GEMINI_API_KEY</code> to your Roasti server env file to enable chat.
        </div>
      ) : requiresPasscode && !authenticated ? (
        <div
          style={{
            marginBottom: 12,
            padding: "12px 14px",
            background: "#f7efe2",
            border: `1px solid ${C.border}`,
            borderRadius: 10,
            fontSize: 13,
            color: C.muted,
          }}
        >
          Enter the shared Gemini passcode to enable chat on this device.
        </div>
      ) : null}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          background: C.white,
          border: `1.5px solid ${C.border}`,
          borderRadius: 12,
          padding: 20,
          marginBottom: 12,
        }}
      >
        {messages.length === 0 ? (
          <div style={{ textAlign: "center", paddingTop: 48 }}>
            <div style={{ fontSize: 52, marginBottom: 14 }}>☕</div>
            <h3 style={{ fontFamily: "'Playfair Display', serif", color: C.dark, margin: "0 0 8px", fontSize: 20 }}>What's brewing?</h3>
            <p style={{ color: C.muted, fontSize: 14, margin: "0 0 28px" }}>
              Ask about your logs, get recipes, dial in your grind, or explore coffee science.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => setInput(suggestion)}
                  style={{
                    background: C.bg,
                    border: `1.5px solid ${C.border}`,
                    borderRadius: 20,
                    padding: "8px 16px",
                    fontSize: 13,
                    color: C.brown,
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {messages.map((msg, index) => (
              <div key={index} style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start" }}>
                <div
                  className="chat-bubble"
                  style={{
                    maxWidth: "82%",
                    padding: "12px 16px",
                    borderRadius: msg.role === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                    background: msg.role === "user" ? C.accent : C.surface,
                    color: msg.role === "user" ? "#fff" : C.dark,
                    border: msg.role === "assistant" ? `1.5px solid ${C.border}` : "none",
                    fontSize: 14,
                    lineHeight: 1.65,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {msg.role === "assistant" ? <MarkdownMessage content={msg.content} /> : msg.content}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{ display: "flex", justifyContent: "flex-start" }}>
                <div
                  style={{
                    padding: "12px 18px",
                    borderRadius: "16px 16px 16px 4px",
                    background: C.surface,
                    border: `1.5px solid ${C.border}`,
                    fontSize: 13,
                    color: C.muted,
                  }}
                >
                  <span style={{ animation: "pulse 1s infinite" }}>Thinking...</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>
      <div className="chat-compose" style={{ display: "flex", gap: 10, alignItems: "flex-end" }}>
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              send();
            }
          }}
          placeholder="Ask about your brews, get recipe advice, or explore coffee science..."
          rows={2}
          style={{
            flex: 1,
            padding: "12px 16px",
            border: `1.5px solid ${C.border}`,
            borderRadius: 8,
            fontSize: 14,
            fontFamily: "inherit",
            resize: "none",
            outline: "none",
            background: C.white,
            color: C.dark,
            maxHeight: 120,
          }}
        />
        <Btn onClick={send} disabled={sendDisabled} title={disabledReason || undefined} style={{ padding: "14px 22px" }}>
          ↑
        </Btn>
      </div>
      {disabledReason && (
        <div
          style={{
            marginTop: 8,
            fontSize: 12,
            color: passcodeLocked || canChat === false ? "#9f3a20" : C.muted,
            lineHeight: 1.5,
          }}
        >
          {disabledReason}
        </div>
      )}
    </div>
  );
}
