import { NextResponse } from 'next/server';
import { jsonError } from '@/lib/api-helpers';
import { buildDemoAqiPayload, DEMO_LOCATION } from '@/lib/demo-data';
import { fetchLiveAqiAndWeather, roundCoord } from '@/lib/openmeteo';
import { DEFAULT_PROFILE } from '@/lib/rules-engine';
import { AqiQuerySchema, HouseholdProfileSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const maxDuration = 15;

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);

  const queryParsed = AqiQuerySchema.safeParse({
    lat: searchParams.get('lat'),
    lon: searchParams.get('lon'),
    name: searchParams.get('name') ?? undefined,
    country: searchParams.get('country') ?? undefined,
  });

  if (!queryParsed.success) {
    return jsonError(
      400,
      'INVALID_COORDINATES',
      'Valid latitude (-90..90) and longitude (-180..180) are required.',
    );
  }

  const location = {
    name: queryParsed.data.name ?? 'Selected Location',
    country: queryParsed.data.country,
    latitude: roundCoord(queryParsed.data.lat),
    longitude: roundCoord(queryParsed.data.lon),
  };

  // Optional profile query param (base64 or JSON-free flags) - keep simple & validated
  let profile = DEFAULT_PROFILE;
  const sensitivitiesParam = searchParams.get('sensitivities');
  if (sensitivitiesParam) {
    const rawList = sensitivitiesParam.split(',').filter(Boolean);
    const profParsed = HouseholdProfileSchema.safeParse({
      ...DEFAULT_PROFILE,
      sensitivities: rawList,
    });
    if (profParsed.success) {
      profile = profParsed.data;
    }
  }

  try {
    const payload = await fetchLiveAqiAndWeather(location, profile);
    return NextResponse.json(payload);
  } catch {
    // Graceful fallback to clearly badged demo winter-smog dataset
    const demo = buildDemoAqiPayload(
      location.name === 'Selected Location' ? DEMO_LOCATION : location,
      profile,
    );
    return NextResponse.json(demo);
  }
}
