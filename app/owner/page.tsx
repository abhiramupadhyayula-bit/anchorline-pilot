import { EquityChart, ErrorBanner, Nav, Stat } from '../ui';
import { loadDash, money, pct } from '@/lib/dashboard';
import { istString } from '@/lib/time';

export const dynamic = 'force-dynamic';

export default async function Owner() {
  const d = await loadDash(false);
  const total = d.equity - d.start;
  const today = d.lastEquity ? d.equity - d.lastEquity : 0;
  const closed = d.trades.filter((t) => t.status === 'closed');
  const wins = closed.filter((t) => Number(t.pnl) > 0).length;
  const best = [...closed].sort((a, b) => Number(b.return_pct) - Number(a.return_pct))[0];
  const worst = [...closed].sort((a, b) => Number(a.return_pct) - Number(b.return_pct))[0];
  const invested = d.positions.reduce((a, p) => a + Number(p.market_value), 0);

  return (
    <>
      <Nav active="/owner" />
      <main>
        <h1>Owner summary</h1>
        <p className="muted">How the pilot portfolio is doing · {istString()} IST</p>
        <ErrorBanner error={d.error} />
        <div className="stats">
          <Stat label="Portfolio value" value={money(d.equity, 0)} sub={`from ${money(d.start, 0)}`} />
          <Stat label="Gain / loss since start" value={money(total, 0)} sub={pct((total / d.start) * 100)} tone={total >= 0 ? 'up' : 'down'} />
          <Stat label="Today" value={money(today, 0)} tone={today >= 0 ? 'up' : 'down'} />
          <Stat label="Trades completed" value={String(closed.length)} sub={closed.length ? `${Math.round((wins / closed.length) * 100)}% made money` : ''} />
          <Stat label="Money invested now" value={money(invested, 0)} sub={`${d.positions.length} stocks · rest in cash`} />
        </div>
        <div className="card"><EquityChart points={d.history} start={d.start} /></div>
        <div className="grid2">
          <div className="card"><b>Best trade:</b> {best ? `${best.symbol} ${pct(Number(best.return_pct))} — ${best.news_headline}` : '—'}</div>
          <div className="card"><b>Worst trade:</b> {worst ? `${worst.symbol} ${pct(Number(worst.return_pct))} — ${worst.news_headline}` : '—'}</div>
        </div>
        <p className="muted">Safety rules: no stock above 10% of the portfolio, at least 10% always in cash, every position sold within 3 trading days, automatic stop-loss on every buy.</p>
      </main>
    </>
  );
}
