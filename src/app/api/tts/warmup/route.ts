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
  // Respond immediately so the browser isn't blocked
  const response = NextResponse.json({ ok: true }, { status: 200 });

  // Ping Pindo in background (don't await — fire and forget)
  void (async () => {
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
        signal: AbortSignal.timeout(25000),
      });

      if (res.ok) {
        // Drain the response so the connection is fully established
        const json = await res.json() as { data?: { generated_audio_url?: string } };
        const url = json?.data?.generated_audio_url;
        if (url) {
          // Also warm the audio CDN link
          await fetch(url, { signal: AbortSignal.timeout(8000) });
        }
      }
    } catch {
      // Warmup is best-effort — silent failure is fine
    }
  })();

  return response;
}
