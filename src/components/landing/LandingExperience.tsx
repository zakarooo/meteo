"use client";

import { motion } from "framer-motion";
import { ArrowDown, CloudSun, Database, Activity, FileText } from "lucide-react";
import PinnedHeadline from "@/components/scroll/PinnedHeadline";
import { RevealSection } from "@/components/scroll/RevealSection";

const fadeUp = {
  initial: { opacity: 0, y: 28, filter: "blur(8px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)" },
};

const features = [
  {
    icon: Database,
    title: "Données historiques",
    description:
      "Des décennies d'archives météorologiques, structurées et interrogables à la seconde.",
  },
  {
    icon: CloudSun,
    title: "Prévisions avancées",
    description:
      "Modèles probabilistes multi-sources pour anticiper chaque variation du ciel.",
  },
  {
    icon: Activity,
    title: "Fan charts de confiance",
    description:
      "La certitude de chaque prévision, visualisée avec une honnêteté radicale.",
  },
  {
    icon: FileText,
    title: "Rapports instantanés",
    description:
      "Générez des analyses météorologiques professionnelles en un clic.",
  },
];

export default function LandingExperience() {
  return (
    <div className="relative overflow-x-clip">
      <section className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <motion.div
          {...fadeUp}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.05 }}
        >
          <span className="glass-panel inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium tracking-wide text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shadow-[0_0_12px_2px_rgba(56,189,248,0.6)]" />
            Data Sense Pro — Analyse météorologique
          </span>
        </motion.div>

        <motion.h1
          {...fadeUp}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
          className="mt-10 max-w-5xl text-[clamp(2.75rem,9vw,7.5rem)] font-semibold leading-[0.95] tracking-[-0.045em]"
        >
          <span className="block bg-gradient-to-br from-foreground via-foreground/75 to-foreground/25 bg-clip-text text-transparent">
            Comprendre le ciel,
          </span>
          <span className="block bg-gradient-to-r from-sky-400 via-cyan-300 to-cyan-100 bg-clip-text text-transparent">
            maîtriser les données.
          </span>
        </motion.h1>

        <motion.p
          {...fadeUp}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
          className="mt-8 max-w-xl text-base text-muted-foreground md:text-lg"
        >
          Une plateforme d'analyse météorologique taillée pour la data science :
          données historiques, prévisions avancées et rapports générés
          intelligemment.
        </motion.p>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.9, duration: 0.8 }}
          className="pointer-events-none absolute bottom-10 flex flex-col items-center gap-3 text-muted-foreground"
        >
          <span className="text-[11px] uppercase tracking-[0.4em]">
            Défiler
          </span>
          <motion.div
            animate={{ y: [0, 8, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          >
            <ArrowDown className="h-4 w-4" />
          </motion.div>
        </motion.div>
      </section>

      <PinnedHeadline />

      <section className="mx-auto max-w-6xl px-6 py-32 md:py-40">
        <RevealSection className="max-w-2xl">
          <p className="text-xs font-medium uppercase tracking-[0.5em] text-sky-400">
            Capacités
          </p>
          <h2 className="mt-4 text-[clamp(2rem,5vw,4rem)] font-semibold leading-[1.02] tracking-[-0.035em]">
            Une plateforme, quatre superpouvoirs.
          </h2>
        </RevealSection>

        <div className="mt-16 grid gap-6 sm:grid-cols-2">
          {features.map((feature, i) => (
            <RevealSection key={feature.title} className="h-full">
              <div className="glass-panel group h-full p-8 transition-transform duration-500 hover:-translate-y-1">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-400/20 bg-sky-400/10 text-sky-400">
                  <feature.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-6 text-xl font-semibold tracking-tight">
                  {feature.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            </RevealSection>
          ))}
        </div>
      </section>

      <section className="px-6 pb-32">
        <RevealSection className="glass-panel mx-auto flex max-w-4xl flex-col items-center gap-6 px-8 py-16 text-center md:px-16">
          <h2 className="text-[clamp(1.75rem,4vw,3rem)] font-semibold leading-[1.05] tracking-[-0.03em]">
            Prêt à voir le temps autrement&nbsp;?
          </h2>
          <p className="max-w-lg text-sm text-muted-foreground md:text-base">
            Explorez le tableau de bord complet : historiques, prévisions et
            rapports en temps réel.
          </p>
          <span className="pointer-events-none inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background">
            Commencer l'analyse
            <ArrowDown className="h-4 w-4 rotate-[-90deg]" />
          </span>
        </RevealSection>
      </section>
    </div>
  );
}
