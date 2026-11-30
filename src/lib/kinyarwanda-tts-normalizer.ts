/**
 * kinyarwanda-tts-normalizer.ts
 *
 * Normalizes Rwanda traffic-law exam questions, answer options, and explanations
 * into pure, natural Kinyarwanda tailored for single-voice TTS pronunciation,
 * with clean sentence phrasing and natural pause punctuation.
 */

export interface SpeechQuestion {
  text: string;
  options: { key: string; text: string }[];
}

export interface SpeechSegmentsResult {
  segments: string[];
  /** Number of leading segments belonging to the question stem (before options begin). */
  questionSegmentCount: number;
}

/**
 * Pure English/French glosses that appear in parentheses after a Kinyarwanda term
 * (e.g. "abanyamagare (Piste cyclable)", "(Dépassement)") and cause mixed-language reading.
 * Stripped ONLY for speech output; UI text stays unchanged.
 */
const FOREIGN_PAREN_GLOSSES = new RegExp(
  "\\s*\\((" +
    [
      "circle",
      "triangle",
      "rectangle",
      "diamond(?:/square rotated 45 degrees)?",
      "tram",
      "casque",
      "Speed Enforcement Cameras",
      "Fixed(?:/Static)? cameras",
      "Mobile cameras",
      "Red[- ]light cameras",
      "Piste [Cc]yclable",
      "Speed Governor",
      "Feux clignotants jaunes",
      "Zebra Crossing",
      "Rond-point",
      "Feu rouge",
      "Contrôle Technique",
      "Dépassement",
      "Travaux",
      "Sens Unique",
      "No Stopping\\s*/\\s*No Parking",
      "No Stopping",
      "No Parking",
      "Flèche Verte(?: Conditionnelle)?",
      "Arrêt de Bus",
      "Route [Gg]lissante",
      "Poids-Lourds",
      "Blood Alcohol Concentration",
      "Warning",
      "Prohibitory",
      "Mandatory",
      "Information",
      "Octogone(?: itukura)?",
      "priorité à droite",
      "snowflake/ice",
      "camion",
      "légères",
      "phares",
      "code",
      "stop",
      "signaleur",
      "verglas",
      "Ambulance",
      "police\\.gov\\.rw",
      "fines\\.police\\.gov\\.rw[^)]*",
    ].join("|") +
    ")\\)",
  "gi"
);

// Standard Kinyarwanda cardinal counting (used for all compound 10+ trailing digits:
// 22 -> "makumyabiri na kabiri", 125 -> "ijana na makumyabiri na gatanu",
// bare numbers, percentages, and traffic sign codes like "Be gatanu").
const ONES_CARDINAL: Record<number, string> = {
  0: "zeru",
  1: "rimwe",
  2: "kabiri",
  3: "gatatu",
  4: "kane",
  5: "gatanu",
  6: "gatandatu",
  7: "karindwi",
  8: "umunani",
  9: "icyenda",
};

// Class 9/10 noun agreement for standalone 1..9 (metero, santimetero, kilometero, toni…)
const ONES_CLASS9: Record<number, string> = {
  0: "zeru",
  1: "imwe",
  2: "ebiri",
  3: "eshatu",
  4: "enye",
  5: "eshanu",
  6: "esheshatu",
  7: "indwi",
  8: "umunani",
  9: "icyenda",
};

// Class 4 noun agreement for standalone 1..9 (imyaka, iminsi, imitambiko)
const ONES_CLASS4: Record<number, string> = {
  0: "zeru",
  1: "umwe",
  2: "ibiri",
  3: "itatu",
  4: "ine",
  5: "itanu",
  6: "itandatu",
  7: "irindwi",
  8: "umunani",
  9: "icyenda",
};

// Class 6 noun agreement for standalone 1..9 (amezi, amatara)
const ONES_CLASS6: Record<number, string> = {
  0: "zeru",
  1: "rimwe",
  2: "abiri",
  3: "atatu",
  4: "ane",
  5: "atanu",
  6: "atandatu",
  7: "arindwi",
  8: "umunani",
  9: "icyenda",
};

// Class 8 noun agreement for standalone 1..9 (ibinyamitende, ibice, ibihumbi)
const ONES_CLASS8: Record<number, string> = {
  0: "zeru",
  1: "kimwe",
  2: "bibiri",
  3: "bitatu",
  4: "bine",
  5: "bitanu",
  6: "bitandatu",
  7: "birindwi",
  8: "umunani",
  9: "icyenda",
};

