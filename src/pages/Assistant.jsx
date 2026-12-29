import { useState, useEffect, useRef } from "react";
import {
  Send,
  Mic,
  Volume2,
  Square,
  AlertCircle,
  Info,
  ExternalLink,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import PageHeader from "../components/PageHeader";
import ApiError from "../components/ApiError";
import {
  askAssistant,
  getUnitCategoryCounts,
  getAssistantHealth,
} from "../services/api";
import { INGRES_HOME } from "../config/links";

const STORAGE_KEY = "hydroassist.assistant.v1";
const MAX_QUESTION_CHARS = 500;
const MAX_MESSAGES = 50;

const suggested = [
  "Which talukas are over-exploited?",
  "What is the groundwater status of Pune?",
  "How many safe units are there?",
  "Explain stage of groundwater extraction.",
];

const isVoiceSupported =
  typeof window !== "undefined" &&
  (window.SpeechRecognition || window.webkitSpeechRecognition);

const WARNING_TEXT = {
  year_unverified_district:
    "This district year is not verified against CGWB state totals.",
  year_not_source_checked:
    "This year has not been checked against an official state total.",
  taluka_category_only: "Only the category is available at taluka level.",
  default_year_used: "No year was given; the latest verified year was used.",
  newer_year_available: "A newer year is available in the data.",
  machine_translated: "Machine-translated, not yet reviewed.",
  chat_full: "This chat has reached its message limit. Start a new chat.",
};

function loadState() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return { messages: [], context: null };
    const parsed = JSON.parse(raw);
    return {
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      context: parsed.context || null,
    };
  } catch {
    return { messages: [], context: null };
  }
}

function saveState(messages, context) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ messages, context }));
  } catch {
    // ignore storage failures
  }
}

