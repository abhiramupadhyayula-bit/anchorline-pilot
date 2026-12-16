import { alpacaNews } from './alpaca';
import { env } from './env';

export type NewsItem = {
  id: string;
  source: string;
  symbols: string[];
  headline: string;
  summary: string;
  url: string;
  published_at: string;
};

const TICKER = /^[A-Z]{1,5}$/;

/** Source 1: Alpaca market news (Benzinga wire: earnings, FDA, M&A, contracts, ratings). */
async function fromAlpaca(sinceISO: string): Promise<NewsItem[]> {
  const raw = await alpacaNews(sinceISO);
  return raw
    .map((n) => ({
      id: 'alp-' + n.id,
      source: String(n.source || 'alpaca').toLowerCase(),
      symbols: (n.symbols || []).filter((s: string) => TICKER.test(s)),
      headline: String(n.headline || ''),
      summary: String(n.summary || '').replace(/<[^>]+>/g, '').slice(0, 500),
      url: String(n.url || ''),
      published_at: n.created_at || n.updated_at,
    }))
    // company-specific news only: roundups tagging many tickers are noise
    .filter((n) => n.symbols.length >= 1 && n.symbols.length <= 3 && n.url);
}

let tickerMap: Map<string, string> | null = null;
async function cikToTicker(): Promise<Map<string, string>> {
  if (tickerMap) return tickerMap;
  const r = await fetch('https://www.sec.gov/files/company_tickers.json', { headers: { 'User-Agent': env.SEC_UA }, cache: 'no-store' });
  const j = await r.json();
  tickerMap = new Map();
  for (const k of Object.keys(j)) {
    const cik = String(j[k].cik_str).padStart(10, '0');
    if (!tickerMap.has(cik)) tickerMap.set(cik, j[k].ticker);
  }
  return tickerMap;
}

const decode = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/** Source 2: SEC EDGAR live 8-K feed (material events filed with the regulator). */
async function fromSec(sinceISO: string): Promise<NewsItem[]> {
  const url = 'https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&type=8-K&company=&dateb=&owner=include&start=0&count=100&output=atom';
  const r = await fetch(url, { headers: { 'User-Agent': env.SEC_UA }, cache: 'no-store' });
  if (!r.ok) return [];
  const xml = await r.text();
  const map = await cikToTicker();
  const since = new Date(sinceISO).getTime();
  const items: NewsItem[] = [];
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1];
    const title = decode(e.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '');
    const link = e.match(/<link[^>]*href="([^"]+)"/)?.[1] || '';
    const updated = e.match(/<updated>([^<]+)<\/updated>/)?.[1] || '';
    const summary = decode(e.match(/<summary[^>]*>([\s\S]*?)<\/summary>/)?.[1] || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const id = e.match(/<id>([^<]+)<\/id>/)?.[1] || link;
    const cik = title.match(/\((\d{10})\)/)?.[1];
    if (!cik || !title.startsWith('8-K')) continue;
    const ticker = map.get(cik);
    if (!ticker || !TICKER.test(ticker)) continue;
    if (updated && new Date(updated).getTime() < since) continue;
    items.push({
      id: 'sec-' + id.split(':').pop(),
      source: 'sec-edgar-8k',
      symbols: [ticker],
      headline: title,
      summary: summary.slice(0, 500),
      url: link,
      published_at: updated || new Date().toISOString(),
    });
  }
  return items;
}

export async function fetchNews(sinceISO: string, log: string[]): Promise<NewsItem[]> {
  const [a, s] = await Promise.allSettled([fromAlpaca(sinceISO), fromSec(sinceISO)]);
  const out: NewsItem[] = [];
  if (a.status === 'fulfilled') out.push(...a.value); else log.push('Alpaca news failed: ' + a.reason);
  if (s.status === 'fulfilled') out.push(...s.value); else log.push('SEC feed failed: ' + s.reason);
  return out;
}
