import type { ContentfulStatusCode } from 'hono/utils/http-status';

export class HttpError extends Error {
  constructor(
    public readonly statusCode: ContentfulStatusCode,
    message: string
  ) {
    super(message);
    this.name = 'HttpError';
  }
}
