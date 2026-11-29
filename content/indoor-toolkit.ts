import type { HabitDefinition, IndoorToolkitItem } from '@/types';

export const INDOOR_TOOLKIT_ITEMS: readonly IndoorToolkitItem[] = [
  {
    id: 'ventilation-timing',
    title: 'Time Your Window Ventilation',
    category: 'ventilation',
    budget: 'free',
    concerns: ['pm25', 'smog', 'general'],
    summary:
      'Open windows only during lower-AQI hours; keep tightly sealed during winter smog peaks.',
    steps: [
      'Check the hourly AQI chart for the lowest 1–2 hour window (often midday/early afternoon when mixing improves).',
      'Cross-ventilate briefly for 10–15 minutes when outdoor air is Good or Moderate, then close up before evening peaks.',
      'During Avoid hours, keep windows latched and place a rolled towel along drafty door gaps.',
    ],
  },
  {
    id: 'cooking-exhaust',
    title: 'Cut Indoor Cooking Pollution',
    category: 'cooking',
    budget: 'free',
    concerns: ['no2', 'pm25', 'general'],
    summary: 'Frying and gas burners spike indoor PM2.5 and NO₂—often higher than outdoor smog.',
    steps: [
      'Always run a range hood vented outside (or open a kitchen window briefly if outdoor AQI is lower than cooking smoke).',
      'Cover pots with lids and prefer boiling, steaming, or electric appliances (kettle, induction, pressure cooker) over high-heat searing.',
      'Keep bedroom doors closed while cooking so particles do not settle where you sleep.',
    ],
  },
  {
    id: 'wet-cleaning',
    title: 'Wet-Wipe & Damp Mop Instead of Dry Sweeping',
    category: 'cleaning',
    budget: 'free',
    concerns: ['pm25', 'general'],
    summary:
      'Dry sweeping and feather dusting re-suspend settled fine dust back into breathing height.',
    steps: [
      'Use a damp microfiber cloth on tables, window sills, and electronics.',
      'Damp-mop hard floors rather than sweeping with a dry broom.',
      'If you have a vacuum, use one with a sealed HEPA filter; otherwise wear a well-fitting mask while vacuuming.',
    ],
  },
  {
    id: 'zero-indoor-burning',
    title: 'Eliminate Indoor Smoke & Fragrance Sources',
    category: 'habits',
    budget: 'free',
    concerns: ['pm25', 'smog', 'general'],
    summary: 'Avoid adding indoor particles when outdoor air already strains your lungs.',
    steps: [
      'Keep indoor spaces 100% free of tobacco smoke, vaping, incense, scented candles, and mosquito coils.',
      'Skip aerosol sprays and harsh chemical cleaners; choose unscented liquid cleaners.',
    ],
  },
  {
    id: 'diy-corsirosenthal',
    title: 'DIY Box-Fan + MERV-13 Filter (Corsi-Rosenthal Style)',
    category: 'filtration',
    budget: 'low',
    concerns: ['pm25', 'smog'],
    summary:
      'A well-studied, low-cost way to reduce indoor fine particles when commercial purifiers are out of reach.',
    steps: [
      'Tape a 20×20-inch MERV-13 furnace filter (or 4 filters in a cube) securely to the intake side of a standard UL/CE-listed box fan.',
      'Ensure the fan airflow arrow points away from the filter and seal all gaps with painter’s or duct tape.',
      'Run on low/medium speed in the room where your family spends the most time; never leave a modified fan unattended if it overheats.',
    ],
    cautionNote: 'Never use ozone-generating "air purifiers" or ionizers—ozone is a lung irritant.',
  },
  {
    id: 'hepa-purifier-sizing',
    title: 'Use a True-HEPA Purifier Sized for Your Room',
    category: 'filtration',
    budget: 'medium',
    concerns: ['pm25', 'smog', 'general'],
    summary:
      'Mechanical True-HEPA (H13/H14) filtration captures fine PM2.5 without producing ozone.',
    steps: [
      'Match the purifier’s Clean Air Delivery Rate (CADR) to your bedroom or living room square footage.',
      'Run continuously on medium or auto mode during smog episodes with doors and windows closed.',
      'Replace pre-filters and HEPA cartridges on schedule; vacuuming a disposable HEPA filter damages the fibers.',
    ],
    cautionNote:
      'Avoid devices marketed with "ozone", "plasma", or "ionizer" modes unless certified zero-ozone.',
  },
  {
    id: 'mask-fit-guide',
    title: 'Well-Fitting Respirator Masks (N95 / KN95 / FFP2)',
    category: 'habits',
    budget: 'low',
    concerns: ['pm25', 'smog'],
    summary:
      'Cloth and loose surgical masks do not seal against fine PM2.5; a snug N95/FFP2 respirator does.',
    steps: [
      'Choose an N95, KN95, or FFP2 respirator without an exhaust valve if protecting others too.',
      'Press the nose wire firmly and check that air does not leak around the cheeks or chin.',
      'For children, use child-sized respirators only if they fit comfortably and the child can breathe easily without distress.',
    ],
  },
  {
    id: 'houseplants-honest-note',
    title: 'Houseplants: Nice for Comfort, Limited for Smog',
    category: 'habits',
    budget: 'low',
    concerns: ['general'],
    summary:
      'Honest science check: typical houseplants do not meaningfully clean indoor PM2.5 or smog.',
    steps: [
      'Enjoy houseplants for wellbeing, but do not rely on them instead of ventilation timing or HEPA filtration.',
      'Avoid overwatering soil, which can encourage indoor mold spores.',
    ],
  },
];

export const MEDICAL_HELP_NOTE =
  'Seek prompt medical care if anyone in your household experiences wheezing, shortness of breath, chest tightness, persistent coughing, dizziness, or worsening asthma/heart symptoms.';

export const DEFAULT_HABITS: readonly HabitDefinition[] = [
  {
    id: 'transit-or-carpool',
    title: 'Took transit, carpooled, or combined errands',
    category: 'commute',
    description: 'Skipped a solo car trip during elevated pollution hours.',
    reiImpactNote:
      'Reduces local tailpipe emissions and avoids peak roadside exposure when timed well.',
  },
  {
    id: 'window-timing',
    title: 'Timed window ventilation to cleaner hours',
    category: 'indoor',
    description: 'Kept windows shut during smog peaks and aired out only in the best window.',
    reiImpactNote: 'Limits indoor PM2.5 infiltration without sacrificing fresh air.',
  },
  {
    id: 'cooking-vent',
    title: 'Used lid + exhaust fan while cooking',
    category: 'indoor',
    description: 'Prevented indoor NO₂ and cooking particle buildup.',
    reiImpactNote: 'Protects indoor baseline air quality during closed-window days.',
  },
  {
    id: 'wet-clean',
    title: 'Wet-wiped or damp-mopped instead of dry sweeping',
    category: 'indoor',
    description: 'Captured settled dust without kicking particles back into the air.',
    reiImpactNote: 'Keeps fine dust out of indoor breathing zones.',
  },
  {
    id: 'mask-bad-day',
    title: 'Wore a well-fitting N95/FFP2 mask on Caution/Avoid trips',
    category: 'protection',
    description: 'Used respiratory protection for essential outdoor errands or commutes.',
    reiImpactNote: 'Directly lowers inhaled particulate load during unavoidable trips.',
  },
  {
    id: 'no-idling',
    title: 'Avoided vehicle idling & indoor burning',
    category: 'commute',
    description: 'Turned off engine while waiting and kept home free of candles/incense.',
    reiImpactNote: 'Eliminates concentrated local emissions around schools and homes.',
  },
];
