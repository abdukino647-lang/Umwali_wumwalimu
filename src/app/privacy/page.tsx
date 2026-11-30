import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Amategeko Agenga Ubuzima Bwite | Amategeko y'Umuhanda",
  description:
    "Politiki yo kurinda amakuru y'abakoresha porogaramu ya Amategeko y'Umuhanda (Privacy Policy).",
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-slate-950 px-4 py-12 text-slate-100">
      <div className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-white/10 bg-slate-900/70 p-6 sm:p-10">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
          <h1 className="text-2xl font-bold text-white sm:text-3xl">
            Politiki yo Kurinda Amakuru (Privacy Policy)
          </h1>
          <Link
            href="/"
            className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-1.5 text-sm font-medium text-cyan-200 hover:bg-cyan-500/20"
          >
            Subira Ahabanza
          </Link>
        </div>

        <p className="text-sm text-slate-300">
          Amategeko y&apos;Umuhanda yubaha ubuzima bwite bw&apos;abiga bose. Iyi politiki
          isobanura amakuru dukusanya, uko tuyakoresha, n&apos;uko uyagenzura.
        </p>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-cyan-200">
            1. Amakuru dukusanya (Data Collected)
          </h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-300">
            <li>
              <strong>Amakuru ya konti:</strong> Izina na imeri (email) utanga igihe
              wiyandikisha cyangwa winjira muri konti yawe.
            </li>
            <li>
              <strong>Amakuru y&apos;amasomo n&apos;ibizamini:</strong> Amanota wabonye,
              ibibazo wasubije, n&apos;ibyangombwa (certificates) watsindiye kugira ngo
              ubone aho ugeze wiga.
            </li>
            <li>
              <strong>Ijwi n&apos;ubufasha bwa AI:</strong> Ibibazo usabye ko bisomwa
              cyangwa bisobanurwa byoherezwa ku buryo butekanye kugira ngo bigusomerwe mu
              Kinyarwanda. Ntitubika amajwi yawe bwite.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-cyan-200">
            2. Uko dukoresha amakuru (How We Use Data)
          </h2>
          <p className="text-sm text-slate-300">
            Amakuru yawe akoreshwa gusa mu gucunga konti yawe, kugaragaza amanota
            n&apos;iterambere ryawe mu masomo, no kohereza ubutumwa bwo guhindura ijambo
            ry&apos;ibanga igihe ubusabye. Ntitugurisha cyangwa ngo duhe abandi amakuru
            yawe bwite.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-cyan-200">
            3. Umutekano no gusiba amakuru (Security &amp; Account Deletion)
          </h2>
          <p className="text-sm text-slate-300">
            Amagambo y&apos;ibanga abikwa mu buryo bw&apos;ibanga (hashed). Ushobora
            gusaba gusiba konti yawe n&apos;amakuru ayijyanye igihe cyose ubinyujije mu
            butumwa bwo muri porogaramu (WhatsApp support) cyangwa ukatwandikira.
          </p>
        </section>
      </div>
    </main>
  );
}
