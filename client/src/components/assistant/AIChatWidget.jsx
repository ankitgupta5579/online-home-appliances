import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, Send, Sparkles, X, RefreshCw } from "lucide-react";
import ReactMarkdown from "react-markdown";

import { brand } from "../../config/brand";
import { sendChatMessage } from "../../services/aiService";
import {
  applyFailureState,
  buildChatHistory,
  createInitialMessages,
  prepareRetryState,
} from "./chatHistory";

const SUGGESTED_PROMPTS = [
  "Best 1.5 Ton 5-star split AC?",
  "Compare front-load washing machines",
  "Any active coupon codes?",
  "How does delivery & installation work?",
];

const resolveInternalProductPath = (href) => {
  if (typeof href !== "string") return null;
  const trimmed = href.trim();
  if (/^\/products\/[A-Za-z0-9_-]+$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    const isAllowedHost =
      parsed.hostname === "nivaas-one.vercel.app" ||
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1";
    if (isAllowedHost && /^\/products\/[A-Za-z0-9_-]+$/.test(parsed.pathname)) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
  } catch {
    // Ignore invalid URLs
  }
  return null;
};

export default function AIChatWidget() {
  const { pathname } = useLocation();
  const isProductDetailPage = pathname.startsWith("/products/");
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [lastFailedText, setLastFailedText] = useState("");
  const [isScrolledPast300, setIsScrolledPast300] = useState(false);
  const [isLauncherExpandedByFocus, setIsLauncherExpandedByFocus] = useState(false);

  const [messages, setMessages] = useState(() =>
    createInitialMessages(brand.assistantGreeting)
  );

  const listRef = useRef(null);
  const lastAssistantRef = useRef(null);
  const msgSeqRef = useRef(0);
  const messagesRef = useRef(messages);

  const commitMessages = (updater) => {
    const next =
      typeof updater === "function" ? updater(messagesRef.current) : updater;
    messagesRef.current = next;
    setMessages(next);
  };

  const nextId = (prefix) => {
    msgSeqRef.current += 1;
    return `${prefix}-${msgSeqRef.current}`;
  };

  // Keep greeting anchored at top on first open, scroll long AI replies to their start, and keep typing/user prompts at bottom
  useEffect(() => {
    const list = listRef.current;
    if (!isOpen || !list) return;

    if (!isTyping && messages.length <= 1) {
      list.scrollTop = 0;
      return;
    }

    const lastMessage = messages[messages.length - 1];
    const shouldScrollToReplyStart =
      !isTyping &&
      messages.length > 1 &&
      lastMessage?.role === "assistant" &&
      lastAssistantRef.current;

    if (shouldScrollToReplyStart) {
      list.scrollTop = Math.max(0, lastAssistantRef.current.offsetTop - 12);
      return;
    }

    list.scrollTop = list.scrollHeight;
  }, [messages, isTyping, isOpen]);

  // Close chatbot when Escape key is pressed
  useEffect(() => {
    if (!isOpen) return;

    const onKey = (e) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen]);

  // Collapse desktop launcher pill after scrolling past 300px
  useEffect(() => {
    const onScroll = () => {
      setIsScrolledPast300(window.scrollY > 300);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const showDesktopLabel =
    (pathname === "/" && !isScrolledPast300) || isLauncherExpandedByFocus;

  // Send customer message to Gemini backend (supports retrying failed turns without duplicating)
  async function submitPrompt(rawText, { failedUserId = null, errorId = null } = {}) {
    const text = rawText.trim();

    if (!text || isTyping) return;

    setLastFailedText("");

    let activeUserId = failedUserId;
    let historySnapshot;

    if (failedUserId) {
      historySnapshot = buildChatHistory(messagesRef.current, failedUserId);
      commitMessages((prev) => prepareRetryState(prev, failedUserId, errorId));
    } else {
      historySnapshot = buildChatHistory(messagesRef.current);
      activeUserId = nextId("u");
      const userMsg = {
        id: activeUserId,
        role: "user",
        text,
        failed: false,
      };
      commitMessages((prev) => [
        ...prev.filter((msg) => msg.role !== "error"),
        userMsg,
      ]);
      setInput("");
    }

    setIsTyping(true);

    try {
      const res = await sendChatMessage(text, historySnapshot);

      commitMessages((prev) => [
        ...prev,
        {
          id: nextId("a"),
          role: "assistant",
          text: res.reply || "I am here to help you compare appliances.",
        },
      ]);
    } catch (error) {
      console.error("AI chat request failed:", error);

      setLastFailedText(text);

      const errorMessage =
        error?.response?.data?.message ||
        error?.message ||
        "Could not reach the assistant right now.";

      commitMessages((prev) =>
        applyFailureState(prev, activeUserId, {
          id: nextId("e"),
          role: "error",
          failedUserId: activeUserId,
          text: errorMessage,
        })
      );
    } finally {
      setIsTyping(false);
    }
  }

  return (
    <div
      className={`fixed ${isOpen ? "z-50" : "z-[34]"} ${
        isOpen
          ? "inset-x-4 md:inset-x-auto md:right-6"
          : "right-4 md:right-6"
      } ${
        isProductDetailPage
          ? "bottom-[calc(10.5rem+env(safe-area-inset-bottom))] lg:bottom-6"
          : "bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-6"
      }`}
    >
      {isOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={brand.assistantName}
          className="ml-auto flex h-[min(460px,calc(100dvh-7.5rem))] w-full max-w-[370px] flex-col overflow-hidden rounded-[16px] border border-border bg-white shadow-lg sm:h-[470px] sm:w-[370px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between bg-primary-deep px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <img
                src="/brand/logo-mark.svg"
                alt="Nivaas Assistant"
                width={32}
                height={32}
                className="block h-8 w-8 shrink-0"
              />
              <div>
                <p className="font-serif text-[18px] font-semibold leading-tight text-white">
                  {brand.assistantName}
                </p>

                <p className="text-[14px] text-accent">
                  Need help choosing?
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label={`Close ${brand.assistantName}`}
              className="flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[10px] text-white transition-colors hover:bg-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Messages */}
          <div
            ref={listRef}
            className="relative flex-1 space-y-3 overflow-y-auto bg-white p-4"
          >
            {messages.map((msg, idx) => {
              const isLastAssistant =
                idx === messages.length - 1 && msg.role === "assistant";
              return (
              <div
                key={msg.id}
                ref={isLastAssistant ? lastAssistantRef : null}
                className={`flex ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] break-words rounded-[12px] px-3.5 py-2.5 text-[14px] leading-relaxed ${
                    msg.role === "user"
                      ? "whitespace-pre-line bg-primary text-white"
                      : msg.role === "error"
                      ? "whitespace-pre-line border border-sale/30 bg-sale/5 text-sale"
                      : "border border-border bg-surface-alt text-ink"
                  }`}
                >
                  {/* Render customer and error messages as plain text */}
                  {msg.role === "user" || msg.role === "error" ? (
                    msg.text
                  ) : (
                    /* Render Gemini responses using Markdown */
                    <ReactMarkdown
                      components={{
                        p: ({ children }) => (
                          <p className="mb-2 last:mb-0">
                            {children}
                          </p>
                        ),

                        h1: ({ children }) => (
                          <h1 className="mb-2 mt-3 text-base font-bold">
                            {children}
                          </h1>
                        ),

                        h2: ({ children }) => (
                          <h2 className="mb-2 mt-3 text-sm font-bold">
                            {children}
                          </h2>
                        ),

                        h3: ({ children }) => (
                          <h3 className="mb-2 mt-3 text-sm font-bold">
                            {children}
                          </h3>
                        ),

                        strong: ({ children }) => (
                          <strong className="font-bold">
                            {children}
                          </strong>
                        ),

                        ul: ({ children }) => (
                          <ul className="mb-2 list-disc space-y-1 pl-4">
                            {children}
                          </ul>
                        ),

                        ol: ({ children }) => (
                          <ol className="mb-2 list-decimal space-y-1 pl-4">
                            {children}
                          </ol>
                        ),

                        li: ({ children }) => (
                          <li className="pl-0.5">
                            {children}
                          </li>
                        ),

                        hr: () => (
                          <hr className="my-3 border-bone" />
                        ),

                        blockquote: ({ children }) => (
                          <blockquote className="my-2 border-l-2 border-primary pl-3 text-muted">
                            {children}
                          </blockquote>
                        ),

                        code: ({ children }) => (
                          <code className="rounded bg-bg px-1 py-0.5 text-[11px]">
                            {children}
                          </code>
                        ),

                        pre: ({ children }) => (
                          <pre className="my-2 overflow-x-auto rounded bg-bg p-2 text-[12px]">
                            {children}
                          </pre>
                        ),

                        a: ({ href, children }) => {
                          const internalPath = resolveInternalProductPath(href);
                          if (internalPath) {
                            return (
                              <Link
                                to={internalPath}
                                onClick={() => {
                                  if (
                                    typeof window !== "undefined" &&
                                    window.innerWidth < 768
                                  ) {
                                    setIsOpen(false);
                                  }
                                }}
                                className="inline rounded-[6px] border border-primary/20 bg-white px-1.5 py-0.5 font-semibold text-primary underline decoration-accent underline-offset-2 box-decoration-clone transition-colors hover:border-accent hover:bg-surface-alt"
                              >
                                {children}
                                <ArrowUpRight
                                  className="ml-0.5 inline h-3.5 w-3.5 align-text-bottom text-accent-text"
                                  aria-hidden="true"
                                />
                              </Link>
                            );
                          }

                          if (typeof href === "string" && /^https?:\/\//i.test(href.trim())) {
                            return (
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-medium text-primary underline"
                              >
                                {children}
                              </a>
                            );
                          }

                          return <span className="font-medium">{children}</span>;
                        },
                      }}
                    >
                      {msg.text}
                    </ReactMarkdown>
                  )}

                  {/* Retry button */}
                  {msg.role === "error" && lastFailedText && (
                    <button
                      type="button"
                      onClick={() =>
                        submitPrompt(lastFailedText, {
                          failedUserId: msg.failedUserId,
                          errorId: msg.id,
                        })
                      }
                      className="mt-2 inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 px-2 font-semibold underline"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry
                    </button>
                  )}
                </div>
              </div>
              );
            })}

            {/* Loading indicator */}
            {isTyping && (
              <div className="flex justify-start">
                <div className="rounded-[12px] border border-bone bg-surface px-3.5 py-2 text-[14px] text-muted">
                  Thinking...
                </div>
              </div>
            )}

            {/* Suggested prompts */}
            {messages.length <= 2 && !isTyping && (
              <div className="flex flex-wrap gap-2 pt-2">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => submitPrompt(prompt)}
                    className="min-h-[44px] cursor-pointer rounded-[10px] border border-border bg-white px-3 py-2 text-left text-[14px] font-medium text-ink transition-colors hover:border-accent hover:bg-surface-alt"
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
            className="flex items-end gap-2 border-t border-border bg-white p-2.5"
          >
            <textarea
              id="assistant-prompt"
              name="assistantPrompt"
              rows={1}
              maxLength={2000}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submitPrompt(input);
                }
              }}
              placeholder="Ask about capacity, specs, offers..."
              aria-label="Ask Nivaas Assistant"
              className="h-11 min-h-[44px] max-h-24 flex-1 resize-none overflow-y-auto rounded-[10px] border border-border bg-white px-3 py-2.5 text-[14px] leading-5 text-ink placeholder:text-muted focus:border-accent focus:outline-none"
            />

            <button
              type="submit"
              disabled={!input.trim() || isTyping}
              aria-label="Send message"
              className="flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-transparent bg-primary text-white transition-all hover:border-accent hover:bg-primary-deep disabled:opacity-45"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          onMouseEnter={() => setIsLauncherExpandedByFocus(true)}
          onMouseLeave={() => setIsLauncherExpandedByFocus(false)}
          onFocus={() => setIsLauncherExpandedByFocus(true)}
          onBlur={() => setIsLauncherExpandedByFocus(false)}
          aria-label="Ask Nivaas AI"
          className={`flex h-14 w-14 min-h-[44px] cursor-pointer items-center justify-center rounded-full border border-accent bg-primary p-0 text-[15px] font-medium text-white shadow-lg transition-all duration-200 hover:-translate-y-px hover:bg-primary-deep motion-reduce:transition-none ${
            showDesktopLabel
              ? "md:h-12 md:w-auto md:gap-2 md:px-4 md:py-2"
              : "md:h-14 md:w-14 md:p-0"
          }`}
        >
          <img
            src="/brand/logo-mark.svg"
            alt=""
            width={24}
            height={24}
            className="block h-6 w-6 shrink-0"
            aria-hidden="true"
          />
          <span
            className={
              showDesktopLabel
                ? "hidden md:inline-flex md:items-center md:gap-1.5"
                : "hidden"
            }
          >
            <Sparkles className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <span>Ask Nivaas AI</span>
          </span>
        </button>
      )}
    </div>
  );
}
