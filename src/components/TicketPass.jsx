// A small ticket with a decorative, code-derived pattern (not a real QR code).
function pattern(code) {
  let h = 2166136261;
  for (const c of code) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const cells = [];
  for (let i = 0; i < 49; i++) {
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    if ((h >>> 7) & 1) cells.push([i % 7, Math.floor(i / 7)]);
  }
  return cells;
}

export function TicketPass({ code, title }) {
  return (
    <div className="pass">
      <svg viewBox="0 0 7 7" width="64" height="64" aria-hidden="true">
        <rect width="7" height="7" fill="#fbf9f4" />
        {pattern(code).map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#141a22" />)}
      </svg>
      <div>
        <code className="pass-code">{code}</code>
        <p className="pass-title">{title}</p>
      </div>
    </div>
  );
}
