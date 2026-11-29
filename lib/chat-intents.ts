import type { z } from 'zod';
import type { ChatRequestSchema } from '@/lib/validation';
import type { ChatResponse } from '@/types';

export type ChatIntent =
  | 'greeting'
  | 'ventilation'
  | 'commute'
  | 'exercise'
  | 'masks'
  | 'cooking'
  | 'children'
  | 'general';

/**
 * Classifies a user chat query into an intent category for targeted fallback replies.
 */
export function detectChatIntent(message: string): ChatIntent {
  const lower = message.trim().toLowerCase();
  if (
    /^(hi+|hey+|hello+|yo+|sup|good\s+(morning|afternoon|evening)|thanks?|thank\s+you)[!.,\s]*$/.test(
      lower,
    )
  ) {
    return 'greeting';
  }
  if (/\b(windows?|ventilat\w*|air out|drafts?|open)\b/.test(lower)) return 'ventilation';
  if (/\b(cook\w*|stove|gas|fry\w*|kitchen|hood|dinner|meal)\b/.test(lower)) return 'cooking';
  if (/\b(masks?|n95|kn95|ffp2|respirator\w*|cloth)\b/.test(lower)) return 'masks';
  if (/\b(child\w*|kids?|toddler\w*|baby|babies|school\w*|stroller\w*|pregnan\w*)\b/.test(lower))
    return 'children';
  if (
    /\b(walk\w*|run\w*|jog\w*|exercis\w*|workout\w*|gym|outdoor\w*|sports?|evening walk)\b/.test(
      lower,
    )
  )
    return 'exercise';
  if (
    /\b(commut\w*|bus|train\w*|metro|transit|cars?|driv\w*|carpool\w*|cycl\w*|bik\w*|traffic)\b/.test(
      lower,
    )
  )
    return 'commute';
  return 'general';
}

/**
 * Builds an intent-aware deterministic fallback reply when live AI service is unavailable.
 */
