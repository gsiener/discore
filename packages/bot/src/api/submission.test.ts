import { describe, it, expect, vi } from 'vitest';
import {
  SubmissionRequestSchema,
  looksLikeBot,
  formatSubject,
  sendSubmissionEmail,
  MIN_FILL_MS,
} from './submission.js';
import type { Env } from '../types.js';

const valid = { message: 'https://example.com/results for Fall Fling' };

describe('SubmissionRequestSchema', () => {
  it('accepts a bare message', () => {
    expect(SubmissionRequestSchema.safeParse(valid).success).toBe(true);
  });
  it('rejects empty and oversized messages', () => {
    expect(SubmissionRequestSchema.safeParse({ message: '   ' }).success).toBe(false);
    expect(SubmissionRequestSchema.safeParse({ message: 'x'.repeat(4001) }).success).toBe(false);
  });
  it('rejects an unknown division and malformed season', () => {
    expect(SubmissionRequestSchema.safeParse({ ...valid, division: 'mixed' }).success).toBe(false);
    expect(SubmissionRequestSchema.safeParse({ ...valid, season: '2026' }).success).toBe(false);
  });
});

describe('looksLikeBot', () => {
  it('flags a filled honeypot', () => {
    expect(looksLikeBot({ ...valid, website: 'http://spam' })).toBe(true);
  });
  it('flags a too-fast submit but not a missing timer', () => {
    expect(looksLikeBot({ ...valid, elapsedMs: MIN_FILL_MS - 1 })).toBe(true);
    expect(looksLikeBot({ ...valid, elapsedMs: MIN_FILL_MS })).toBe(false);
    expect(looksLikeBot(valid)).toBe(false);
  });
});

describe('formatSubject', () => {
  it('strips newlines so user text cannot inject headers', () => {
    const s = formatSubject({ message: 'hi\r\nBcc: evil@x.com' });
    expect(s).not.toMatch(/[\r\n]/);
  });
  it('always starts with the filterable prefix', () => {
    expect(formatSubject(valid).startsWith('[Discore Results]')).toBe(true);
  });
  it('includes division and season and stays short', () => {
    const s = formatSubject({ message: 'x'.repeat(500), division: 'girls', season: '2026-27' });
    expect(s).toContain('girls 2026-27');
    expect(s.length).toBeLessThanOrEqual(120);
  });
});

describe('sendSubmissionEmail', () => {
  const send = vi.fn(async () => {});
  const env = {
    SUBMISSIONS_EMAIL: { send },
    SUBMISSION_TO: 'me@example.com',
    SUBMISSION_FROM: 'results@example.org',
  } as unknown as Env;

  it('sends one message to the configured recipient with a reply-to', async () => {
    await sendSubmissionEmail(env, { ...valid, contact: 'coach@school.org', division: 'boys' });
    expect(send).toHaveBeenCalledTimes(1);
    const msg = send.mock.calls[0][0] as unknown as { to: string; from: string; raw: string };
    expect(msg.to).toBe('me@example.com');
    expect(msg.from).toBe('results@example.org');
    expect(msg.raw).toContain('Reply-To');
    expect(msg.raw).toContain('https://example.com/results');
  });

  it('throws when email is not configured', async () => {
    await expect(
      sendSubmissionEmail({ ...env, SUBMISSION_TO: '' } as Env, valid),
    ).rejects.toThrow(/not configured/);
  });
});
