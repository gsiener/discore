/**
 * Environment bindings for Cloudflare Workers
 */

import type { GameState } from './durable-objects/GameState';

export interface Env {
  // Durable Object namespace (typed for RPC against GameState)
  GAME_STATE: DurableObjectNamespace<GameState>;

  // D1 Database
  DB: D1Database;

  // Email binding used to mail results submissions to the maintainer
  SUBMISSIONS_EMAIL: SendEmail;

  // Environment variables
  ENVIRONMENT: string;
  // Recipient of results submissions
  SUBMISSION_TO: string;
  // Sender on a domain with Cloudflare Email Sending enabled
  SUBMISSION_FROM: string;
}
