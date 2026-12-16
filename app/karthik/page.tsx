import { EquityChart, ErrorBanner, Nav, Stat } from '../ui';
import { loadDash, money, pct } from '@/lib/dashboard';
import { rulesText } from '@/lib/rules';
import { istString } from '@/lib/time';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export default async function Karthik() {
  const d = await loadDash(true);
  const total = d.equity - d.start;
  const closed = d.trades.filter((t) => t.status === 'closed');
  const wins = closed.filter((t) => Number(t.pnl) > 0).length;
  const realised = closed.reduce((a, t) => a + Number(t.pnl || 0), 0);
  const totalCost = d.costByDay.reduce((a, c) => a + c.cost, 0);

  return (
    <>
      <Nav active="/karthik" />
      <main>
        <h1>Investment head view</h1>
        <p className="muted">Full picture of the pilot. Updated live from the Alpaca paper account · {istString()} IST</p>
        <ErrorBanner error={d.error} />
        <div className="stats">
          <Stat label="Portfolio value" value={money(d.equity)} sub={`started at ${money(d.start, 0)}`} />
          <Stat label="Total return" value={pct((total / d.start) * 100)} sub={money(total)} tone={total >= 0 ? 'up' : 'down'} />
          <Stat label="Cash" value={money(d.cash)} sub={d.equity ? `${((d.cash / d.equity) * 100).toFixed(1)}% of portfolio` : ''} />
          <Stat label="Completed trades" value={String(closed.length)} sub={`${wins} winners · realised ${money(realised)}`} />
          <Stat label="Open positions" value={String(d.positions.length)} />
          <Stat label="AI running cost" value={money(totalCost, 4)} sub="all runs to date" />
        </div>

        <div className="card"><EquityChart points={d.history} start={d.start} /></div>

        <h2>Open positions</h2>
        <div className="card">
          <table>
            <thead><tr><th>Symbol</th><th className="num">Qty</th><th className="num">Avg cost</th><th className="num">Price</th><th className="num">Value</th><th className="num">% of portfolio</th><th className="num">Unrealised</th></tr></thead>
            <tbody>
              {d.positions.length === 0 && <tr><td colSpan={7} className="muted">No open positions.</td></tr>}
              {d.positions.map((p) => (
                <tr key={p.symbol}>
                  <td><b>{p.symbol}</b></td><td className="num">{p.qty}</td><td className="num">{money(Number(p.avg_entry_price))}</td>
                  <td className="num">{money(Number(p.current_price))}</td><td className="num">{money(Number(p.market_value))}</td>
                  <td className="num">{d.equity ? ((Number(p.market_value) / d.equity) * 100).toFixed(1) : '0'}%</td>
                  <td className={'num ' + (Number(p.unrealized_pl) >= 0 ? 'up' : 'down')}>{money(Number(p.unrealized_pl))} ({pct(Number(p.unrealized_plpc) * 100)})</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2>Every trade, with its reason</h2>
        <div className="card">
          <table>
            <thead><tr><th>Opened (IST)</th><th>Symbol</th><th>Status</th><th className="num">Qty</th><th className="num">Entry</th><th className="num">Exit</th><th className="num">P&amp;L</th><th>Why bought (news)</th><th>Why sold</th></tr></thead>
            <tbody>
              {d.trades.length === 0 && <tr><td colSpan={9} className="muted">No trades yet.</td></tr>}
              {d.trades.map((t) => (
                <tr key={t.id}>
                  <td>{istString(t.created_at)}</td>
                  <td><b>{t.symbol}</b></td>
                  <td><span className={'pill ' + t.status}>{t.status}</span></td>
                  <td className="num">{t.qty}</td>
                  <td className="num">{t.entry_price ? money(Number(t.entry_price)) : '—'}</td>
                  <td className="num">{t.exit_price ? money(Number(t.exit_price)) : '—'}</td>
                  <td className={'num ' + (Number(t.pnl) >= 0 ? 'up' : 'down')}>{t.pnl != null ? `${money(Number(t.pnl))} (${pct(Number(t.return_pct))})` : '—'}</td>
                  <td className="reason">{t.reason}<br /><a href={t.news_url} target="_blank" rel="noreferrer">{t.news_headline}</a> <span className="muted">· {t.news_source}</span></td>
                  <td className="reason">{t.exit_reason || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid2">
          <div>
            <h2>Running cost per day</h2>
            <div className="card">
              <table>
                <thead><tr><th>Day (IST)</th><th className="num">Runs</th><th className="num">Tokens</th><th className="num">AI cost</th></tr></thead>
                <tbody>
                  {d.costByDay.length === 0 && <tr><td colSpan={4} className="muted">No runs yet.</td></tr>}
                  {d.costByDay.map((c) => <tr key={c.day}><td>{c.day}</td><td className="num">{c.runs}</td><td className="num">{c.tokens.toLocaleString()}</td><td className="num">{money(c.cost, 4)}</td></tr>)}
                </tbody>
              </table>
              <p className="muted">Hosting (Vercel), database (Supabase), news and broker (Alpaca paper) run on free tiers, so AI calls are the only variable cost.</p>
            </div>
          </div>
          <div>
            <h2>Source trust (learned)</h2>
            <div className="card">
              <table>
                <thead><tr><th>Source · event type</th><th className="num">Weight</th><th className="num">Trades</th><th className="num">Wins</th><th className="num">Sum return</th></tr></thead>
                <tbody>
                  {d.trust.length === 0 && <tr><td colSpan={5} className="muted">Every source starts at 1.0 and moves after each closed trade.</td></tr>}
                  {d.trust.map((t) => <tr key={t.source_key}><td>{t.source_key}</td><td className="num">{Number(t.weight).toFixed(2)}</td><td className="num">{t.trades}</td><td className="num">{t.wins}</td><td className="num">{pct(Number(t.total_return_pct))}</td></tr>)}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="grid2">
          <div>
            <h2>Rules in force</h2>
            <div className="card"><pre>{d.rules ? rulesText(d.rules) : '—'}</pre></div>
          </div>
          <div>
            <h2>Emails received</h2>
            <div className="card">
              <table>
                <thead><tr><th>When</th><th>From</th><th>Subject</th><th>What the system did</th></tr></thead>
                <tbody>
                  {d.emails.length === 0 && <tr><td colSpan={4} className="muted">None yet.</td></tr>}
                  {d.emails.map((e) => <tr key={e.id}><td>{istString(e.processed_at)}</td><td>{e.from_addr}</td><td>{e.subject}</td><td>{e.action}</td></tr>)}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <h2>Recent runs</h2>
        <div className="card">
          <table>
            <thead><tr><th>Started (IST)</th><th>Phase</th><th className="num">News reviewed</th><th className="num">Bought</th><th className="num">Sold</th><th className="num">Cost</th><th>Notes</th></tr></thead>
            <tbody>
              {d.runs.slice(0, 25).map((r) => (
                <tr key={r.id}>
                  <td>{istString(r.started_at)}</td><td>{r.phase}</td>
                  <td className="num">{r.summary?.newsReviewed ?? '—'}</td>
                  <td className="num">{r.summary?.opened?.length ?? 0}</td>
                  <td className="num">{r.summary?.closed?.length ?? 0}</td>
                  <td className="num">{money(Number(r.llm_cost_usd || 0), 4)}</td>
                  <td className="reason">{r.error ? 'Error: ' + r.error : (r.summary?.log || []).join(' · ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </>
  );
}