export function buildIntentFallbackReply(
  input: z.infer<typeof ChatRequestSchema>,
): Omit<ChatResponse, 'isFallback' | 'fallbackReason' | 'fallbackMessage' | 'badgeLabel'> {
  const { context } = input;
  const intent = detectChatIntent(input.message);
  const aqiText =
    context.usAqi !== null
      ? `US AQI ${context.usAqi} (${context.categoryLabel})`
      : context.categoryLabel;
  const header = context.liveAvailable
    ? `In ${context.locationName} (as of ${context.dataAsOf}), air quality is ${aqiText} with ${context.dominantPollutant} as the main pollutant.`
    : `Live readings for ${context.locationName} are unavailable${context.isDemo ? ' (using the demo winter-smog dataset)' : ''}; current reference is ${aqiText}.`;

  const windowNote = context.bestWindow
    ? `Cleanest modeled window: ${context.bestWindow}.`
    : 'Check the 24h forecast chart for the lowest-AQI window.';

  const lower = input.message.toLowerCase();
  const isHealthQuery =
    /cough|breath|asthma|wheez|chest|sick|headache|throat|symptom|child|pregnan/.test(lower);

  const medicalNotice = isHealthQuery
    ? 'Informational only—not medical advice. If anyone experiences shortness of breath, wheezing, chest tightness, or worsening symptoms, seek professional medical care promptly.'
    : undefined;

  switch (intent) {
    case 'greeting':
      return {
        reply: `Hi! I'm BreatheWise, your air-quality assistant for ${context.locationName}. What would you like help with today—opening windows, school commutes, masks, indoor cooking smoke, or planning outdoor exercise?`,
        actionBullets: [
          'Ask about window ventilation timing or indoor air hacks.',
          'Ask whether walking, cycling, or transit is best for your household today.',
        ],
        medicalNotice,
      };

    case 'ventilation':
      return {
        reply: `${header} ${context.ventilationAdvice} ${windowNote}`,
        actionBullets: [
          context.suitability === 'good'
            ? 'Open opposite windows for 15–30 minutes to refresh indoor air.'
            : `Keep windows latched during peaks; wait for ${context.bestWindow ?? 'the cleanest midday window'} for a brief 5–10 minute air exchange.`,
          'Seal drafty window or door gaps with a rolled towel during Avoid hours.',
          context.hasPurifier
            ? 'Run your HEPA purifier on medium/auto with doors and windows closed.'
            : 'Avoid candles, incense, or indoor smoke so indoor air stays cleaner while sealed.',
        ],
        medicalNotice,
      };

    case 'cooking':
      return {
        reply: `${header} Cooking—especially high-heat frying or gas burners—can spike indoor PM2.5 and NO₂ even higher than outdoor smog.`,
        actionBullets: [
          'Run an externally vented range hood before lighting burners and keep pots covered with lids.',
          'Prefer boiling, steaming, pressure-cooking, or electric kettles/induction over searing.',
          'Keep bedroom doors closed while cooking and wet-wipe kitchen surfaces afterward.',
        ],
        medicalNotice,
      };

    case 'masks':
      return {
        reply: `${header} Cloth and loose surgical masks do not seal against fine ${context.dominantPollutant} particles; a snug N95, KN95, or FFP2 respirator does.`,
        actionBullets: [
          context.suitability === 'good'
            ? 'Masks are generally unnecessary today for most people, unless you are in a sensitive group near heavy traffic.'
            : 'Wear a well-fitting N95/KN95/FFP2 respirator (pressed at the nose bridge with no cheek gaps) for essential outdoor trips.',
          'Avoid valved respirators if protecting people around you, and replace masks if damp or damaged.',
          'For children, use child-sized respirators only if they fit comfortably without breathing strain.',
        ],
        medicalNotice,
      };

    case 'children':
      return {
        reply: `${header} Children breathe faster per body weight than adults, so BreatheWise applies stricter thresholds when children are in your household.`,
        actionBullets: [
          context.suitability === 'good'
            ? 'Outdoor play and school walks are fine today; choose side streets away from idling traffic.'
            : 'Move active play indoors and keep school runs brief—prefer transit or a carpool with cabin air set to recirculate.',
          `Target ${context.bestWindow ?? 'the lowest-AQI midday window'} for any essential outdoor time.`,
          'Keep indoor air clean: no indoor smoke/candles and wet-wipe floors where children play.',
        ],
        medicalNotice,
      };

    case 'exercise':
      return {
        reply: `${header} Vigorous exercise increases breathing depth and particle intake. Suitability right now is "${context.suitability.toUpperCase()}".`,
        actionBullets: [
          context.suitability === 'good'
            ? 'Great conditions for an outdoor walk, run, or workout.'
            : context.suitability === 'caution'
              ? `Keep outdoor walks light and schedule them during ${context.bestWindow ?? 'the cleanest window'}; move intense cardio indoors.`
              : 'Skip outdoor runs and evening walks today—switch to an indoor mobility, bodyweight, or hallway routine.',
          'Choose parks or quiet residential streets instead of arterial roads to cut traffic NO₂ exposure.',
        ],
        medicalNotice,
      };

    case 'commute':
      return {
        reply: `${header} For commuting today (${context.suitability.toUpperCase()} conditions), prioritize lower-exposure routes and cutting solo tailpipe emissions.`,
        actionBullets: [
          context.suitability === 'avoid'
            ? 'If remote work is possible, working from home eliminates commute exposure; otherwise use transit or carpool with recirculate mode.'
            : 'Public transit or side-street walking keeps exposure lower than main-road routes.',
          'Combine errands into a single midday trip and turn off engines instead of idling.',
          context.suitability !== 'good'
            ? 'Carry an N95/FFP2 mask for walks to stops or stations.'
            : 'Great day for walking or cycling on low-traffic streets.',
        ],
        medicalNotice,
      };

    default:
      return {
        reply: `${header} Overall outdoor suitability is "${context.suitability.toUpperCase()}". ${windowNote}`,
        actionBullets: [
          context.ventilationAdvice,
          context.suitability === 'good'
            ? 'Normal outdoor routines are fine; take advantage of cleaner air for errands.'
            : 'Shorten outdoor exertion, combine trips, and wear a snug N95/FFP2 if going out.',
          'Use your Indoor Air Toolkit (range hood, lids, wet-wiping) to protect indoor baseline air.',
        ],
        medicalNotice,
      };
  }
}
