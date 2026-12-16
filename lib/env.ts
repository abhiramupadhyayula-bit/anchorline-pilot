const e = (k: string, d = '') => (process.env[k] ?? d).trim();

export const env = {
  ALPACA_KEY: e('ALPACA_KEY_ID'),
  ALPACA_SECRET: e('ALPACA_SECRET_KEY'),
  ALPACA_BASE: e('ALPACA_BASE_URL', 'https://paper-api.alpaca.markets'),
  ALPACA_DATA: 'https://data.alpaca.markets',
  SUPABASE_URL: e('SUPABASE_URL'),
  SUPABASE_KEY: e('SUPABASE_SERVICE_ROLE_KEY'),
  LLM_PROVIDER: e('LLM_PROVIDER', 'gemini'),
  GEMINI_API_KEY: e('GEMINI_API_KEY'),
  GEMINI_MODEL: e('GEMINI_MODEL', 'gemini-2.5-flash'),
  ANTHROPIC_API_KEY: e('ANTHROPIC_API_KEY'),
  ANTHROPIC_MODEL: e('ANTHROPIC_MODEL', 'claude-sonnet-4-5'),
  PRICE_IN: Number(e('LLM_PRICE_IN_PER_M', '0.30')),
  PRICE_OUT: Number(e('LLM_PRICE_OUT_PER_M', '2.50')),
  GMAIL_USER: e('GMAIL_USER'),
  GMAIL_PASS: e('GMAIL_APP_PASSWORD').replace(/\s+/g, ''),
  REPORT_TO: e('REPORT_TO', 'squad_1@pg27.mesaschool.co'),
  AUTHORIZED_SENDER: e('AUTHORIZED_SENDER', 'squad_1@pg27.mesaschool.co').toLowerCase(),
  CRON_SECRET: e('CRON_SECRET'),
  PUBLIC_URL: e('PUBLIC_URL'),
  SEC_UA: e('SEC_USER_AGENT', 'Anchorline Pilot contact@example.com'),
  STARTING_CAPITAL: Number(e('STARTING_CAPITAL', '100000')),
};

export function assertPaper() {
  if (!env.ALPACA_BASE.includes('paper-api')) {
    throw new Error('Refusing to run: ALPACA_BASE_URL is not the paper-trading endpoint.');
  }
}
