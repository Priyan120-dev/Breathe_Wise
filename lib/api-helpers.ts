import { NextResponse } from 'next/server';

export function jsonError(status: number, code: string, message: string): NextResponse {
  return NextResponse.json(
    {
      error: {
        code,
        message,
      },
    },
    { status },
  );
}

export async function readJsonBodyWithLimit(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  const contentLength = request.headers.get('content-length');
  if (contentLength) {
    const parsedLength = Number(contentLength);
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      return {
        ok: false,
        response: jsonError(413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds allowed size limit.'),
      };
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      response: jsonError(400, 'INVALID_BODY', 'Unable to read request body.'),
    };
  }

  if (Buffer.byteLength(rawText, 'utf8') > maxBytes) {
    return {
      ok: false,
      response: jsonError(413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds allowed size limit.'),
    };
  }

  try {
    return { ok: true, data: JSON.parse(rawText) };
  } catch {
    return {
      ok: false,
      response: jsonError(400, 'INVALID_JSON', 'Request body must be valid JSON.'),
    };
  }
}
