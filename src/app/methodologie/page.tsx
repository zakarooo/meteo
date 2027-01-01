import type { Metadata } from "next";
import Link from "next/link";
import { InfoShell } from "@/components/seo/InfoShell";

export const metadata: Metadata = {
  title: "Méthodologie & sources",
  description:
    "Méthodologie de Météo Orpin : sources Open-Meteo, statistiques descriptives, prévisions, anomalies, qualité de l'air et limites d'interprétation.",
  alternates: { canonical: "/methodologie" },
};

export default function MethodologyPage() {
  return (
    <InfoShell>
      <article className="space-y-8">
        <header>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-cyan-300">Méthodologie</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
            Sources, calculs et limites des données
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Cette page décrit comment Météo Orpin construit ses analyses. Les valeurs
            affichées proviennent uniquement des données chargées depuis Open-Meteo et
            des calculs réalisés côté client ou serveur à partir de ces données.
          </p>
        </header>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">Sources de données</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Les séries historiques, les prévisions à 10 jours, les conditions actuelles
            et les données de qualité de l&apos;air sont fournies par les API ouvertes
            Open-Meteo. La ville est convertie en coordonnées par le service de
            géocodage associé. Les erreurs réseau ou les données manquantes sont
            signalées à l&apos;utilisateur et ne sont pas remplacées par des valeurs
            estimées.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">Indicateurs et anomalies</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Les statistiques descriptives (minimum, maximum, moyenne, cumuls) sont
            calculées sur la période et la ville sélectionnées. Les prévisions sont
            présentées telles qu&apos;issues du modèle, sans correction manuelle. Les
            anomalies mettent en évidence des écarts par rapport à une référence
            historique ; elles décrivent un signal statistique et ne constituent pas
            une prévision d&apos;événement.
          </p>
        </section>

        <section id="limites" className="scroll-mt-8 space-y-3">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">Limites d&apos;interprétation</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
            <li>Une prévision météorologique reste probabiliste et peut évoluer entre deux actualisations.</li>
            <li>Les données de réanalyse peuvent différer des mesures d&apos;une station locale.</li>
            <li>La disponibilité et la précision dépendent du fournisseur Open-Meteo et de la localisation demandée.</li>
            <li>Les rapports exportés reflètent l&apos;état des données au moment de l&apos;analyse.</li>
          </ul>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Pour en savoir plus sur l&apos;outil et ses cas d&apos;usage, consultez la page{" "}
            <Link href="/a-propos" className="text-cyan-300 underline decoration-cyan-500/40 underline-offset-2 hover:text-cyan-200">
              à propos de Météo Orpin
            </Link>{" "}
            ou revenez à{" "}
            <Link href="/" className="text-cyan-300 underline decoration-cyan-500/40 underline-offset-2 hover:text-cyan-200">
              l&apos;analyse météorologique
            </Link>.
          </p>
        </section>
      </article>
    </InfoShell>
  );
}
