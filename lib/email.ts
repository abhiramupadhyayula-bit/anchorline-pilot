import nodemailer from 'nodemailer';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import { env } from './env';

export const emailConfigured = () => Boolean(env.GMAIL_USER && env.GMAIL_PASS);

export async function sendMail(opts: { to?: string; subject: string; html: string; text: string; inReplyTo?: string }) {
  if (!emailConfigured()) throw new Error('Gmail not configured');
  const t = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: env.GMAIL_USER, pass: env.GMAIL_PASS } });
  await t.sendMail({
    from: `Anchorline News Pilot <${env.GMAIL_USER}>`,
    to: opts.to || env.REPORT_TO,
    subject: opts.subject,
    html: opts.html,
    text: opts.text,
    ...(opts.inReplyTo ? { inReplyTo: opts.inReplyTo, references: opts.inReplyTo } : {}),
  });
}

export type InboundEmail = { id: string; from: string; subject: string; text: string; date: string };

/** Read unread messages from the last few days and mark them read. */
export async function fetchNewEmails(): Promise<InboundEmail[]> {
  if (!emailConfigured()) return [];
  const client = new ImapFlow({ host: 'imap.gmail.com', port: 993, secure: true, auth: { user: env.GMAIL_USER, pass: env.GMAIL_PASS }, logger: false });
  const out: InboundEmail[] = [];
  await client.connect();
  const lock = await client.getMailboxLock('INBOX');
  try {
    const since = new Date(Date.now() - 5 * 86400_000);
    const uids = await client.search({ seen: false, since }, { uid: true });
    const list = Array.isArray(uids) ? uids.slice(-30) : [];
    for (const uid of list) {
      const msg = await client.fetchOne(String(uid), { source: true }, { uid: true });
      if (!msg || !msg.source) continue;
      const p = await simpleParser(msg.source as Buffer);
      const from = (p.from?.value?.[0]?.address || '').toLowerCase();
      if (from === env.GMAIL_USER.toLowerCase()) continue;
      out.push({
        id: p.messageId || `uid-${uid}`,
        from,
        subject: p.subject || '',
        text: (p.text || '').split(/\n>|\nOn .* wrote:/)[0].slice(0, 4000),
        date: (p.date || new Date()).toISOString(),
      });
      await client.messageFlagsAdd(String(uid), ['\\Seen'], { uid: true });
    }
  } finally {
    lock.release();
    await client.logout().catch(() => {});
  }
  return out;
}
