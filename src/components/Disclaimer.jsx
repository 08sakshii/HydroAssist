export default function Disclaimer({ children, tone = "info" }) {
  const tones = {
    info: "bg-subtle border-border text-ink",
    warning: "bg-semcritical/10 border-semcritical/30 text-ink",
  };
  return (
    <div className={`rounded-xl border p-4 text-sm ${tones[tone]}`}>
      {children}
    </div>
  );
}