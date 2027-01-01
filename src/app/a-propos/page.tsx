import type { Metadata } from "next";
import Link from "next/link";
import { InfoShell } from "@/components/seo/InfoShell";

export const metadata: Metadata = {
  title: "À propos du poste d'analyse",
  description:
    "Découvrez Météo Orpin : objectif du poste d'analyse météorologique, données ouvertes Open-Meteo, indicateurs suivis, limites et FAQ.",
  alternates: { canonical: "/a-propos" },
};

export default function AboutPage() {
  return (
    <InfoShell>
      <article className="space-y-8">
        <header>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-cyan-300">À propos</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground">
            Météo Orpin, un poste d&apos;analyse météorologique ouvert
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Météo Orpin aide à lire le temps au-delà du simple bulletin : il rassemble
            des séries historiques, des prévisions et des indicateurs statistiques
            dans une interface unique, à partir des données ouvertes Open-Meteo.
            L&apos;objectif est de rendre les tendances locales compréhensibles et
            vérifiables, sans masquer les limites des données.
          </p>
        </header>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">Ce que permet l&apos;outil</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
            <li>Consulter les conditions actuelles et les prévisions à 10 jours pour une ville donnée.</li>
            <li>Explorer des séries historiques sur plusieurs périodes et comparer plusieurs années.</li>
            <li>Calculer des statistiques descriptives : températures, précipitations, vent, humidité, pression.</li>
            <li>Visualiser la qualité de l&apos;air, la cartographie et les anomalies statistiques détectées.</li>
            <li>Exporter des rapports pour conserver ou partager une analyse.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">Sources et transparence</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Les données proviennent d&apos;Open-Meteo. Météo Orpin ne fabrique aucune
            valeur : lorsque qu&apos;une donnée est indisponible pour une ville ou une
            période, l&apos;interface l&apos;indique. Les calculs et les seuils
            d&apos;anomalie sont décrits dans la page{" "}
            <Link href="/methodologie" className="text-cyan-300 underline decoration-cyan-500/40 underline-offset-2 hover:text-cyan-200">
              méthodologie et sources des données
            </Link>.
          </p>
        </section>

        <section id="faq" className="space-y-4 scroll-mt-8">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">Questions fréquentes</h2>
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Météo Orpin est-il un service de prévision officiel ?</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Non. C&apos;est un outil d&apos;analyse et de visualisation construit
                au-dessus des données ouvertes Open-Meteo. Pour des décisions
                critiques, référez-vous toujours aux organismes météorologiques
                officiels.
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Faut-il créer un compte ?</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Non. L&apos;analyse est accessible directement depuis la page d&apos;accueil ;
                les préférences et analyses récentes sont conservées localement dans le
                navigateur.
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Pourquoi les valeurs historiques peuvent-elles différer d&apos;une source à l&apos;autre ?</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Les modèles de réanalyse et les stations locales n&apos;ont pas la même
                résolution ni la même méthode d&apos;assimilation. Météo Orpin affiche
                ce que fournit la source pour la période demandée, sans extrapolation.
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Comment lancer une analyse ?</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Revenez à{" "}
                <Link href="/" className="text-cyan-300 underline decoration-cyan-500/40 underline-offset-2 hover:text-cyan-200">
                  l&apos;analyse météorologique
                </Link>{" "}
                et renseignez une ville ainsi qu&apos;une période dans la barre supérieure.
              </p>
            </div>
          </div>
        </section>
      </article>
    </InfoShell>
  );
}
