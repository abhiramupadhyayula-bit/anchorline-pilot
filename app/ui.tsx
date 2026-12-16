import Link from 'next/link';
import React from 'react';

export function Nav({ active }: { active: string }) {
  const items = [
    ['/', 'Home'],
    ['/karthik', 'Investment head'],
    ['/owner', 'Owner summary'],
    ['/family/iyer', 'Family view'],
  ];
  return (
    <nav className="nav">
      <span className="brand">Anchorline · News-Driven Pilot</span>
      {items.map(([h, l]) => (
        <Link key={h} href={h} className={active === h ? 'on' : ''}>{l}</Link>
      ))}
    </nav>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'up' | 'down' }) {
  return (
    <div className="stat">
      <div className="label">{label}</div>
      <div className={'value ' + (tone || '')}>{value}</div>
      {sub ? <div className="sub">{sub}</div> : null}
    </div>
  );
}

export function EquityChart({ points, start, scale = 1, height = 220 }: { points: { t: number; v: number }[]; start: number; scale?: number; height?: number }) {
  const pts = points.map((p) => ({ t: p.t, v: p.v * scale }));
  const base = start * scale;
  if (pts.length < 2) return <div className="muted">Chart appears after the first trading hours of data.</div>;
  const W = 900, H = height, pad = 44;
  const ts = pts.map((p) => p.t), vs = pts.map((p) => p.v).concat([base]);
  const t0 = Math.min(...ts), t1 = Math.max(...ts);
  const lo = Math.min(...vs), hi = Math.max(...vs);
  const span = hi - lo || 1;
  const x = (t: number) => pad + ((t - t0) / (t1 - t0 || 1)) * (W - pad - 10);
  const y = (v: number) => 10 + (1 - (v - lo) / span) * (H - 40);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1].v;
  const color = last >= base ? '#0a7a2f' : '#b00020';
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Portfolio value over time">
      <line x1={pad} x2={W - 10} y1={y(base)} y2={y(base)} stroke="#999" strokeDasharray="4 4" />
      <text x={pad - 4} y={y(base) + 4} fontSize="11" textAnchor="end" fill="#777">start</text>
      <text x={pad - 4} y={14} fontSize="11" textAnchor="end" fill="#777">{Math.round(hi).toLocaleString()}</text>
      <text x={pad - 4} y={H - 28} fontSize="11" textAnchor="end" fill="#777">{Math.round(lo).toLocaleString()}</text>
      <path d={d} fill="none" stroke={color} strokeWidth="2" />
      <text x={pad} y={H - 8} fontSize="11" fill="#777">{new Date(t0).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' })}</text>
      <text x={W - 10} y={H - 8} fontSize="11" fill="#777" textAnchor="end">now</text>
    </svg>
  );
}

export function ErrorBanner({ error }: { error?: string }) {
  return error ? <div className="warn">{error}</div> : null;
}
