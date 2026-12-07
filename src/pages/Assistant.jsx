import { useState, useRef, useEffect } from "react";
import { Send, Mic, Volume2 } from "lucide-react";
import PageHeader from "../components/PageHeader";
import SourceReference from "../components/SourceReference";

const suggested = [
  "What is the groundwater status of Pune district?",
  "Which talukas are over-exploited?",
  "Explain stage of groundwater extraction.",
  "Compare groundwater status of two districts.",
  "How much groundwater is available in a selected taluka?",
];

function mockReply(question) {
  const q = question.toLowerCase();
  if (q.includes("pune")) {
    return {
      answer:
        "Pune district is assessed as **Semi-Critical** overall, with a stage of groundwater extraction of approximately 72.1%.",
      points: [
        "Assessed category: Semi-Critical",
        "Stage of extraction: 72.1%",
        "Assessment units: 14",
      ],
      explanation:
        "A Semi-Critical classification means extraction is between 70% and 90% of extractable resource. Water availability is under moderate pressure.",
    };
  }
  if (q.includes("over-exploited") || q.includes("over exploited")) {
    return {
      answer:
        "Several talukas in Solapur, Chhatrapati Sambhajinagar and Nashik are currently Over-Exploited in the mock dataset.",
      points: [
        "Solapur: Madha, Karmala",
        "Chhatrapati Sambhajinagar: Gangapur",
        "Nashik: Niphad (Critical)",
      ],
      explanation:
        "Over-Exploited units have extraction exceeding 100% of extractable resource. These are priority areas for recharge interventions.",
    };
  }
  if (q.includes("stage")) {
    return {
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
  return {
    answer:
      "This is a mock response from the HydroAssist prototype. A real answer would be grounded in CGWB assessment records for the selected unit.",
    points: ["Prototype mode — LLM not connected"],
    explanation:
      "The production system will retrieve verified assessment data and only use the LLM to phrase the answer in simple language.",
  };
}

export default function Assistant() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

  const send = (text) => {
    const q = text ?? input;
    if (!q.trim()) return;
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

  // This layout uses flex-1 to fill all remaining vertical space on the screen
  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] w-full">
      <div className="flex-shrink-0">
        <PageHeader
          title="Groundwater Assistant"
          subtitle="Ask questions about Maharashtra's groundwater resources."
        />
      </div>

      {/* Chat Messages Area - Fills remaining space and scrolls */}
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
            <p className="text-xs text-muted mt-8">
              Prototype mode — responses are clearly identified mocks.
            </p>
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
                  <div className="bg-subtle border border-border/50 rounded-2xl rounded-tl-sm px-5 py-4 max-w-[90%] text-sm shadow-sm">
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
                          Data source
                        </summary>
                        <div className="mt-2 text-xs text-muted">
                          CGWB / INGRES — 2024-25 (mock record)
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

      {/* Input Area - Fixed at bottom of the flex container */}
      <div className="flex-shrink-0 card p-2 flex items-center gap-2 shadow-sm">
        <button
          onClick={() =>
            alert("Voice input is not yet implemented in this prototype.")
          }
          className="p-3 rounded-xl text-muted hover:bg-subtle hover:text-teal transition-colors"
          aria-label="Voice input">
          <Mic className="w-5 h-5" />
        </button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Ask a groundwater question..."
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
