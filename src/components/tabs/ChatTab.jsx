import { useEffect, useRef, useState } from "react";
import { C } from "../../constants/coffee.js";
import { sendCoffeeChat, useGeminiAvailability } from "../../lib/gemini.js";
import { Btn, Header, Panel } from "../ui.jsx";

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
      parts.push(<strong key={`strong-${match.index}`}>{match[2]}</strong>);
    } else if (match[3]) {
      parts.push(<em key={`em-${match.index}`}>{match[3]}</em>);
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
    blocks.push({ type: "paragraph", content: paragraph.join(" ") });
    paragraph = [];
  };

  const flushList = () => {
    if (!listItems.length) return;
    blocks.push({ type: "list", items: listItems });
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
            <ul key={`list-${index}`} style={{ margin: 0, paddingLeft: 18 }}>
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

  const statusClass = tone === "danger"
    ? "status-banner status-banner--danger"
    : "status-banner status-banner--muted";

  const send = async () => {
    if (sendDisabled) return;

    const userMsg = { role: "user", content: input.trim() };
    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setInput("");
    setLoading(true);

    try {
      const reply = await sendCoffeeChat({ messages: newHistory });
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
    <div className="chat-shell">
      <Header
        eyebrow="Assistant"
        title="Coffee Assistant"
        sub={`Knows your journal context across ${beans.length} beans, ${brews.length} brews, and ${roasts.length} roasts.`}
      />

      <div className={statusClass}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ fontSize: 13, fontWeight: 800 }}>{statusLabel}</div>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.75 }}>
            {status.replaceAll("_", " ")}
          </div>
        </div>
        <div style={{ marginTop: 4, fontSize: 12, lineHeight: 1.55 }}>{statusHint}</div>
      </div>

      {chatError ? (
        <div className="status-banner status-banner--danger">
          Technical detail: {chatError}
        </div>
      ) : canChat === false && !requiresPasscode ? (
        <div className="status-banner status-banner--muted">
          Add <code>GEMINI_API_KEY</code> to your Roasti server env file to enable chat.
        </div>
      ) : requiresPasscode && !authenticated ? (
        <div className="status-banner status-banner--muted">
          Enter the shared Gemini passcode to enable chat on this device.
        </div>
      ) : null}

      <div className="chat-transcript">
        {messages.length === 0 ? (
          <Panel title="Conversation Starters" sub="Ask about your logs, get brew advice, or explore coffee science using your own journal context.">
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setInput(suggestion)}
                  style={{
                    padding: "10px 14px",
                    borderRadius: 999,
                    border: "1.5px solid var(--border)",
                    background: "rgba(255, 252, 246, 0.84)",
                    color: "var(--espresso)",
                    cursor: "pointer",
                  }}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </Panel>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {messages.map((msg, index) => (
              <div key={index} style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start" }}>
                <div className={`chat-bubble ${msg.role === "user" ? "chat-bubble--user" : "chat-bubble--assistant"}`}>
                  {msg.role === "assistant" ? <MarkdownMessage content={msg.content} /> : msg.content}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{ display: "flex", justifyContent: "flex-start" }}>
                <div className="chat-bubble chat-bubble--assistant">Thinking...</div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <div className="chat-compose">
        <textarea
          name="roasti-chat-input"
          autoComplete="off"
          autoCorrect="off"
          data-bwignore="true"
          data-1p-ignore="true"
          data-lpignore="true"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              send();
            }
          }}
          placeholder="Ask about your brews, recipes, roast logs, or coffee technique..."
          rows={2}
          style={{
            flex: 1,
            minHeight: 54,
            padding: "14px 16px",
            border: "1.5px solid var(--border)",
            borderRadius: 16,
            fontSize: 14,
            fontFamily: "inherit",
            resize: "none",
            outline: "none",
            background: "var(--panel-strong)",
            color: "var(--ink)",
            maxHeight: 140,
          }}
        />
        <Btn onClick={send} disabled={sendDisabled} title={disabledReason || undefined} style={{ minWidth: 120 }}>
          Send
        </Btn>
      </div>

      {disabledReason && (
        <div style={{ marginTop: 8, fontSize: 12, color: passcodeLocked || canChat === false ? "#9f3a20" : C.muted, lineHeight: 1.5 }}>
          {disabledReason}
        </div>
      )}
    </div>
  );
}
