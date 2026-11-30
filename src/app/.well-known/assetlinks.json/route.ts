import { NextResponse } from "next/server";

/**
 * Serves Google Digital Asset Links for Android Trusted Web Activity (TWA).
 * Configure `ANDROID_PACKAGE_NAME` (default: rw.amategeko.app) and
 * `ANDROID_SHA256_FINGERPRINTS` (comma-separated SHA-256 cert fingerprints)
 * in Vercel environment variables so the Play Store app opens fullscreen
 * without showing the browser URL bar.
 */
export async function GET() {
  const packageName =
    process.env.ANDROID_PACKAGE_NAME?.trim() || "rw.amategeko.app";
  const fingerprints = (process.env.ANDROID_SHA256_FINGERPRINTS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return NextResponse.json(
    [
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: packageName,
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ],
    {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=3600",
      },
    }
  );
}
