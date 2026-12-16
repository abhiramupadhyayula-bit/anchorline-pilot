import * as A from './alpaca';
import { getDb } from './db';
import { env } from './env';
import { getRules, Rules } from './rules';

export type Dash = {
  ok: boolean;
  error?: string;
  equity: number;
  cash: number;
  start: number;
  lastEquity: number;
  positions: any[];
  trades: any[];
  history: { t: number; v: number }[];
  costByDay: { day: string; cost: number; runs: number; tokens: number }[];
  trust: any[];
  emails: any[];
  runs: any[];
  rules: Rules | null;
};

export async function loadDash(full = false): Promise<Dash> {
  const d: Dash = { ok: true, equity: 0, cash: 0, start: env.STARTING_CAPITAL, lastEquity: 0, positions: [], trades: [], history: [], costByDay: [], trust: [], emails: [], runs: [], rules: null };
  try {
    const [acct, pos, hist] = await Promise.all([
      A.getAccount(),
      A.getPositions(),
      A.portfolioHistory({ period: '1M', timeframe: '1H', extended_hours: 'false' }).catch(() => null),
    ]);
    d.equity = Number(acct.equity);
    d.cash = Number(acct.cash);
    d.lastEquity = Number(acct.last_equity);
    d.positions = pos;
    if (hist?.timestamp) {
      d.history = hist.timestamp
        .map((t: number, i: number) => ({ t: t * 1000, v: Number(hist.equity[i]) }))
        .filter((p: any) => p.v > 0);
    }
    d.history.push({ t: Date.now(), v: d.equity });
  } catch (e: any) {
    d.ok = false;
    d.error = 'Broker data unavailable: ' + String(e?.message || e).slice(0, 200);
  }
  try {
    const db = getDb();
    const { data: trades } = await db.from('trades').select('*').neq('status', 'cancelled').order('created_at', { ascending: false }).limit(300);
    d.trades = trades || [];
    if (full) {
      const [{ data: runs }, { data: trust }, { data: emails }, rules] = await Promise.all([
        db.from('runs').select('*').order('started_at', { ascending: false }).limit(500),
        db.from('source_trust').select('*').order('weight', { ascending: false }),
        db.from('emails').select('*').order('processed_at', { ascending: false }).limit(50),
        getRules(db),
      ]);
      d.runs = runs || [];
      d.trust = trust || [];
      d.emails = emails || [];
      d.rules = rules;
      const m = new Map<string, { cost: number; runs: number; tokens: number }>();
      for (const r of d.runs) {
        const day = new Date(r.started_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
        const x = m.get(day) || { cost: 0, runs: 0, tokens: 0 };
        x.cost += Number(r.llm_cost_usd || 0);
        x.runs += 1;
        x.tokens += Number(r.llm_input_tokens || 0) + Number(r.llm_output_tokens || 0);
        m.set(day, x);
      }
      d.costByDay = Array.from(m.entries()).map(([day, v]) => ({ day, ...v })).sort((a, b) => (a.day < b.day ? 1 : -1));
    }
  } catch (e: any) {
    d.ok = false;
    d.error = (d.error ? d.error + ' | ' : '') + 'Database unavailable: ' + String(e?.message || e).slice(0, 200);
  }
  return d;
}

export const money = (n: number, dp = 2) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
export const pct = (n: number) => `${n >= 0 ? '+' : ''}${Number(n || 0).toFixed(2)}%`;
