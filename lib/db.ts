import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { env } from './env';

let client: SupabaseClient | null = null;
export function getDb(): SupabaseClient {
  if (!env.SUPABASE_URL || !env.SUPABASE_KEY) throw new Error('Supabase env vars missing');
  if (!client) client = createClient(env.SUPABASE_URL, env.SUPABASE_KEY, { auth: { persistSession: false } });
  return client;
}
