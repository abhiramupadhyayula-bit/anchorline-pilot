import { env, assertPaper } from './env';

async function call<T = any>(path: string, init: RequestInit = {}, base = env.ALPACA_BASE): Promise<T> {
  assertPaper();
  const res = await fetch(base + path, {
    ...init,
    headers: {
      'APCA-API-KEY-ID': env.ALPACA_KEY,
      'APCA-API-SECRET-KEY': env.ALPACA_SECRET,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
    cache: 'no-store',
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Alpaca ${init.method || 'GET'} ${path} -> ${res.status}: ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text) : {}) as T;
}

const qs = (p: Record<string, string | number | boolean | undefined>) =>
  '?' + Object.entries(p).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');

export const getAccount = () => call('/v2/account');
export const getClock = () => call('/v2/clock');
export const getCalendar = (start: string, end: string) => call<{ date: string }[]>(`/v2/calendar${qs({ start, end })}`);
export const getPositions = () => call<any[]>('/v2/positions');
export const getOrder = (id: string, nested = true) => call(`/v2/orders/${id}${qs({ nested })}`);
export const listOrders = (p: Record<string, string | number | boolean | undefined>) => call<any[]>(`/v2/orders${qs(p)}`);
export const submitOrder = (body: any) => call('/v2/orders', { method: 'POST', body: JSON.stringify(body) });
export const cancelOrder = (id: string) => call(`/v2/orders/${id}`, { method: 'DELETE' });
export const closePosition = (symbol: string, qty?: number) =>
  call(`/v2/positions/${encodeURIComponent(symbol)}${qty ? qs({ qty }) : ''}`, { method: 'DELETE' });
export const getAsset = (symbol: string) => call(`/v2/assets/${encodeURIComponent(symbol)}`);
export const portfolioHistory = (p: Record<string, string>) => call(`/v2/account/portfolio/history${qs(p)}`);

export async function latestPrice(symbol: string): Promise<number | null> {
  try {
    const r = await call(`/v2/stocks/${encodeURIComponent(symbol)}/trades/latest?feed=iex`, {}, env.ALPACA_DATA);
    const p = Number(r?.trade?.p);
    if (p > 0) return p;
  } catch {}
  try {
    const r = await call(`/v2/stocks/${encodeURIComponent(symbol)}/bars/latest?feed=iex`, {}, env.ALPACA_DATA);
    const p = Number(r?.bar?.c);
    if (p > 0) return p;
  } catch {}
  return null;
}

export async function alpacaNews(startISO: string, maxPages = 3): Promise<any[]> {
  const out: any[] = [];
  let token: string | undefined;
  for (let i = 0; i < maxPages; i++) {
    const r = await call(`/v1beta1/news${qs({ start: startISO, limit: 50, sort: 'desc', include_content: false, page_token: token })}`, {}, env.ALPACA_DATA);
    out.push(...(r.news || []));
    token = r.next_page_token;
    if (!token) break;
  }
  return out;
}
