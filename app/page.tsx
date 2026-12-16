import Link from 'next/link';
import { Nav } from './ui';
import { FAMILIES } from '@/lib/families';

export const dynamic = 'force-dynamic';

export default function Home() {
  return (
    <>
      <Nav active="/" />
      <main>
        <h1>Anchorline Capital · News-Driven Trading Pilot</h1>
        <p className="muted">An autonomous system that reads company news and SEC 8-K filings, trades a $100,000 Alpaca paper account under the committee&apos;s rules, explains every trade, learns which sources to trust, emails a report before each US open, and follows rule changes emailed by the investment head. Paper money only.</p>
        <div className="tiles">
          <Link className="tile" href="/karthik"><h2>Investment head (Karthik)</h2><p className="muted">Every trade with its reason and news link, positions, source trust, daily running cost, emails and rules in force.</p></Link>
          <Link className="tile" href="/owner"><h2>Owner summary (Mr Anand)</h2><p className="muted">How the portfolio is doing overall, in one screen.</p></Link>
          <Link className="tile" href="/family/iyer"><h2>Family view</h2><p className="muted">A client family&apos;s share of the portfolio (representative: Iyer family).</p></Link>
        </div>
        <h2>All family views</h2>
        <p>{FAMILIES.map((f, i) => <span key={f.slug}>{i ? ' · ' : ''}<Link href={`/family/${f.slug}`}>{f.name}</Link></span>)}</p>
      </main>
    </>
  );
}
