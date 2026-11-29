import { NextResponse } from 'next/server';
import { jsonError } from '@/lib/api-helpers';
import { fetchNearestOpenAqStation } from '@/lib/openaq';
import { AqiQuerySchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const maxDuration = 15;

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const parsed = AqiQuerySchema.safeParse({
    lat: searchParams.get('lat'),
    lon: searchParams.get('lon'),
  });

  if (!parsed.success) {
    return jsonError(
      400,
      'INVALID_COORDINATES',
      'Valid latitude (-90..90) and longitude (-180..180) are required.',
    );
  }

  try {
    const result = await fetchNearestOpenAqStation(parsed.data.lat, parsed.data.lon);
    return NextResponse.json(result);
  } catch {
    return jsonError(
      502,
      'OPENAQ_UNAVAILABLE',
      'Nearby station data from OpenAQ is temporarily unavailable.',
    );
  }
}
