import { NextResponse } from 'next/server';

export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export function parseIdParam(value: string | undefined): number {
  if (!value || !/^\d+$/.test(value)) {
    throw new HttpError(404, 'Route not found');
  }
  return Number(value);
}

export function handleRouteError(err: unknown) {
  if (err instanceof HttpError) {
    return NextResponse.json({ error: err.message }, { status: err.statusCode });
  }

  console.error(err);
  return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
}
