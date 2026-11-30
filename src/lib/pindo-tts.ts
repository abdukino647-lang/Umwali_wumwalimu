/**
 * Shared Pindo VoiceAI client with automatic 2-tier Pindo fallback:
 *   1. Authenticated (`https://api.pindo.io/ai/tts/rw`) when PINDO_API_TOKEN is set.
 *   2. Free public (`https://api.pindo.io/ai/tts/rw/public`) automatically if the
 *      token is missing, expired, out of credits (401/402/403), or exhausted.
 *
 * Keeping both Pindo tiers in one helper ensures TTS synthesis and warmup share
 * identical cooldown state and keep the exact same Kinyarwanda speaker at $0
 * even after a token's free trial ends.
 */

const PINDO_AUTH_URL = "https://api.pindo.io/ai/tts/rw";
const PINDO_PUBLIC_URL = "https://api.pindo.io/ai/tts/rw/public";
const TOKEN_COOLDOWN_MS = 15 * 60 * 1000;

let tokenCooldownUntil = 0;

/** Reset cooldown (primarily for testing). */
export function resetPindoTokenCooldown(): void {
  tokenCooldownUntil = 0;
}

interface CallPindoOptions {
  text: string;
  rate: number;
  referenceAudioB64: string;
  timeoutMs?: number;
  maxAttempts?: number;
}

async function fetchPindoEndpoint(
  endpoint: string,
  token: string | undefined,
  { text, rate, referenceAudioB64, timeoutMs = 12000, maxAttempts = 3 }: CallPindoOptions
): Promise<{ audioUrl: string | null; tokenRejected: boolean }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  // Reference audio is ALWAYS sent so output stays anchored to our chosen speaker.
  const payload = JSON.stringify({
    text,
    ...(token ? { lang: "rw" } : {}),
    speech_rate: rate,
    audio: referenceAudioB64,
  });

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body: payload,
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!res.ok) {
        // These codes on the authenticated endpoint all mean "token unusable":
        //   401 = invalid/expired token
        //   402 = payment required (free trial ended)
        //   403 = forbidden / revoked
        //   409 = Insufficient balance (Pindo-specific "out of credits")
        // Stop immediately — fall back to /public which keeps the same voice for free.
        if (token && (res.status === 401 || res.status === 402 || res.status === 403 || res.status === 409)) {
          return { audioUrl: null, tokenRejected: true };
        }

        // Never retry HTTP 400 — indicates a text issue, not transient load.
        const isRetryable =
          res.status === 429 || (res.status >= 500 && res.status < 600);
        if (isRetryable && attempt < maxAttempts - 1) {
          const retryAfterSec = Number(res.headers.get("retry-after") ?? "");
          const backoffMs =
            Number.isFinite(retryAfterSec) && retryAfterSec > 0
              ? Math.min(2000, retryAfterSec * 1000)
              : attempt === 0
              ? 450
              : 950;
          await new Promise((r) => setTimeout(r, backoffMs));
          continue;
        }
        return { audioUrl: null, tokenRejected: false };
      }

      const json = (await res.json()) as {
        data?: { generated_audio_url?: string };
      };
      const audioUrl = json?.data?.generated_audio_url;
      if (!audioUrl || !audioUrl.startsWith("https://")) {
        return { audioUrl: null, tokenRejected: false };
      }
      return { audioUrl, tokenRejected: false };
    } catch {
      if (attempt < maxAttempts - 1) {
        await new Promise((r) => setTimeout(r, attempt === 0 ? 450 : 950));
        continue;
      }
      return { audioUrl: null, tokenRejected: false };
    }
  }

  return { audioUrl: null, tokenRejected: false };
}

/**
 * Request a synthesized WAV URL from Pindo.
 * Tries the authenticated endpoint first when `PINDO_API_TOKEN` is active;
 * automatically falls back to `/public` if the token is rejected or fails.
 */
export async function generatePindoAudioUrl(
  options: CallPindoOptions
): Promise<string | null> {
  const token = process.env.PINDO_API_TOKEN?.trim() || undefined;
  const now = Date.now();

  if (token && now >= tokenCooldownUntil) {
    // Keep auth timeout/retries tight so token failures still fall back quickly
    // to /public (and HF if needed) well inside maxDuration=30s.
    const authResult = await fetchPindoEndpoint(PINDO_AUTH_URL, token, {
      ...options,
      timeoutMs: Math.min(options.timeoutMs ?? 12000, 8000),
      maxAttempts: 2,
    });
    if (authResult.audioUrl) return authResult.audioUrl;

    if (authResult.tokenRejected) {
      // Remember rejection briefly so subsequent requests hit /public directly.
      tokenCooldownUntil = Date.now() + TOKEN_COOLDOWN_MS;
    }
  }

  // Tier 2: free public endpoint (either no token configured, or token failed/expired).
  const pubResult = await fetchPindoEndpoint(PINDO_PUBLIC_URL, undefined, {
    ...options,
    maxAttempts: token ? 2 : options.maxAttempts ?? 3,
  });
  return pubResult.audioUrl;
}
