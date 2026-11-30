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
    const token = process.env.PINDO_API_TOKEN;
    const endpoint = token
      ? "https://api.pindo.io/ai/tts/rw"
      : "https://api.pindo.io/ai/tts/rw/public";

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };

    const res = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        text: WARMUP_TEXT,
        ...(token ? { lang: "rw" } : {}),
        speech_rate: 0.9,
        audio: RW_REFERENCE_VOICE_WAV_B64,
      }),
      signal: AbortSignal.timeout(22000),
    });

    if (res.ok) {
      const json = (await res.json()) as {
        data?: { generated_audio_url?: string };
      };
      const url = json?.data?.generated_audio_url;
      if (url && url.startsWith("https://")) {
        await fetch(url, { signal: AbortSignal.timeout(8000) });
      }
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