type NounAgree = "cardinal" | "class4" | "class6" | "class8" | "class9";

const ONES_BY_AGREE: Record<NounAgree, Record<number, string>> = {
  cardinal: ONES_CARDINAL,
  class4: ONES_CLASS4,
  class6: ONES_CLASS6,
  class8: ONES_CLASS8,
  class9: ONES_CLASS9,
};

const HUNDREDS_WORDS: Record<number, string> = {
  1: "ijana",
  2: "magana abiri",
  3: "magana atatu",
  4: "magana ane",
  5: "magana atanu",
  6: "magana atandatu",
  7: "magana arindwi",
  8: "magana inani",
  9: "magana cyenda",
};

const TENS: Record<number, string> = {
  10: "icumi",
  20: "makumyabiri",
  30: "mirongo itatu",
  40: "mirongo ine",
  50: "mirongo itanu",
  60: "mirongo itandatu",
  70: "mirongo irindwi",
  80: "mirongo inani",
  90: "mirongo cyenda",
};

/** Join prefix + ones digit with proper Kinyarwanda elision ("n'" before umunani/icyenda). */
function joinWithUnit(prefix: string, unit: number, ones: Record<number, string>): string {
  const conj = unit === 8 || unit === 9 ? "n'" : "na ";
  return `${prefix} ${conj}${ones[unit]}`;
}

/**
 * Speak a 0..99 integer in natural Kinyarwanda.
 * Note: compound numbers 11..99 ALWAYS use standard cardinal unit words
 * (e.g. 22 -> "makumyabiri na kabiri", 25 -> "makumyabiri na gatanu"),
 * while noun-class agreement (`agree`) only applies to standalone 0..9.
 */
function intUnder100ToRw(
  n: number,
  agree: NounAgree = "cardinal",
  afterHundred = false
): string {
  if (n < 10) return ONES_BY_AGREE[agree][n] ?? String(n);
  if (n === 10) return afterHundred ? "cumi" : "icumi";
  if (n < 20) {
    return joinWithUnit("cumi", n - 10, ONES_CARDINAL);
  }
  if (n % 10 === 0 && TENS[n]) return TENS[n];
  const tenBase = Math.floor(n / 10) * 10;
  const unit = n % 10;
  const tenWord = TENS[tenBase];
  if (!tenWord) return String(n);
  return joinWithUnit(tenWord, unit, ONES_CARDINAL);
}

/** Speak 0..999 integers in natural Kinyarwanda (e.g. 125 -> "ijana na makumyabiri na gatanu"). */
function intUnder1000ToRw(n: number, agree: NounAgree = "cardinal"): string {
  if (n < 100) return intUnder100ToRw(n, agree, false);
  const h = Math.floor(n / 100);
  const rem = n % 100;
  const hWord = HUNDREDS_WORDS[h] ?? `${h} ijana`;
  if (rem === 0) return hWord;
  const remWord = intUnder100ToRw(rem, "cardinal", true);
  const conj = rem === 8 || rem === 9 ? "n'" : "na ";
  return `${hWord} ${conj}${remWord}`;
}

/** Speak large integers (1,000 .. 999,999) in natural Kinyarwanda. */
function largeIntToRw(n: number): string {
  if (!Number.isFinite(n) || n < 0 || n >= 1_000_000) return String(n);
  if (n < 1000) return intUnder1000ToRw(n, "cardinal");
  const k = Math.floor(n / 1000);
  const rem = n % 1000;
  const kPart =
    k === 1
      ? "igihumbi"
      : `ibihumbi ${intUnder1000ToRw(k, k < 10 ? "class8" : "cardinal")}`;
  if (rem === 0) return kPart;
  const remWord = intUnder1000ToRw(rem, "cardinal");
  const conj = rem === 8 || rem === 9 ? "n'" : "na ";
  return `${kPart} ${conj}${remWord}`;
}

/**
 * Convert a decimal number like "2.50", "3.5", "0.8", "1.25", "0.30"
 * into clear Kinyarwanda words so TTS never pauses on the decimal point.
 */
function decimalToKinyarwanda(
  wholeStr: string,
  fracRaw: string,
  wholeAgree: NounAgree = "class9"
): string {
  const whole = parseInt(wholeStr, 10);
  const wholeWord = whole <= 999 ? intUnder1000ToRw(whole, wholeAgree) : wholeStr;

  // ".5" or ".50" is universally "n'igice" ("and a half") in Kinyarwanda
  if (fracRaw === "5" || fracRaw === "50") {
    return whole === 0 ? "zeru n'igice" : `${wholeWord} n'igice`;
  }

  const fracNum = parseInt(fracRaw, 10);
  if (fracNum === 0) return wholeWord;

  const fracWord =
    fracNum <= 999
      ? intUnder1000ToRw(fracNum, fracNum < 10 ? "class8" : "cardinal")
      : String(fracNum);
  return `${wholeWord} n'ibice ${fracWord}`;
}

