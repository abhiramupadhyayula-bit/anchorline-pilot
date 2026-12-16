import type { SupabaseClient } from '@supabase/supabase-js';

export type Rules = {
  maxPositionPct: number;       // hard cap per stock, % of equity
  targetPositionPct: number;    // size of a new position
  minCashReservePct: number;    // cash never drops below this % of equity
  maxHoldDays: number;          // trading days, entry day counts as 1
  maxNewTradesPerDay: number;
  maxOpenPositions: number;
  takeProfitPct: number;
  stopLossPct: number;
  minScore: number;             // conviction x source trust needed to buy
  minPrice: number;
  blockedSymbols: string[];
  allowedSymbols: string[] | null;
  blockedEventTypes: string[];
  paused: boolean;
  pilotEndDate: string;
  extraInstructions: { at: string; text: string }[];
};

export const DEFAULT_RULES: Rules = {
  maxPositionPct: 10,
  targetPositionPct: 8,
  minCashReservePct: 10,
  maxHoldDays: 3,
  maxNewTradesPerDay: 8,
  maxOpenPositions: 11,
  takeProfitPct: 5,
  stopLossPct: 3,
  minScore: 60,
  minPrice: 5,
  blockedSymbols: [],
  allowedSymbols: null,
  blockedEventTypes: [],
  paused: false,
  pilotEndDate: '2026-12-18',
  extraInstructions: [],
};

export async function getRules(db: SupabaseClient): Promise<Rules> {
  const { data } = await db.from('rules').select('config').eq('id', 1).maybeSingle();
  return { ...DEFAULT_RULES, ...(data?.config || {}) };
}

export async function saveRules(db: SupabaseClient, r: Rules) {
  await db.from('rules').upsert({ id: 1, config: r, updated_at: new Date().toISOString() });
}

const clamp = (v: unknown, lo: number, hi: number, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};
const syms = (v: unknown) => (Array.isArray(v) ? v.map((s) => String(s).toUpperCase().trim()).filter(Boolean) : []);

/** Apply a validated patch (from Karthik's email). Unknown keys are ignored. */
export function applyPatch(r: Rules, p: any, instruction?: string | null): { rules: Rules; changed: string[] } {
  const n: Rules = { ...r, blockedSymbols: [...r.blockedSymbols], extraInstructions: [...r.extraInstructions] };
  const changed: string[] = [];
  const num = (k: keyof Rules, lo: number, hi: number) => {
    if (p?.[k] === undefined || p?.[k] === null) return;
    (n as any)[k] = clamp(p[k], lo, hi, (r as any)[k]);
    changed.push(`${k}: ${(r as any)[k]} → ${(n as any)[k]}`);
  };
  num('maxPositionPct', 0.5, 100);
  num('targetPositionPct', 0.5, 100);
  num('minCashReservePct', 0, 95);
  num('maxHoldDays', 1, 20);
  num('maxNewTradesPerDay', 0, 100);
  num('maxOpenPositions', 0, 100);
  num('takeProfitPct', 0.2, 100);
  num('stopLossPct', 0.2, 100);
  num('minScore', 0, 100);
  num('minPrice', 0, 10000);
  if (n.targetPositionPct > n.maxPositionPct - 0.5) n.targetPositionPct = Math.max(0.5, n.maxPositionPct - 0.5);
  if (p?.addBlockedSymbols?.length) { n.blockedSymbols = Array.from(new Set([...n.blockedSymbols, ...syms(p.addBlockedSymbols)])); changed.push('blocked: ' + syms(p.addBlockedSymbols).join(', ')); }
  if (p?.removeBlockedSymbols?.length) { const rm = syms(p.removeBlockedSymbols); n.blockedSymbols = n.blockedSymbols.filter((s) => !rm.includes(s)); changed.push('unblocked: ' + rm.join(', ')); }
  if (p?.allowedSymbols !== undefined) { n.allowedSymbols = p.allowedSymbols === null ? null : syms(p.allowedSymbols); changed.push('allowedSymbols: ' + JSON.stringify(n.allowedSymbols)); }
  if (Array.isArray(p?.blockedEventTypes)) { n.blockedEventTypes = p.blockedEventTypes.map(String); changed.push('blockedEventTypes: ' + n.blockedEventTypes.join(', ')); }
  if (typeof p?.paused === 'boolean') { n.paused = p.paused; changed.push('paused: ' + p.paused); }
  if (typeof p?.pilotEndDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.pilotEndDate)) { n.pilotEndDate = p.pilotEndDate; changed.push('pilotEndDate: ' + p.pilotEndDate); }
  if (instruction && instruction.trim()) { n.extraInstructions.push({ at: new Date().toISOString(), text: instruction.trim().slice(0, 600) }); changed.push('instruction: ' + instruction.trim().slice(0, 200)); }
  return { rules: n, changed };
}

export function rulesText(r: Rules): string {
  return [
    `Max ${r.maxPositionPct}% of equity per stock (new positions ~${r.targetPositionPct}%)`,
    `Keep at least ${r.minCashReservePct}% cash; no margin`,
    `Sell within ${r.maxHoldDays} trading days`,
    `Stop-loss ${r.stopLossPct}%, take-profit ${r.takeProfitPct}%`,
    `Up to ${r.maxNewTradesPerDay} new trades/day, ${r.maxOpenPositions} open positions`,
    `Min score ${r.minScore}, min price $${r.minPrice}`,
    r.blockedSymbols.length ? `Blocked: ${r.blockedSymbols.join(', ')}` : '',
    r.allowedSymbols ? `Only: ${r.allowedSymbols.join(', ')}` : '',
    r.blockedEventTypes.length ? `Blocked event types: ${r.blockedEventTypes.join(', ')}` : '',
    r.paused ? 'TRADING PAUSED' : '',
    ...r.extraInstructions.map((i) => `Instruction (${i.at.slice(0, 10)}): ${i.text}`),
  ].filter(Boolean).join('\n');
}
