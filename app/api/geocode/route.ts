import { NextResponse } from 'next/server';
import { jsonError } from '@/lib/api-helpers';
import { searchCities } from '@/lib/openmeteo';
import { GeocodeQuerySchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const maxDuration = 15;

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const parsed = GeocodeQuerySchema.safeParse({
    q: searchParams.get('q') ?? '',
  });

  if (!parsed.success) {
    return jsonError(400, 'INVALID_QUERY', 'Query parameter "q" must be 2 to 80 characters.');
  }

  try {
    const results = await searchCities(parsed.data.q);
    return NextResponse.json({ results });
  } catch {
    return jsonError(
      502,
      'UPSTREAM_UNAVAILABLE',
      'City search service is temporarily unavailable.',
    );
  }
}