const CLASS9_NOUNS = new Set([
  "metero",
  "santimetero",
  "milimetero",
  "kilometero",
  "toni",
  "litiro",
  "garama",
  "miligarama",
]);
const CLASS4_NOUNS = new Set([
  "imyaka",
  "myaka",
  "iminsi",
  "minsi",
  "imitambiko",
  "mitambiko",
  "imiryango",
  "miryango",
]);
const CLASS6_NOUNS = new Set([
  "amezi",
  "mezi",
  "amatara",
  "matara",
  "amafaranga",
  "mafaranga",
  "amapaki",
  "mapaki",
  "amapine",
  "mapine",
]);
const CLASS8_NOUNS = new Set([
  "ibinyamitende",
  "binyamitende",
  "ibice",
  "bice",
  "ibiro",
  "biro",
  "ibinyabiziga",
  "binyabiziga",
]);

/** Determine Kinyarwanda noun-class agreement for a standalone 0..9 digit from its preceding word. */
function inferPrecedingNounAgree(beforeText: string): NounAgree {
  const rawPrev = beforeText.match(/([A-Za-zÀ-ÿ']+)[,\s]*$/)?.[1]?.toLowerCase() ?? "";
  // Strip elided associative/conjunctive prefixes like "w'imyaka", "n'amatara", "n'ibinyamitende"
  const stem = rawPrev.replace(/^[a-z]{1,2}'/, "");
  if (CLASS9_NOUNS.has(stem)) return "class9";
  if (CLASS4_NOUNS.has(stem)) return "class4";
  if (CLASS6_NOUNS.has(stem)) return "class6";
  if (CLASS8_NOUNS.has(stem)) return "class8";
  return "cardinal";
}

/**
 * Clean & normalize any Kinyarwanda exam or explanation string into pure,
 * unambiguous, natural spoken Kinyarwanda.
 */
export function cleanForKinyarwandaSpeech(raw: string): string {
  let s = raw
    // ── 1. Normalize smart/curly apostrophes → plain ASCII so Pindo never 500s ──
    .replace(/[\u2018\u2019\u02BC\u02B9]/g, "'")
    // ── 2. Normalize vulgar fractions that Pindo can't read ──
    .replace(/½/g, "igice kimwe cya kabiri")
    .replace(/¼/g, "igice kimwe cya kane")
    .replace(/¾/g, "ibice bitatu cya kane")
    // Strip markdown headings, bold/italic markers, bullet prefixes, and diagnostic tags
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/^\s*[-*]\s+/gm, "")
    .replace(/\[(?:TARGET|LAW|WRONG|CORRECT|TIP|WARN|INFO)\]\s*/g, "")
    // Specific mixed-language parenthetical phrases from the Rwanda traffic-law bank
    .replace(
      /\(\s*Boulevards\s*\/\s*Dual Carriageway[s]?(?:\s+nk'umuhanda\s+Sonatubes\s*-\s*Gahanga)?\s*\)/gi,
      ", nk'umuhanda wa Sonatubes kugera i Gahanga,"
    )
    .replace(/\(\s*tramway\s*\/\s*gari ya moshi\s*\)/gi, "")
    .replace(/\(\s*\/?\s*\)/g, "")
    .replace(FOREIGN_PAREN_GLOSSES, "")
    // Keep pure Kinyarwanda parentheticals — fold inline with a space, no comma pause
    .replace(/\(([^)]+)\)/g, " $1 ")
    // Harmonize foreign loanwords / acronyms into natural Rwandan phonetics
    .replace(/'BUS ONLY'|"BUS ONLY"|\bBUS ONLY\b/gi, "bisi gusa")
    .replace(/\bpolice\b/gi, "polisi")
    .replace(/\btelephone\b/gi, "telefoni")
    .replace(/\bcameras?\b/gi, "kamera")
    .replace(/\bBluetooth\b/gi, "bulutufi")
    .replace(/\bcyangwa Hands-free\b/gi, "")
    .replace(/\bHands-free\b/gi, "udafata telefoni")
    .replace(/\bloud\s*speaker\b/gi, "sipika")
    .replace(/\bSMS\b/g, "esemese")
    .replace(/\bSTOP\b/g, "sitopu")
    .replace(/\bIBURYO\b/g, "iburyo")
    .replace(/\bIBUMOSO\b/g, "ibumoso")
    .replace(/\bSpeed Governor\b/gi, "akuma kagabanya umuvuduko")
    .replace(/\bPiste\s+cyclable\b/gi, "inzira y'amagare")
    .replace(/\brond-point\b/gi, "amasangano azunguruka")
    .replace(/\bcasque\b/gi, "ingofero y'abamotari")
    // Expand traffic/law acronyms Pindo cannot pronounce
    .replace(/\bBAC\b/g, "umubare w'inzoga mu maraso")
    .replace(/\bPWD\b/gi, "abantu bafite ubumuga")
    .replace(/\bPKT\b/gi, "intambike")
    .replace(/\bRNP\b/gi, "polisi y'igihugu")
    .replace(/\bRIB\b/gi, "ubiro bushinzwe iperereza")
    .replace(/\bRMB\b/gi, "ubuyobozi bw'imihanda")
    // Speak standalone option references inside answers clearly ("A na B" -> "A na Be")
    .replace(/\bB\b/g, "Be")
    .replace(/\bC\b/g, "Se")
    .replace(/\bD\b/g, "De")
    // Normalize quotes
    .replace(/[“”"]/g, " ");

  // Remove thousands separators inside numbers ("25,000" -> "25000", "1,000,000" -> "1000000")
  s = s.replace(/(\d),(\d{3})\b/g, "$1$2");
  s = s.replace(/(\d),(\d{3})\b/g, "$1$2");

  // Numeric ranges ("80–100 km/h", "25000–50000 Frw") -> "kugeza ku"
  s = s.replace(/(\d+(?:\.\d+)?)\s*[–—-]\s*(\d+(?:\.\d+)?)/g, "$1 kugeza ku $2");

  // Legal citations and dates ("No 85/01", "02/09/2002") -> pure Kinyarwanda
  s = s
    .replace(/\bNo\.?\s*(\d+)/g, "nomero $1")
    .replace(/\b(\d{2})\/(\d{2})\/(\d{4})\b/g, "$1 mu kwezi kwa $2 umwaka wa $3")
    .replace(/\b(\d+)\/(\d+)\b/g, "$1 kuri $2");

  // Normalize dashes — use a space rather than a comma so Pindo doesn't pause long
  s = s.replace(/[–—]/g, " ").replace(/\s+-\s+/g, " ");

  // Comparison symbols before numbers
  s = s
    .replace(/>=\s*(\d+)/g, "guhera kuri $1")
    .replace(/<=\s*(\d+)/g, "munsi cyangwa bingana na $1")
    .replace(/>\s*(\d+)/g, "birenze $1")
    .replace(/<\s*(\d+)/g, "munsi ya $1");

  // Expand units placed BEFORE the number ("km 20", "kg 750", "m 2.50", "cm 30")
  s = s
    .replace(/\bkm\s*(\d+(?:\.\d+)?)\b/gi, "kilometero $1")
    .replace(/\bkg\s*(\d+(?:\.\d+)?)\b/gi, "ibiro $1")
    .replace(/\bm\s*(\d+(?:\.\d+)?)\b/gi, "metero $1")
    .replace(/\bcm\s*(\d+(?:\.\d+)?)\b/gi, "santimetero $1")
    .replace(/\bmm\s*(\d+(?:\.\d+)?)\b/gi, "milimetero $1");

  // Expand units placed AFTER the number (also bare km/h, mg/l without leading digit)
  s = s
    .replace(/(\d+(?:\.\d+)?)\s*km\/h\b/gi, "$1 kilometero ku isaha")
    .replace(/\bkm\/h\b/gi, "kilometero ku isaha")
    .replace(/(\d+(?:\.\d+)?)\s*mg\/l\b/gi, "miligarama $1 kuri litiro")
    .replace(/\bmg\/l\b/gi, "miligarama ku litiro")
    .replace(/(\d+(?:\.\d+)?)\s*g\/l\b/gi, "garama $1 kuri litiro")
    .replace(/\bg\/l\b/gi, "garama ku litiro")
    .replace(/(\d+(?:\.\d+)?)\s*%/g, "$1 ku ijana")
    .replace(/(\d+(?:\.\d+)?)\s*Frw\b/gi, "amafaranga $1")
    .replace(/(\d+(?:\.\d+)?)\s*kg\b/gi, "ibiro $1")
    .replace(/(\d+(?:\.\d+)?)\s*cm\b/gi, "santimetero $1")
    .replace(/(\d+(?:\.\d+)?)\s*mm\b/gi, "milimetero $1")
    .replace(/(\d+(?:\.\d+)?)\s*km\b/gi, "kilometero $1")
    .replace(/(\d+(?:\.\d+)?)\s*m\b/gi, "metero $1")
    .replace(/(\d+(?:\.\d+)?)\s*t\b/gi, "toni $1");

  // Convert decimals ("2.50", "3.5", "0.8") to spoken Kinyarwanda words
  s = s.replace(/\b(\d+)\.(\d+)\b/g, (_, whole, frac) =>
    decimalToKinyarwanda(whole, frac)
  );

  // Fix unit-words directly concatenated with digits (e.g., "metero50" → "metero 50",
  // "Metero100" → "Metero 100"). Since both letters and digits are \w chars, \b won't
  // fire between them — so we use a letter→digit transition lookahead instead.
  s = s.replace(
    /(metero|kilometero|santimetero|milimetero|ibiro|toni|amafaranga|miligarama|garama|litiro)(\d)/gi,
    "$1 $2"
  );

  // Fix sign-code alphanumeric clusters like "A19", "Be5", "Se22a", "De1a" that survive
  // the letter-substitution step. After B→Be/C→Se the word boundary \b won't match
  // between the vowel and the digit, so we insert a space here before the integer
  // converter runs.  "Be5" → "Be 5", "A19" → "A 19", "Se22a" → "Se 22 a".
  s = s.replace(/\b([A-Za-z]{1,4})(\d+)([a-z]?)\b/g, (_, alpha, num, suffix) =>
    suffix ? `${alpha} ${num} ${suffix}` : `${alpha} ${num}`
  );
  s = s.replace(/\s+/g, " ");

  // Convert ALL remaining standalone integers to Kinyarwanda words so Pindo never
  // stumbles on bare digits. 1-digit: infer noun-class agreement from preceding noun
  // (metero 2 → ebiri, amezi 2 → abiri, imyaka 7 → irindwi, 5% → gatanu ku ijana).
  // 2-3 digit: intUnder1000ToRw (compound trailing digits always cardinal). 4-6 digit: largeIntToRw.
  s = s.replace(/\b(\d+)\b/g, (_, digits, offset: number, fullStr: string) => {
    const n = parseInt(digits, 10);
    if (!Number.isFinite(n) || n < 0) return digits;
    if (n < 10) {
      const agree = inferPrecedingNounAgree(fullStr.slice(0, offset));
      return intUnder100ToRw(n, agree);
    }
    if (n < 1000) return intUnder1000ToRw(n, "cardinal");
    return largeIntToRw(n);
  });

  // Remaining slashes between words -> "cyangwa"
  s = s.replace(/\s*\/\s*/g, " cyangwa ");

  // Collapse extra commas, newlines & whitespace cleanly.
  // Remove prose commas so Pindo doesn't stall mid-sentence, while keeping brief
  // separators after option-intro letters ("A, ", "Be, ", "Se, ", "De, ").
  s = s
    .replace(/\n+/g, ". ")
    .replace(/,\s*,+/g, ",")
    .replace(/,\s*\./g, ".")
    .replace(/\.\s*,/g, ".")
    .replace(/(^|\s)(A|Be|Se|De),\s+/g, "$1$2\u0000 ")
    .replace(/,\s*/g, " ")
    .replace(/\u0000/g, ",")
    .replace(/\s+([.,?!;:])/g, "$1")
    .replace(/([.,?!;:])([^\s])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();

  return s;
}

/**
 * Phonetically unambiguous Kinyarwanda option letters.
 * "Hitamo." is spoken ONCE after the question, then each option is introduced
 * with just its letter abbreviation: "A, [text]. Be, [text]. Se, [text]. De, [text]."
 * This is the professional radio/announcer style and avoids repetitive "Hitamo rya".
 */
const RW_OPTION_LETTERS: Record<string, string> = {
  a: "A",
  b: "Be",
  c: "Se",
  d: "De",
};

/** Split a long text block into <= maxLen chunks cleanly without leaving tiny speaker-breaking tails. */
export function splitLongChunk(text: string, maxLen = 340): string[] {
  if (text.length <= maxLen) return [text];
  const parts: string[] = [];
  let rest = text;

  while (rest.length > maxLen) {
    // Target a balanced cut if remaining text fits in two chunks so we never create
    // a tiny <75-char orphan tail where Pindo loses reference-speaker conditioning.
    const targetEnd =
      rest.length <= maxLen * 1.7 ? Math.ceil(rest.length * 0.55) : maxLen;
    const slice = rest.slice(0, Math.min(maxLen, targetEnd + 40));
    let cut = Math.max(
      slice.lastIndexOf(". "),
      slice.lastIndexOf("? "),
      slice.lastIndexOf("! "),
      slice.lastIndexOf("; "),
      slice.lastIndexOf(": ")
    );
    if (cut < Math.floor(slice.length * 0.35)) {
      cut = slice.lastIndexOf(" ");
    }
    if (cut < 20) cut = Math.min(maxLen, slice.length);
    else cut += 1;
    const head = rest.slice(0, cut).trim();
    if (head) parts.push(head);
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

/**
 * Turn a quiz question + its options into clean, natural speech segments
 * plus the exact boundary index where the question ends and options begin.
 *
 * Option format (professional, concise):
 *   "Hitamo. A, [text]. Be, [text]. Se, [text]. De, [text]."
 * — "Hitamo." is spoken ONCE, then each letter+text in one flowing sentence.
 * — All 4 options are packed into ONE Pindo API call when total ≤ 380 chars.
 *   If longer, the first pair gets "Hitamo. A, ... Be, ..." and the second
 *   pair "Se, ... De, ..." — still far fewer API calls than the old per-option format.
 */
export function buildQuestionSpeechPlan(
  q: SpeechQuestion
): SpeechSegmentsResult {
  const cleanQ = cleanForKinyarwandaSpeech(q.text);
  const qSegments = splitLongChunk(cleanQ, 340).filter(Boolean);

  // Build each option line as "Letter, text."
  const optLines = q.options.map((opt) => {
    const k = opt.key.toLowerCase();
    const letter = RW_OPTION_LETTERS[k] ?? k.toUpperCase();
    const cleanOpt = cleanForKinyarwandaSpeech(opt.text).replace(/[.?]+$/, "");
    return `${letter}, ${cleanOpt}.`;
  });

  // Try packing all 4 options into ONE segment with a single "Hitamo." intro.
  const allOptsText = `Hitamo. ${optLines.join(" ")}`;
  let optionSegments: string[];

  if (allOptsText.length <= 380) {
    // Best case: entire options block is one seamless API call.
    optionSegments = [allOptsText];
  } else {
    // Split: first segment = "Hitamo. A, ... Be, ..."
    //        second segment = "Se, ... De, ..."
    const ab = `Hitamo. ${optLines.slice(0, 2).join(" ")}`;
    const cd = optLines.slice(2).join(" ");
    if (ab.length <= 380 && cd.length <= 380) {
      optionSegments = [ab, cd];
    } else {
      // Edge case: individual option text is extremely long — split further.
      optionSegments = [
        ...splitLongChunk(ab, 380),
        ...splitLongChunk(cd, 380),
      ];
    }
  }

  const cleanOptions = optionSegments.filter(Boolean);

  // When the stem is short (<65 chars), Pindo voice-conditioning can drift from the
  // reference audio clip due to too little phonetic context. Fuse short stems into
  // the first options segment whenever the combined text fits cleanly under MAX_CHARS.
  const SHORT_STEM_THRESHOLD = 65;
  if (
    qSegments.length === 1 &&
    cleanQ.length < SHORT_STEM_THRESHOLD &&
    cleanOptions.length > 0 &&
    cleanQ.length + 1 + cleanOptions[0].length <= 420
  ) {
    const fusedStem = cleanQ.replace(/:$/, ".");
    cleanOptions[0] = `${fusedStem} ${cleanOptions[0]}`;
    return {
      segments: cleanOptions,
      questionSegmentCount: 0,
    };
  }

  return {
    segments: [...qSegments, ...cleanOptions],
    questionSegmentCount: qSegments.length,
  };
}

/** Backward-compatible helper returning flat segment list for a question. */
export function buildQuestionSpeechSegments(q: SpeechQuestion): string[] {
  return buildQuestionSpeechPlan(q).segments;
}

/** Normalize an explanation/instruction markdown block into natural Kinyarwanda speech chunks. */
export function buildExplanationSpeechSegments(text: string): string[] {
  const clean = cleanForKinyarwandaSpeech(text);
  if (!clean) return [];
  return splitLongChunk(clean, 300).filter(Boolean);
}
