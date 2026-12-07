export default function SourceReference({ text }) {
  return (
    <p className="text-xs text-muted border-t border-border pt-3 mt-3">
      <span className="font-medium text-ink">Data source:</span> {text}
    </p>
  );
}