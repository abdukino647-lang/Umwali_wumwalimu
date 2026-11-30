/**
 * GET /api/tts/warmup
 *
 * Lightweight fire-and-forget endpoint that wakes the serverless function and
 * Pindo connection before the user clicks "Ijwi: Fungura", without burning
 * synthesis quota on random questions or competing with live Q1 synthesis.
 */

import { NextResponse } from "next/server";
import { generatePindoAudioUrl } from "@/lib/pindo-tts";
import { RW_REFERENCE_VOICE_WAV_B64 } from "@/lib/rw-reference-voice";

export const maxDuration = 15;

const WARMUP_TEXT = "Muraho.";

export async function GET() {
  let warmed = false;
  try {
    const url = await generatePindoAudioUrl({
      text: WARMUP_TEXT,
      rate: 0.9,
      referenceAudioB64: RW_REFERENCE_VOICE_WAV_B64,
      timeoutMs: 8000,
      maxAttempts: 1,
    });
    if (url) {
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
