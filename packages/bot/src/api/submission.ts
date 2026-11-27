/**
 * Public "submit results" form: validated, then emailed to the maintainer via
 * the Cloudflare Email Routing `send_email` binding. Nothing is stored and the
 * submitted link is never fetched — a human reads it and ingests by hand.
 */

import { z } from 'zod';
import { createMimeMessage, Mailbox } from 'mimetext/browser';
import { EmailMessage } from 'cloudflare:email';
import type { Env } from '../types';

/** Browsers fill this in less than a second; humans take longer. */
export const MIN_FILL_MS = 2000;

export const SubmissionRequestSchema = z.object({
  message: z.string().trim().min(1, 'message is required').max(4000),
  contact: z.string().trim().max(200).optional(),
  division: z.enum(['boys', 'girls']).optional(),
  season: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  /** Honeypot: hidden field a human never fills. */
  website: z.string().max(500).optional(),
  /** Milliseconds between opening the form and submitting it. */
  elapsedMs: z.number().int().min(0).optional(),
});

export type SubmissionRequest = z.infer<typeof SubmissionRequestSchema>;

/** True when the submission looks automated; the caller still answers 200. */
export function looksLikeBot(s: SubmissionRequest): boolean {
  if (s.website) return true;
  return s.elapsedMs !== undefined && s.elapsedMs < MIN_FILL_MS;
}

/** Strip CR/LF so user text can't inject headers into the subject. */
function oneLine(text: string): string {
  return text.replace(/[\r\n]+/g, ' ').trim();
}

export function formatSubmissionBody(s: SubmissionRequest): string {
  return [
    s.message,
    '',
    '---',
    `Division: ${s.division ?? 'not given'}`,
    `Season: ${s.season ?? 'not given'}`,
    `Contact: ${s.contact || 'not given'}`,
  ].join('\n');
}

/** Stable prefix so a Gmail filter on subject:"[Discore Results]" always matches. */
export const SUBJECT_PREFIX = '[Discore Results]';

export function formatSubject(s: SubmissionRequest): string {
  const where = [s.division, s.season].filter(Boolean).join(' ');
  return oneLine(`${SUBJECT_PREFIX}${where ? ` ${where}` : ''} - ${s.message}`).slice(0, 120);
}

export async function sendSubmissionEmail(env: Env, s: SubmissionRequest): Promise<void> {
  const to = env.SUBMISSION_TO;
  if (!to || !env.SUBMISSION_FROM) throw new Error('submission email is not configured');

  const msg = createMimeMessage();
  msg.setSender({ name: 'Discore results form', addr: env.SUBMISSION_FROM });
  msg.setRecipient(to);
  msg.setSubject(formatSubject(s));
  msg.addMessage({ contentType: 'text/plain', data: formatSubmissionBody(s) });
  // Replies go straight to the submitter when they left an email address.
  if (s.contact && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.contact)) {
    msg.setHeader('Reply-To', new Mailbox(s.contact));
  }

  await env.SUBMISSIONS_EMAIL.send(new EmailMessage(env.SUBMISSION_FROM, to, msg.asRaw()));
}
