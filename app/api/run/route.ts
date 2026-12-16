import { NextRequest, NextResponse } from 'next/server';
import { autoPhase, Phase, runPhase } from '@/lib/engine';
import { env } from '@/lib/env';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

async function handle(req: NextRequest) {
  const url = new URL(req.url);
  const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const key = bearer || url.searchParams.get('key');
  if (!env.CRON_SECRET || key !== env.CRON_SECRET) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const p = url.searchParams.get('phase') || 'auto';
  const phase: Phase = p === 'open' || p === 'mid' || p === 'close' ? p : autoPhase();
  const summary = await runPhase(phase, { forceReport: url.searchParams.get('report') === '1' });
  return NextResponse.json(summary);
}

export const GET = handle;
export const POST = handle;
