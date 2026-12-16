import type { SupabaseClient } from '@supabase/supabase-js';

export const sourceKey = (source: string, eventType: string) => `${source || 'unknown'}|${eventType || 'other'}`;

export async function trustMap(db: SupabaseClient): Promise<Map<string, number>> {
  const { data } = await db.from('source_trust').select('source_key, weight');
  return new Map((data || []).map((r: any) => [r.source_key, Number(r.weight)]));
}

/**
 * After a trade closes, move the source's weight toward how the trade did.
 * +5% return pushes the weight up ~10%, -5% pushes it down ~10%. Bounded to [0.3, 1.6].
 * A source that keeps leading us wrong falls below the buy threshold and stops being traded.
 */
export async function learn(db: SupabaseClient, key: string, returnPct: number) {
  const { data } = await db.from('source_trust').select('*').eq('source_key', key).maybeSingle();
  const w = Number(data?.weight ?? 1);
  const signal = Math.max(-1, Math.min(1, returnPct / 5));
  const nw = Math.max(0.3, Math.min(1.6, w * (1 + 0.2 * signal)));
  await db.from('source_trust').upsert({
    source_key: key,
    weight: Number(nw.toFixed(4)),
    trades: (data?.trades ?? 0) + 1,
    wins: (data?.wins ?? 0) + (returnPct > 0 ? 1 : 0),
    total_return_pct: Number(data?.total_return_pct ?? 0) + returnPct,
    updated_at: new Date().toISOString(),
  });
}
