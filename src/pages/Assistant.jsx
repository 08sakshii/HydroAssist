import { useState, useRef, useEffect } from "react";
import {
  Send,
  Mic,
  Volume2,
  Square,
  AlertCircle,
  Info,
  ExternalLink,
  FileWarning,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import PageHeader from "../components/PageHeader";
import SourceReference from "../components/SourceReference";
import { getDistricts, getCategoryCounts } from "../services/api";

const suggested = [
  "What is the groundwater status of Pune district?",
  "Which talukas are over-exploited?",
  "Explain stage of groundwater extraction.",
  "What is the status of Mumbai?",
  "What about London?",
];

function mockReply(question) {
  const q = question.toLowerCase();
  const districts = getDistricts();
  const oeCount = getCategoryCounts()["Over-Exploited"];

  // 1. Out of Scope (Refusal)
  if (
    q.includes("london") ||
    q.includes("delhi") ||
    q.includes("usa") ||
    q.includes("america")
  ) {
    return {
      type: "refusal",
      answer:
        "I am specialized in groundwater data for Maharashtra, India. I cannot answer questions about locations outside Maharashtra.",
      points: ["My dataset covers the 355 talukas of Maharashtra."],
      explanation:
        "If you have a question about a specific district in Maharashtra, please ask and I will do my best to help.",
    };
  }

  // 2. District Queries
  if (
    q.includes("pune") ||
    q.includes("nashik") ||
    q.includes("solapur") ||
    q.includes("mumbai")
  ) {
    const searchName = q.includes("pune")
      ? "pune"
      : q.includes("nashik")
        ? "nashik"
        : q.includes("solapur")
          ? "solapur"
          : "mumbai";
    const data = districts.find((d) => d.name.toLowerCase() === searchName);

    // Data Not Available case (e.g., Mumbai has no assessment units in our mock)
    if (!data) {
      return {
        type: "error",
        answer: "Data not available for this district.",
        points: ["This district is not currently in the mock dataset."],
        explanation:
          "In the real INGRES portal, Mumbai is often split into Mumbai City and Mumbai Suburban. Our 355-unit prototype dataset currently only covers rural agricultural districts.",
      };
    }

    return {
      type: "success",
      answer: `${data.name} district is currently assessed as **${data.category}** based on the 2025-26 dataset.`,
      points: [
        `Aggregate Stage of Extraction: ${data.stage}%`,
        `Total Assessment Units: ${data.units}`,
        `Extractable Resource: ${data.extractable_bcm} BCM`,
      ],
      explanation: `This district aggregate is derived from all talukas within ${data.name}.`,
    };
  }

  // 3. Over-exploited query
  if (q.includes("over-exploited") || q.includes("over exploited")) {
    return {
      type: "success",
      answer: `There are currently **${oeCount} Over-Exploited assessment units** in Maharashtra according to the mock dataset.`,
      points: [
        "Solapur: Madha, Karmala",
        "Chhatrapati Sambhajinagar: Gangapur",
        "Ahmednagar: Karjat 2, Jamkhed 2",
      ],
      explanation:
        "Over-Exploited units have extraction exceeding 100% of their extractable resource. These are priority areas for recharge interventions.",
    };
  }

  // 4. Stage of extraction query
  if (q.includes("stage")) {
    return {
      type: "success",
      answer:
        "Stage of groundwater extraction is the ratio of annual extraction to extractable resource, expressed as a percentage.",
      points: [
        "Formula: (Extraction ÷ Extractable Resource) × 100",
        "Safe: ≤ 70%",
        "Semi-Critical: 70–90%",
        "Critical: 90–100%",
        "Over-Exploited: > 100%",
      ],
      explanation:
        "It indicates how intensively groundwater is being used relative to sustainable availability.",
    };
  }

  // 5. Fallback
  return {
    type: "error",
    answer:
      "I'm not sure I understand that question in the context of the current dataset.",
    points: ["Prototype mode — LLM not connected."],
    explanation:
      "Try asking about a specific district's stage of extraction, or ask which talukas are over-exploited.",
  };
}

export default function Assistant() {
  const { i18n } = useTranslation();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");

  const scrollRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

  // Voice Input Logic (Same as before)
  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError("Voice input requires Chrome or Edge.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    const langMap = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };
    recognition.lang = langMap[i18n.language] || "en-IN";

    recognition.onstart = () => {
      setIsListening(true);
      setVoiceError("");
    };
    recognition.onresult = (event) => {
      let finalTranscript = "";
      let interimTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal)
          finalTranscript += event.results[i][0].transcript;
        else interimTranscript += event.results[i][0].transcript;
      }
      if (finalTranscript || interimTranscript) {
        setInput((prev) => {
          const newText = finalTranscript || interimTranscript;
          return prev.trim() ? `${prev} ${newText.trim()}` : newText.trim();
        });
      }
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed")
        setVoiceError("Microphone permission denied.");
      else if (event.error === "no-speech")
        setVoiceError("No speech detected.");
      else if (event.error === "network")
        setVoiceError("Voice requires internet.");
      else setVoiceError(`Voice error: ${event.error}`);
      setIsListening(false);
    };
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    return () => recognition.stop();
  }, [i18n.language]);

  const toggleListening = () => {
    if (isListening) recognitionRef.current?.stop();
    else {
      setVoiceError("");
      recognitionRef.current?.start();
    }
  };

  const send = (text) => {
    const q = text ?? input;
    if (!q.trim()) return;
    if (isListening) recognitionRef.current?.stop();

    setMessages((m) => [...m, { role: "user", text: q }]);
    setInput("");
    setLoading(true);
    setTimeout(() => {
      setMessages((m) => [...m, { role: "assistant", ...mockReply(q) }]);
      setLoading(false);
    }, 600);
  };

  const readAloud = (text) => {
    if ("speechSynthesis" in window) {
      const u = new SpeechSynthesisUtterance(text);
      window.speechSynthesis.speak(u);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] w-full">
      <div className="flex-shrink-0">
        <PageHeader
          title="Groundwater Assistant"
          subtitle="Ask questions about Maharashtra's groundwater resources."
        />
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto card p-4 sm:p-6 mb-4 flex flex-col">
        {messages.length === 0 ? (
          <div className="m-auto max-w-2xl text-center py-6">
            <h2 className="text-lg font-semibold text-ink">
              Welcome to the Groundwater Assistant
            </h2>
            <p className="text-sm text-muted mt-2 mb-6">
              Ask about district status, over-exploited units, extraction
              stages, or compare regions.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
              {suggested.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="card p-4 text-sm text-ink hover:border-aqua hover:shadow-sm transition-all text-left flex items-center justify-between group">
                  <span>{s}</span>
                </button>
              ))}
            </div>
            <div className="flex items-center justify-center gap-2 mt-8 text-xs text-muted">
              <Info className="w-3.5 h-3.5" />
              <span>Voice input uses your browser's speech service.</span>
            </div>
          </div>
        ) : (
          <div className="space-y-6 max-w-3xl mx-auto w-full">
            {messages.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="flex justify-end">
                  <div className="bg-teal text-white rounded-2xl rounded-tr-sm px-4 py-3 max-w-[80%] text-sm shadow-sm">
                    {m.text}
                  </div>
                </div>
              ) : (
                <div key={i} className="flex justify-start">
                  <div
                    className={`rounded-2xl rounded-tl-sm px-5 py-4 max-w-[90%] text-sm shadow-sm border ${
                      m.type === "error"
                        ? "bg-over/5 border-over/20"
                        : m.type === "refusal"
                          ? "bg-semcritical/5 border-semcritical/20"
                          : "bg-subtle border-border/50"
                    }`}>
                    {m.type === "error" && (
                      <div className="flex items-center gap-2 text-over font-semibold mb-2">
                        <FileWarning className="w-4 h-4" /> Data Not Available
                      </div>
                    )}
                    {m.type === "refusal" && (
                      <div className="flex items-center gap-2 text-semcritical font-semibold mb-2">
                        <AlertCircle className="w-4 h-4" /> Out of Scope
                      </div>
                    )}

                    <p className="text-ink leading-relaxed">{m.answer}</p>
                    <ul className="mt-3 space-y-1.5 text-ink/90 list-disc list-inside">
                      {m.points.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                    <p className="mt-3 text-xs text-muted leading-relaxed">
                      {m.explanation}
                    </p>

                    <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between">
                      <details className="group">
                        <summary className="text-xs text-teal cursor-pointer font-medium hover:underline flex items-center gap-1">
                          Assessment Year & Source
                        </summary>
                        <div className="mt-2 text-xs text-muted space-y-1.5">
                          <p>Year: 2025-26 (Mock)</p>
                          {/* 9. Verify on INGRES Link */}
                          <a
                            href="https://indiawris.gov.in/wris/#/groundWater"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-teal hover:underline flex items-center gap-1">
                            Verify on INGRES{" "}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </details>
                      <button
                        onClick={() => readAloud(m.answer)}
                        className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-teal transition-colors">
                        <Volume2 className="w-3.5 h-3.5" /> Read aloud
                      </button>
                    </div>
                  </div>
                </div>
              ),
            )}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-subtle rounded-2xl rounded-tl-sm px-4 py-3 text-sm text-muted flex items-center gap-2">
                  <span className="flex gap-1">
                    <span className="w-1.5 h-1.5 bg-muted rounded-full animate-bounce"></span>
                    <span className="w-1.5 h-1.5 bg-muted rounded-full animate-bounce delay-100"></span>
                    <span className="w-1.5 h-1.5 bg-muted rounded-full animate-bounce delay-200"></span>
                  </span>
                  Thinking...
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {voiceError && (
        <div className="mb-2 px-4 py-2 bg-over/10 border border-over/20 rounded-lg flex items-center gap-2 text-sm text-over animate-in slide-in-from-bottom-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <p>{voiceError}</p>
        </div>
      )}

      <div className="flex-shrink-0 card p-2 flex items-center gap-2 shadow-sm relative">
        <button
          onClick={toggleListening}
          disabled={voiceError.includes("requires Chrome")}
          className={`p-3 rounded-xl transition-all flex items-center gap-2 ${isListening ? "bg-over/10 text-over animate-pulse" : "text-muted hover:bg-subtle hover:text-teal disabled:opacity-50 disabled:cursor-not-allowed"}`}
          aria-label={isListening ? "Stop listening" : "Start voice input"}>
          {isListening ? (
            <Square className="w-5 h-5 fill-current" />
          ) : (
            <Mic className="w-5 h-5" />
          )}
          {isListening && (
            <span className="text-xs font-semibold absolute -top-3 left-1/2 -translate-x-1/2 bg-white px-2 py-0.5 rounded-full border border-over/20 shadow-sm whitespace-nowrap">
              Listening…
            </span>
          )}
        </button>

        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder={
            isListening
              ? "Listening… speak now"
              : "Ask a groundwater question..."
          }
          className="flex-1 h-10 bg-transparent text-sm focus:outline-none placeholder:text-muted/70"
        />

        <button
          onClick={() => send()}
          className="btn-primary flex items-center gap-2 px-6 rounded-xl"
          disabled={!input.trim() || loading}>
          <Send className="w-4 h-4" /> Send
        </button>
      </div>
    </div>
  );
}
