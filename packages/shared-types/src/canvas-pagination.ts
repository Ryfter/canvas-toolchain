/**
 * Follow a Canvas `Link: rel="next"` URL only when it stays on the origin
 * that received the token. A copied parser is how a new client skipped the
 * check (quiz used a different error code; shell-ready and the quiz fetcher
 * were added after the first guard).
 */
export class CanvasPaginationOffHostError extends Error {
  readonly code = 'CANVAS_PAGINATION_OFF_HOST' as const;

  constructor(detail: string) {
    super(`CANVAS_PAGINATION_OFF_HOST: ${detail}`);
    this.name = 'CanvasPaginationOffHostError';
  }
}

/** Next URL on expectedOrigin, undefined when the header has no next link. */
export function parseNextCanvasLink(linkHeader: string | null, expectedOrigin: string): string | undefined {
  if (!linkHeader) return undefined;
  let raw: string | undefined;
  for (const part of linkHeader.split(',')) {
    if (!part.includes('rel="next"')) continue;
    raw = part.match(/<([^>]+)>/)?.[1];
    break;
  }
  if (raw === undefined) return undefined;

  let next: URL;
  try {
    next = new URL(raw);
  } catch {
    throw new CanvasPaginationOffHostError(
      'Canvas returned an unparseable Link "next" URL; refusing to continue pagination.',
    );
  }
  if (next.origin !== expectedOrigin) {
    throw new CanvasPaginationOffHostError(
      `refusing to follow a Link header to ${next.origin}; credentials are only sent to ${expectedOrigin}.`,
    );
  }
  return next.toString();
}
