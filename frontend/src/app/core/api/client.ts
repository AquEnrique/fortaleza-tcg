import createClient from 'openapi-fetch';
// Generated from the backend's contract (api/openapi.json) by `npm run generate:api`, which
// `npm start` and `npm run build` already run. Never edit it by hand.
import type { components, paths } from './schema';
// Generated too, from .env.development / .env.production (see scripts/ng.mjs).
import { API_URL } from './env';

/** The free server sleeps when nobody uses it, and takes about a minute to wake up. */
const TIMEOUT_MS = 90000;

/** The types the backend sends and receives, by name. */
export type Schemas = components['schemas'];

/** Typed client for every backend route, e.g. `client.GET('/api/clock')`. */
export const client = createClient<paths>({
  baseUrl: API_URL,
  cache: 'no-store',
  fetch: (request) => fetch(request, { signal: AbortSignal.timeout(TIMEOUT_MS) }),
});

/** Live updates (server-sent events), the one route the generated client doesn't cover. */
export const EVENTS_URL = `${API_URL}/api/events`;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown
  ) {
    super(message);
  }
}

/** Resolves to the response body. Failures throw an ApiError whose message can be shown to the user. */
export async function send<T>(request: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  let result: Awaited<typeof request>;
  try {
    result = await request;
  } catch (error) {
    console.error('API request failed:', error);
    throw new ApiError('No se pudo conectar. Intenta de nuevo.', 0, null);
  }
  const { data, error, response } = result;
  if (response.ok) return data as T;
  const message = (error as Partial<Schemas['ApiError']> | undefined)?.error ?? 'Algo salió mal. Intenta de nuevo.';
  throw new ApiError(message, response.status, error);
}
