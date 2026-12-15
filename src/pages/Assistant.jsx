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
  getDistricts,
  getAreaOfFocus,
  getUnitCategoryCounts,
} from "../services/api";

const suggested = [
  "Which talukas are over-exploited?",
  "What is the groundwater status of Pune?",
  "How many safe units are there?",
  "Explain stage of groundwater extraction.",
];

const isVoiceSupported =
  typeof window !== "undefined" &&
  (window.SpeechRecognition || window.webkitSpeechRecognition);

export default function Assistant() {
  const { i18n } = useTranslation();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [apiError, setApiError] = useState(null);
  const [checking, setChecking] = useState(true);
  const scrollRef = useRef(null);
  const recognitionRef = useRef(null);

  // On mount, ping the API so we can show the error card immediately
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

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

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

  const handleQuery = async (q) => {
    const lower = q.toLowerCase();
    try {
      if (lower.includes("over-exploited") || lower.includes("focus")) {
        const units = await getAreaOfFocus("2025");
        return {
          answer: `There are **${units.length} Over-Exploited talukas** in Maharashtra for 2025.`,
          points: units.map((u) => `${u.unitName} (${u.districtName})`),
          explanation:
            "These have extraction exceeding 100% of extractable resource.",
        };
      }
      if (lower.includes("how many")) {
        const c = await getUnitCategoryCounts("2025");
        return {
          answer: `In 2025, Maharashtra has **${c.total} total units**.`,
          points: [
            `Safe: ${c.Safe}`,
            `Semi-Critical: ${c["Semi-Critical"]}`,
            `Critical: ${c.Critical}`,
            `Over-Exploited: ${c["Over-Exploited"]}`,
            `Saline: ${c.Saline}`,
          ],
          explanation: "Verified against CGWB 2025 block-wise categorization.",
        };
      }
      if (lower.includes("stage")) {
        return {
          answer:
            "Stage of extraction = (Extraction ÷ Extractable Resource) × 100.",
          points: [
            "Safe: ≤70%",
            "Semi-Critical: 70–90%",
            "Critical: 90–100%",
            "Over-Exploited: >100%",
          ],
          explanation: "Higher values indicate greater groundwater stress.",
        };
      }
      const districts = await getDistricts("2025");
      const match = districts.find((d) => lower.includes(d.name.toLowerCase()));
      if (match) {
        return {
          answer: `**${match.name}** is **${match.category}** with stage **${match.stage}%**.`,
          points: [
            `Extractable: ${match.extractable_bcm} BCM`,
            `Extraction: ${match.extraction_bcm} BCM`,
            `Recharge: ${match.recharge_bcm} BCM`,
          ],
          explanation: "From the 2025 CGWB assessment.",
        };
      }
      return {
        answer:
          "I can answer about districts, over-exploited talukas, unit counts, or explain groundwater terms.",
        points: ["Try: 'Which talukas are over-exploited?'"],
        explanation: "Prototype mode.",
      };
    } catch (e) {
      setApiError(e.message || "Failed to reach the API");
      return {
        answer: "Error reaching the API. Is the backend running?",
        points: [e.message],
        explanation: "",
      };
    }
  };

  const send = async (text) => {
    const q = text ?? input;
    if (!q.trim()) return;
    if (isListening) recognitionRef.current?.stop();
    setMessages((m) => [...m, { role: "user", text: q }]);
    setInput("");
    setLoading(true);
    const reply = await handleQuery(q);
    setMessages((m) => [...m, { role: "assistant", ...reply }]);
    setLoading(false);
  };

  // Show error card immediately if the API is down
  if (apiError) return <ApiError error={apiError} />;
  if (checking)
    return <div className="p-8 text-center text-muted">Loading…</div>;

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] w-full">
      <PageHeader
        title="Groundwater Assistant"
        subtitle="Ask about Maharashtra groundwater."
      />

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
            {messages.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="flex justify-end">
                  <div className="bg-teal text-white rounded-2xl rounded-tr-sm px-4 py-3 max-w-[80%] text-sm">
                    {m.text}
                  </div>
                </div>
              ) : (
                <div key={i} className="flex justify-start">
                  <div className="bg-subtle border border-border/50 rounded-2xl rounded-tl-sm px-5 py-4 max-w-[90%] text-sm">
                    <p className="text-ink leading-relaxed">{m.answer}</p>
                    <ul className="mt-3 space-y-1.5 list-disc list-inside">
                      {m.points.map((p, j) => (
                        <li key={j}>{p}</li>
                      ))}
                    </ul>
                    <p className="mt-3 text-xs text-muted">{m.explanation}</p>
                    <div className="mt-4 pt-3 border-t border-border/60 flex justify-between">
                      <details>
                        <summary className="text-xs text-teal cursor-pointer">
                          Source
                        </summary>
                        <div className="mt-2 text-xs text-muted space-y-1">
                          <p>GWRA-2025</p>
                          <a
                            href="https://ingres.iith.ac.in/home"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-teal flex items-center gap-1">
                            Verify on INGRES{" "}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </details>
                      <button
                        onClick={() => {
                          const u = new SpeechSynthesisUtterance(m.answer);
                          window.speechSynthesis.speak(u);
                        }}
                        className="text-xs text-muted hover:text-teal flex items-center gap-1">
                        <Volume2 className="w-3.5 h-3.5" /> Read
                      </button>
                    </div>
                  </div>
                </div>
              ),
            )}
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
          placeholder="Ask a question..."
          className="flex-1 h-10 bg-transparent text-sm focus:outline-none"
        />
        <button
          onClick={() => send()}
          disabled={!input.trim() || loading}
          className="btn-primary px-6 flex items-center gap-2">
          <Send className="w-4 h-4" /> Send
        </button>
      </div>
    </div>
  );
}
