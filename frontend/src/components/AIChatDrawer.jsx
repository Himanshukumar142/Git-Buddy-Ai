import { useState, useRef, useEffect } from "react";
import { chatWithIssueAI } from "../api";

export default function AIChatDrawer({ issue, onClose }) {
  const [messages, setMessages] = useState([
    {
      role: "model",
      content: `👋 Hi! I'm your **AI Code Review Assistant**. I've analyzed this finding in \`${issue.file || "your code"}\`.\n\nYou can ask me to write a custom unit test, explain why this vulnerability matters, or provide alternative ways to refactor the code!`,
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  async function handleSend(textToSend) {
    const question = (textToSend || input).trim();
    if (!question || loading) return;

    const userMsg = { role: "user", content: question };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const history = nextMessages
        .filter((m) => m.role === "user" || m.role === "model")
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await chatWithIssueAI(issue.id, question, history);
      setMessages((prev) => [
        ...prev,
        { role: "model", content: res.response || "No response received." },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "model",
          content: `⚠️ **Error:** ${err.message || "Failed to communicate with AI."}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  const promptChips = [
    { label: "💡 Explain in plain English", query: "Can you explain this issue in simple, beginner-friendly terms?" },
    { label: "🧪 Generate unit test", query: "Write a complete unit test covering this bug and verifying the fix." },
    { label: "🛡️ Step-by-step fix", query: "Give me the exact step-by-step fix and explain any edge cases to watch out for." },
    { label: "⚡ Performance impact", query: "What is the performance or security impact if this is left unfixed?" },
  ];

  return (
    <aside className="ai-chat-drawer-overlay" onClick={onClose}>
      <div className="ai-chat-drawer glass" onClick={(e) => e.stopPropagation()}>
        {/* Drawer Header */}
        <header className="chat-drawer-header">
          <div className="chat-drawer-title-group">
            <div className="chat-ai-badge">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
              <span>AI Issue Architect</span>
            </div>
            <h3 className="chat-issue-title">{issue.problem}</h3>
            <div className="chat-issue-meta">
              <span className={`badge sev-${issue.severity}`}>{issue.severity}</span>
              <span className="category">{issue.category}</span>
              <span className="file-tag">{issue.file || "General"}</span>
              <span className="line-tag">{issue.line ? `Line ${issue.line}` : "File-level"}</span>
            </div>
          </div>
          <button type="button" className="chat-close-btn" onClick={onClose} aria-label="Close Drawer">
            ✕
          </button>
        </header>

        {/* Quick Suggestion Chips */}
        <div className="chat-chips-bar">
          {promptChips.map((chip, idx) => (
            <button
              key={idx}
              type="button"
              className="chat-chip-btn"
              onClick={() => handleSend(chip.query)}
              disabled={loading}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Messages Stream */}
        <div className="chat-messages-container">
          {messages.map((m, idx) => (
            <div key={idx} className={`chat-message-row ${m.role === "user" ? "is-user" : "is-ai"}`}>
              <div className="chat-message-bubble">
                <div className="chat-message-text" style={{ whiteSpace: "pre-wrap" }}>
                  {m.content}
                </div>
              </div>
            </div>
          ))}
          {loading && (
            <div className="chat-message-row is-ai">
              <div className="chat-message-bubble is-loading">
                <span className="dot-pulse" />
                <span className="dot-pulse" />
                <span className="dot-pulse" />
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <footer className="chat-input-footer">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="chat-input-form"
          >
            <input
              ref={inputRef}
              type="text"
              placeholder="Ask a question about this bug or fix..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={loading}
              className="chat-text-input"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="chat-send-btn"
              title="Send (Enter)"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </button>
          </form>
          <div className="chat-footer-credit">Powered by Gemini 3.5 Flash • Context-aware assistant</div>
        </footer>
      </div>
    </aside>
  );
}
