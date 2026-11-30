/**
 * GET /api/tts/warmup
 *
 * Fire-and-forget endpoint that pre-warms the Pindo TTS connection so the
 * FIRST real question plays immediately instead of waiting 20-30 s for the
 * serverless function + Pindo API to cold-start.
 *
 * Called automatically when the exam page mounts (before the user clicks the
 * speaker button), so by the time they enable the reader, Pindo is already warm.
 * Returns 200 immediately — the actual Pindo ping runs in the background.
 */

import { NextResponse } from "next/server";
import { generatePindoAudioUrl } from "@/lib/pindo-tts";
import { RW_REFERENCE_VOICE_WAV_B64 } from "@/lib/rw-reference-voice";

export const maxDuration = 30;

// A tiny, common Kinyarwanda phrase — short enough to synthesise in <2 s
// but long enough for Pindo to properly warm the voice model.
const WARMUP_TEXT = "Muraho. Witeguye gutangira ikizamini.";

export async function GET() {
  // Await the Pindo warmup inside this handler so serverless platforms (Vercel)
  // don't freeze/kill the outgoing warmup fetch before it finishes.
  // Clients call /api/tts/warmup fire-and-forget on mount, so UI is never blocked.
  let warmed = false;
  try {
    const url = await generatePindoAudioUrl({
      text: WARMUP_TEXT,
      rate: 0.9,
      referenceAudioB64: RW_REFERENCE_VOICE_WAV_B64,
      timeoutMs: 18000,
      maxAttempts: 2,
    });
    if (url) {
      await fetch(url, { signal: AbortSignal.timeout(8000) });
      warmed = true;
    }
  } catch {
    // Warmup is best-effort — silent failure is fine
  }

  return NextResponse.json(
    { ok: true, warmed },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
