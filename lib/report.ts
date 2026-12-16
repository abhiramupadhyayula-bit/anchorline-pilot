import type { SupabaseClient } from '@supabase/supabase-js';
import * as A from './alpaca';
import { env } from './env';
import { sendMail } from './email';
import type { RunSummary } from './engine';
import { Rules, rulesText } from './rules';
import { etDate, istString } from './time';

const esc = (s: string) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));
const money = (n: number) => '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

export async function sendDailyReport(db: SupabaseClient, s: RunSummary, rules: Rules, isTradingDay: boolean, force = false) {
  const day = etDate();
  if (!force) {
    const { data } = await db.from('reports').select('id').eq('report_day', day).maybeSingle();
    if (data) return;
  }
  const { data: last } = await db.from('reports').select('sent_at').order('sent_at', { ascending: false }).limit(1).maybeSingle();
  const since = last?.sent_at || new Date(Date.now() - 36 * 3600_000).toISOString();

  const acct = await A.getAccount();
  const equity = Number(acct.equity);
  const total = equity - env.STARTING_CAPITAL;
  const positions = await A.getPositions();

  const { data: opened } = await db.from('trades').select('*').gte('created_at', since).neq('status', 'cancelled').order('created_at');
  const { data: closed } = await db.from('trades').select('*').eq('status', 'closed').gte('exit_at', since).order('exit_at');
  const { data: closing } = await db.from('trades').select('*').eq('status', 'closing');
  const { data: emails } = await db.from('emails').select('*').gte('processed_at', since).order('processed_at');
  const { count: completed } = await db.from('trades').select('id', { count: 'exact', head: true }).eq('status', 'closed');
  const { data: runs } = await db.from('runs').select('llm_cost_usd').gte('started_at', since);
  const cost = (runs || []).reduce((a: number, r: any) => a + Number(r.llm_cost_usd || 0), 0);
  const { data: openRows } = await db.from('trades').select('symbol, entry_trade_day, news_url').in('status', ['open', 'pending']);

  const H: string[] = [];
  const T: string[] = [];
  const h2 = (t: string) => { H.push(`<h3 style="margin:18px 0 6px">${esc(t)}</h3>`); T.push(`\n== ${t} ==`); };
  const li = (html: string, text: string) => { H.push(`<li style="margin-bottom:6px">${html}</li>`); T.push('- ' + text); };

  H.push(`<div style="font-family:Arial,sans-serif;font-size:14px;color:#222;max-width:720px">`);
  H.push(`<p>Good evening Karthik,<br>Here is the pilot report for ${esc(istString())} IST (US trading date ${day}${isTradingDay ? '' : ', market closed'}).</p>`);
  H.push(`<p><b>Portfolio:</b> ${money(equity)} (${total >= 0 ? '+' : ''}${money(total)}, ${((total / env.STARTING_CAPITAL) * 100).toFixed(2)}% since start) · Cash ${money(Number(acct.cash))} · Completed trades: ${completed ?? 0}</p>`);
  T.push(`Portfolio ${money(equity)} (${((total / env.STARTING_CAPITAL) * 100).toFixed(2)}%), cash ${money(Number(acct.cash))}, completed trades ${completed ?? 0}`);

  h2('Bought since last report');
  H.push('<ul>');
  if (!opened?.length) li('<i>Nothing bought.</i>', 'Nothing bought.');
  for (const t of opened || []) li(
    `<b>${esc(t.symbol)}</b> ×${t.qty} (${esc(t.status)}${t.entry_price ? ' @ ' + money(Number(t.entry_price)) : ''}) — ${esc(t.reason)}<br><a href="${esc(t.news_url)}">${esc(t.news_headline)}</a>`,
    `${t.symbol} x${t.qty}: ${t.reason} | ${t.news_url}`);
  H.push('</ul>');

  h2('Sold since last report');
  H.push('<ul>');
  if (!closed?.length && !closing?.length) li('<i>Nothing sold.</i>', 'Nothing sold.');
  for (const t of closed || []) li(
    `<b>${esc(t.symbol)}</b>: bought ${money(Number(t.entry_price))}, sold ${money(Number(t.exit_price))} → <b style="color:${Number(t.pnl) >= 0 ? '#0a7a2f' : '#b00020'}">${Number(t.return_pct) >= 0 ? '+' : ''}${Number(t.return_pct).toFixed(2)}% (${money(Number(t.pnl))})</b>. Why sold: ${esc(t.exit_reason)}. Original news: <a href="${esc(t.news_url)}">${esc(t.news_source)}</a>`,
    `${t.symbol}: ${Number(t.return_pct).toFixed(2)}% (${money(Number(t.pnl))}) — ${t.exit_reason}`);
  for (const t of closing || []) li(`<b>${esc(t.symbol)}</b>: sell order placed (${esc(t.exit_reason)})`, `${t.symbol}: selling (${t.exit_reason})`);
  H.push('</ul>');

  h2('Open positions');
  H.push('<ul>');
  if (!positions.length) li('<i>None.</i>', 'None.');
  for (const p of positions) {
    const row = (openRows || []).find((r: any) => r.symbol === p.symbol);
    li(`<b>${esc(p.symbol)}</b> ${p.qty} sh, ${money(Number(p.market_value))} (${((Number(p.market_value) / equity) * 100).toFixed(1)}% of portfolio), unrealised ${(Number(p.unrealized_plpc) * 100).toFixed(2)}%${row ? `, bought ${row.entry_trade_day || 'pending'}` : ''}`,
      `${p.symbol} ${p.qty} sh ${(Number(p.unrealized_plpc) * 100).toFixed(2)}%`);
  }
  H.push('</ul>');

  if (!opened?.length) {
    h2('Why no new trades');
    const reasons = [...s.log, ...s.skipped.slice(0, 6).map((k) => `${k.symbol}: ${k.why}`)];
    H.push('<ul>');
    if (!reasons.length) li('No qualifying company-specific catalyst in the news reviewed.', 'No qualifying catalyst.');
    for (const r of reasons) li(esc(r), r);
    H.push('</ul>');
  }

  if (emails?.length) {
    h2('Emails received');
    H.push('<ul>');
    for (const e of emails) li(`${esc(e.from_addr)} — "${esc(e.subject)}": ${esc(e.action)}`, `${e.from_addr} "${e.subject}": ${e.action}`);
    H.push('</ul>');
  }

  h2('Rules in force');
  H.push(`<pre style="font-size:12px;background:#f5f5f5;padding:8px;white-space:pre-wrap">${esc(rulesText(rules))}</pre>`);
  T.push(rulesText(rules));

  H.push(`<p style="color:#666;font-size:12px">AI running cost since last report: $${cost.toFixed(4)}. Dashboard: <a href="${esc(env.PUBLIC_URL)}">${esc(env.PUBLIC_URL)}</a>. Paper trading only; not investment advice.</p></div>`);
  T.push(`AI cost since last report: $${cost.toFixed(4)}. Dashboard: ${env.PUBLIC_URL}`);

  const nB = opened?.length || 0, nS = (closed?.length || 0) + (closing?.length || 0);
  const subject = `Anchorline pilot ${day}: ${nB} bought, ${nS} sold, portfolio ${money(equity)}`;
  await sendMail({ subject, html: H.join('\n'), text: T.join('\n') });
  await db.from('reports').upsert({ report_day: day, subject, body: T.join('\n'), sent_at: new Date().toISOString() }, { onConflict: 'report_day' });
  s.log.push('Daily report sent.');
}
