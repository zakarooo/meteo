import Link from "next/link";

/**
 * Contenu éditorial rendu côté serveur sur la page d'accueil.
 * Il donne un H1 unique, du texte exploitable par les moteurs de recherche et
 * des liens internes vers les pages d'information, sans modifier l'application.
 */
export function SeoIntro() {
  return (
    <section
      aria-labelledby="meteo-orpin-titre"
      className="mb-4 rounded-lg border border-border bg-card px-4 py-3.5"
    >
      <h1
        id="meteo-orpin-titre"
        className="text-base font-semibold tracking-tight text-foreground"
      >
        Météo Orpin — analyse météorologique, historique et prévisions
      </h1>
      <p className="mt-1.5 max-w-4xl text-xs leading-relaxed text-muted-foreground">
        Météo Orpin est un poste d&apos;analyse météorologique fondé sur les données
        ouvertes Open-Meteo. Il réunit les séries historiques, les statistiques
        descriptives, les prévisions à 10 jours, la qualité de l&apos;air, la
        cartographie, la détection d&apos;anomalies et des rapports exportables.
        Choisissez une ville et une période dans la barre supérieure pour lancer une
        analyse, comparer plusieurs années et observer les tendances climatiques
        locales. Les calculs sont réalisés à partir des données chargées : aucune
        valeur n&apos;est simulée et les limites sont expliquées dans la méthodologie.
      </p>
      <nav
        aria-label="Ressources Météo Orpin"
        className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-cyan-300"
      >
        <Link href="/a-propos" className="underline decoration-cyan-500/40 underline-offset-2 hover:text-cyan-200">
          À propos de Météo Orpin
        </Link>
        <Link href="/methodologie" className="underline decoration-cyan-500/40 underline-offset-2 hover:text-cyan-200">
          Méthodologie et sources des données
        </Link>
        <Link href="/a-propos#faq" className="underline decoration-cyan-500/40 underline-offset-2 hover:text-cyan-200">
          Questions fréquentes
        </Link>
        <Link href="/methodologie#limites" className="underline decoration-cyan-500/40 underline-offset-2 hover:text-cyan-200">
          Limites d&apos;interprétation
        </Link>
      </nav>
    </section>
  );
}