export default function Assistant() {
  const { i18n } = useTranslation();
  const [messages, setMessages] = useState(() => loadState().messages);
  const [context, setContext] = useState(() => loadState().context);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [apiError, setApiError] = useState(null);
  const [checking, setChecking] = useState(true);
  const [health, setHealth] = useState(null);
  const [conversationId, setConversationId] = useState(() =>
    crypto.randomUUID(),
  );
  const scrollRef = useRef(null);
  const recognitionRef = useRef(null);

  // Persist messages + context across refresh
  useEffect(() => {
    saveState(messages, context);
  }, [messages, context]);

  // Ping the API on mount so error state appears immediately if backend is down
  useEffect(() => {
    let cancelled = false;
    getUnitCategoryCounts("2025")
      .then(() => {
        if (!cancelled) setChecking(false);
      })
      .catch((err) => {
        if (!cancelled) {
          setApiError(err.message || "Failed to reach the API");
          setChecking(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch assistant health once on mount (for the AI-mode footnote).
  useEffect(() => {
    let cancelled = false;
    getAssistantHealth()
      .then((h) => {
        if (!cancelled) setHealth(h);
      })
      .catch(() => {
        // health is optional; ignore failures
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

  // --- Voice input (unchanged) ---
  useEffect(() => {
    if (!isVoiceSupported) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SR();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang =
      { en: "en-IN", hi: "hi-IN", mr: "mr-IN" }[i18n.language] || "en-IN";
    recognition.onstart = () => {
      setIsListening(true);
      setVoiceError("");
    };
    recognition.onresult = (e) => {
      let t = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) t += e.results[i][0].transcript;
      }
      if (t) setInput((prev) => (prev ? `${prev} ${t.trim()}` : t.trim()));
    };
    recognition.onerror = (e) => {
      setVoiceError(`Voice error: ${e.error}`);
      setIsListening(false);
    };
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    return () => recognition.stop();
  }, [i18n.language]);

  const toggleListening = () => {
    if (!isVoiceSupported) {
      setVoiceError("Voice requires Chrome/Edge.");
      return;
    }
    if (isListening) recognitionRef.current?.stop();
    else {
      setVoiceError("");
      recognitionRef.current?.start();
    }
  };

  // --- Chat ---
  const send = async (
    text,
    {
      decision = undefined,
      selection = undefined,
      originalQuestion = undefined,
    } = {},
  ) => {
    const q = (text ?? input).trim();
    if (!q) return;
    if (isListening) recognitionRef.current?.stop();

    // Add user message (for clarification selection, show the label)
    const userMsg = {
      role: "user",
      text: q,
      isChoice: !!selection || decision !== undefined,
    };
    setMessages((m) => [...m, userMsg]);
    if (!selection && decision === undefined) setInput("");
    setLoading(true);

    try {
      const data = await askAssistant({
        question: originalQuestion || q,
        language: i18n.language || "en",
        context,
        conversationId,
        contextDecision: decision,
        selection,
      });
      setMessages((m) => [...m, { role: "assistant", data }]);
      if (data.context) setContext(data.context);
    } catch (err) {
      const msg = err.message?.includes("429")
        ? "Too many requests. Please wait a moment and try again."
        : err.message?.includes("400")
          ? "That question could not be processed. Please check the wording and try again."
          : "Could not reach the assistant. Make sure the backend is running.";
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          data: {
            answer: msg,
            facts: [],
            sources: [],
            warnings: [],
            followUps: [],
          },
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const startNewChat = () => {
    if (messages.length >= 2) {
      const ok = window.confirm(
        "This clears the current conversation. Continue?",
      );
      if (!ok) return;
    }
    setMessages([]);
    setContext(null);
    setConversationId(crypto.randomUUID());
    setInput("");
    sessionStorage.removeItem(STORAGE_KEY);
  };

  const readAloud = (text) => {
    if (!("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang =
      { en: "en-IN", hi: "hi-IN", mr: "mr-IN" }[i18n.language] || "en-IN";
    window.speechSynthesis.speak(u);
  };

  const handleClarification = (clarification, choice, originalQuestion) => {
    if (clarification.type === "confirm_context") {
      const decision = choice === "continue" ? "continue" : "reset";
      send(originalQuestion || "continue", { decision });
    } else {
      // Structured choice: { label, value }
      const label = typeof choice === "object" ? choice.label : String(choice);
      const selection = typeof choice === "object" ? choice.value : undefined;
      send(label, { selection, originalQuestion });
    }
  };

  const atLimit = messages.length >= MAX_MESSAGES;

  if (apiError) return <ApiError error={apiError} />;
  if (checking)
    return <div className="p-8 text-center text-muted">Loading…</div>;

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] w-full">
      <div className="flex items-start justify-between">
        <PageHeader
          title="Groundwater Assistant"
          subtitle="Ask about Maharashtra groundwater."
        />
        <button
          onClick={startNewChat}
          disabled={messages.length === 0}
          className="btn-secondary text-xs h-9 disabled:opacity-50">
          New chat
        </button>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto card p-4 sm:p-6 mb-4 flex flex-col">
        {messages.length === 0 ? (
          <div className="m-auto max-w-2xl text-center py-6">
            <h2 className="text-lg font-semibold">
              Welcome to the Groundwater Assistant
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6 text-left">
              {suggested.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="card p-4 text-sm text-left hover:border-aqua transition">
                  {s}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-center gap-2 mt-8 text-xs text-muted">
              <Info className="w-3.5 h-3.5" />
              <span>Voice uses your browser's speech service.</span>
            </div>
          </div>
        ) : (
          <div className="space-y-6 max-w-3xl mx-auto w-full">
            {messages.map((m, i) => {
              // Track the last user message before this assistant message as originalQuestion
              let originalQuestion = "";
              if (m.role === "assistant") {
                for (let j = i - 1; j >= 0; j--) {
                  if (messages[j].role === "user" && !messages[j].isChoice) {
                    originalQuestion = messages[j].text;
                    break;
                  }
                }
              }
              return m.role === "user" ? (
                <div key={i} className="flex justify-end">
                  <div className="bg-teal text-white rounded-2xl rounded-tr-sm px-4 py-3 max-w-[80%] text-sm">
                    {m.text}
                  </div>
                </div>
              ) : (
                <AssistantMessage
                  key={i}
                  data={m.data}
                  originalQuestion={originalQuestion}
                  onFollowUp={(q) => send(q)}
                  onClarify={(clar, choice) =>
                    handleClarification(clar, choice, originalQuestion)
                  }
                  onReadAloud={readAloud}
                />
              );
            })}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-subtle rounded-2xl px-4 py-3 text-sm text-muted">
                  Thinking…
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {voiceError && (
        <div className="mb-2 px-4 py-2 bg-over/10 border border-over/20 rounded-lg text-sm text-over flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          {voiceError}
        </div>
      )}

      {health?.llm?.enabled && (
        <p className="mb-2 text-[11px] text-muted">
          AI mode: your question text may be processed by a third-party AI
          service.
        </p>
      )}

      <div className="card p-2 flex items-center gap-2 shadow-sm relative">
        <button
          onClick={toggleListening}
          disabled={!isVoiceSupported}
          className={`p-3 rounded-xl ${isListening ? "bg-over/10 text-over animate-pulse" : "text-muted hover:text-teal"}`}>
          {isListening ? (
            <Square className="w-5 h-5" />
          ) : (
            <Mic className="w-5 h-5" />
          )}
        </button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder={
            atLimit ? "Start a new chat to continue" : "Ask a question..."
          }
          disabled={atLimit}
          maxLength={MAX_QUESTION_CHARS}
          className="flex-1 h-10 bg-transparent text-sm focus:outline-none"
        />
        <span className="text-xs text-muted whitespace-nowrap">
          {input.length}/{MAX_QUESTION_CHARS}
        </span>
        <button
          onClick={() => send()}
          disabled={!input.trim() || loading || atLimit}
          className="btn-primary px-6 flex items-center gap-2">
          <Send className="w-4 h-4" /> Send
        </button>
      </div>
    </div>
  );
}

function AssistantMessage({
  data,
  originalQuestion,
  onFollowUp,
  onClarify,
  onReadAloud,
}) {
  if (!data) return null;

  return (
    <div className="flex justify-start">
      <div className="bg-subtle border border-border/50 rounded-2xl rounded-tl-sm px-5 py-4 max-w-[90%] text-sm">
        {data.answeredBy === "llm" && (
          <span className="inline-block mb-1 text-[10px] font-medium uppercase tracking-wide text-teal">
            AI-assisted
          </span>
        )}
        <p className="text-ink leading-relaxed">{data.answer}</p>

        {/* Interpretation line */}
        {data.interpretation && (
          <p className="mt-1 text-xs text-muted italic">
            {data.interpretation}
          </p>
        )}

        {/* Facts */}
        {data.facts && data.facts.length > 0 && (
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
            {data.facts.map((f) => (
              <div
                key={f.key}
                className="p-2 rounded-lg bg-white border border-border/40">
                <p className="text-[10px] text-muted uppercase tracking-wide">
                  {f.label}
                </p>
                <p className="text-sm font-semibold text-ink">{f.display}</p>
              </div>
            ))}
          </div>
        )}

        {/* Warnings */}
        {data.warnings && data.warnings.length > 0 && (
          <div className="mt-3 space-y-1">
            {data.warnings.map((w) => (
              <p key={w} className="text-xs text-semcritical">
                ⚠ {WARNING_TEXT[w] || w}
              </p>
            ))}
          </div>
        )}

        {/* Clarification buttons */}
        {data.clarification && (
          <div className="mt-3 flex flex-wrap gap-2">
            {data.clarification.type === "confirm_context" ? (
              <>
                <button
                  onClick={() => onClarify(data.clarification, "continue")}
                  className="btn-secondary text-xs">
                  Continue with that
                </button>
                <button
                  onClick={() => onClarify(data.clarification, "reset")}
                  className="btn-secondary text-xs">
                  New question
                </button>
              </>
            ) : (
              data.clarification.options?.map((opt, idx) => (
                <button
                  key={opt.label || idx}
                  onClick={() => onClarify(data.clarification, opt)}
                  className="btn-secondary text-xs">
                  {opt.label}
                </button>
              ))
            )}
          </div>
        )}

        {/* Follow-ups */}
        {data.followUps && data.followUps.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {data.followUps.map((q) => (
              <button
                key={q}
                onClick={() => onFollowUp(q)}
                className="text-xs px-3 py-1 rounded-full border border-teal/30 text-teal hover:bg-aqua/10 transition">
                {q}
              </button>
            ))}
          </div>
        )}

        {/* Sources + read aloud */}
        <div className="mt-4 pt-3 border-t border-border/60 flex justify-between">
          <details>
            <summary className="text-xs text-teal cursor-pointer">
              Sources
            </summary>
            <div className="mt-2 text-xs text-muted space-y-1">
              {(data.sources || []).map((s, j) => (
                <p key={j}>
                  {s.label} — {s.year} — {s.dataset}
                  {s.verified === true
                    ? " ✓"
                    : s.verified === false
                      ? " (unverified)"
                      : ""}
                </p>
              ))}
              <a
                href={INGRES_HOME}
                target="_blank"
                rel="noopener noreferrer"
                className="text-teal flex items-center gap-1">
                Verify on INGRES <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </details>
          <button
            onClick={() => onReadAloud(data.answer)}
            className="text-xs text-muted hover:text-teal flex items-center gap-1">
            <Volume2 className="w-3.5 h-3.5" /> Read
          </button>
        </div>
      </div>
    </div>
  );
}
