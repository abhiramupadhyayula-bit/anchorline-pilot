import Link from 'next/link';
import { notFound } from 'next/navigation';
import { EquityChart, ErrorBanner, Nav, Stat } from '../../ui';
import { loadDash, money, pct } from '@/lib/dashboard';
import { FAMILIES } from '@/lib/families';
import { istString } from '@/lib/time';

export const dynamic = 'force-dynamic';

export default async function Family({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const f = FAMILIES.find((x) => x.slug === slug);
  if (!f) notFound();
  const d = await loadDash(false);
  const k = f.share / 100;
  const value = d.equity * k;
  const startV = d.start * k;
  const gain = value - startV;
  const closed = d.trades.filter((t) => t.status === 'closed');

  return (
    <>
      <Nav active="/family/iyer" />
      <main>
        <h1>{f.name}</h1>
        <p className="muted">Your family holds {f.share}% of the pilot portfolio. Figures below are your share · {istString()} IST</p>
        <ErrorBanner error={d.error} />
        <div className="stats">
          <Stat label="Your share today" value={money(value)} sub={`started at ${money(startV, 0)}`} />
          <Stat label="Gain / loss" value={money(gain)} sub={pct((gain / startV) * 100)} tone={gain >= 0 ? 'up' : 'down'} />
          <Stat label="Your share in cash" value={money(d.cash * k)} />
          <Stat label="Trades completed" value={String(closed.length)} />
        </div>
        <div className="card"><EquityChart points={d.history} start={d.start} scale={k} /></div>

        <h2>What your money is in now</h2>
        <div className="card">
          <table>
            <thead><tr><th>Stock</th><th className="num">Your share of value</th><th className="num">Change since bought</th></tr></thead>
            <tbody>
              {d.positions.length === 0 && <tr><td colSpan={3} className="muted">All in cash right now.</td></tr>}
              {d.positions.map((p) => <tr key={p.symbol}><td>{p.symbol}</td><td className="num">{money(Number(p.market_value) * k)}</td><td className={'num ' + (Number(p.unrealized_plpc) >= 0 ? 'up' : 'down')}>{pct(Number(p.unrealized_plpc) * 100)}</td></tr>)}
            </tbody>
          </table>
        </div>

        <h2>Recent completed trades</h2>
        <div className="card">
          <table>
            <thead><tr><th>Stock</th><th>Why it was bought</th><th className="num">Result</th><th className="num">Your share</th></tr></thead>
            <tbody>
              {closed.length === 0 && <tr><td colSpan={4} className="muted">No completed trades yet.</td></tr>}
              {closed.slice(0, 20).map((t) => <tr key={t.id}><td>{t.symbol}</td><td className="reason"><a href={t.news_url} target="_blank" rel="noreferrer">{t.news_headline}</a></td><td className={'num ' + (Number(t.pnl) >= 0 ? 'up' : 'down')}>{pct(Number(t.return_pct))}</td><td className="num">{money(Number(t.pnl) * k)}</td></tr>)}
            </tbody>
          </table>
        </div>
        <p className="muted">Other families: {FAMILIES.filter((x) => x.slug !== f.slug).map((x, i) => <span key={x.slug}>{i ? ' · ' : ''}<Link href={`/family/${x.slug}`}>{x.name}</Link></span>)}</p>
        <p className="muted">This is a paper-trading pilot with pretend money; nothing here is investment advice.</p>
      </main>
    </>
  );
}
