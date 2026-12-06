import { useEffect, useRef, useState } from "react";
import { MessageSquare, Send, X, RefreshCw } from "lucide-react";
import { brand } from "../../config/brand";
import { sendChatMessage } from "../../services/aiService";

const SUGGESTED_PROMPTS = [
  "Best 1.5 Ton 5-star split AC?",
  "Compare front-load washing machines",
  "Any active coupon codes?",
  "How does delivery & installation work?",
];

export default function AIChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [lastFailedText, setLastFailedText] = useState("");
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      role: "assistant",
      text: brand.assistantGreeting,
    },
  ]);

  const listRef = useRef(null);

  useEffect(() => {
    if (isOpen && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, isTyping, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  async function submitPrompt(rawText) {
    const text = rawText.trim();
    if (!text || isTyping) return;

    setLastFailedText("");
    const userMsg = { id: `u-${Date.now()}`, role: "user", text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsTyping(true);

    try {
      const history = messages.map((m) => ({ role: m.role, text: m.text }));
      const res = await sendChatMessage(text, history);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: res.reply || "I am here to help you compare appliances.",
        },
      ]);
    } catch {
      setLastFailedText(text);
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "error",
          text: "Could not reach the assistant right now.",
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  }

  return (
    <div className="fixed bottom-20 right-4 z-40 lg:bottom-6 lg:right-6">
      {isOpen ? (
        <div
          role="dialog"
          aria-label={brand.assistantName}
          className="flex h-[470px] w-[calc(100vw-2rem)] max-w-[370px] flex-col overflow-hidden rounded-[12px] border border-bone bg-surface shadow-lg"
        >
          {/* Header */}
          <div className="flex items-center justify-between bg-primary px-4 py-3 text-bone">
            <div>
              <p className="font-serif text-base font-semibold text-surface">
                {brand.assistantName}
              </p>
              <p className="text-[11px] text-bone/80">Appliance guide & comparisons</p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label={`Close ${brand.assistantName}`}
              className="flex h-9 w-9 items-center justify-center rounded-[8px] text-bone/80 transition-colors hover:bg-primary-hover hover:text-surface cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-bg p-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-line rounded-[12px] px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.role === "user"
                      ? "bg-primary text-surface"
                      : msg.role === "error"
                      ? "border border-sale/30 bg-sale/5 text-sale"
                      : "border border-bone bg-surface text-ink"
                  }`}
                >
                  {msg.text}
                  {msg.role === "error" && lastFailedText && (
                    <button
                      type="button"
                      onClick={() => submitPrompt(lastFailedText)}
                      className="mt-2 inline-flex items-center gap-1 font-semibold underline cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Retry
                    </button>
                  )}
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex justify-start">
                <div className="rounded-[12px] border border-bone bg-surface px-3.5 py-2 text-xs text-muted">
                  Thinking…
                </div>
              </div>
            )}

            {messages.length <= 2 && !isTyping && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => submitPrompt(prompt)}
                    className="rounded-[8px] border border-bone bg-surface px-2.5 py-1.5 text-left text-[11px] font-medium text-ink transition-colors hover:border-primary hover:bg-bone/30 cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitPrompt(input);
            }}
            className="flex items-center gap-2 border-t border-bone bg-surface p-2.5"
          >
            <input
              id="assistant-prompt"
              name="assistantPrompt"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about capacity, specs, offers..."
              aria-label="Ask Nivaas Assistant"
              className="h-10 flex-1 rounded-[8px] border border-bone bg-bg px-3 text-xs text-ink placeholder:text-muted focus:border-primary focus:bg-surface focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || isTyping}
              aria-label="Send message"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-primary text-surface transition-colors hover:bg-primary-hover disabled:opacity-45 cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={`Open ${brand.assistantName}`}
          className="flex h-12 items-center gap-2.5 rounded-full border border-bone bg-primary px-4 text-sm font-medium text-surface shadow-md transition-colors hover:bg-primary-hover cursor-pointer"
        >
          <MessageSquare className="h-4 w-4 text-bone" />
          <span className="hidden sm:inline">{brand.assistantName}</span>
        </button>
      )}
    </div>
  );
}
