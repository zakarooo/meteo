"use client";

import { useLayoutEffect, useRef } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { useScrollStore } from "@/lib/scrollStore";
import SceneLazy from "@/components/scenes/SceneLazy";

export default function PinnedHeadline() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: sectionRef.current,
        start: "top top",
        end: "bottom bottom",
        pin: pinRef.current,
        pinSpacing: false,
        scrub: true,
        onUpdate: (self) => useScrollStore.getState().setHero(self.progress),
        ...(reduce ? { start: "top top", end: "+=1" } : {}),
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} className="relative h-[400vh]">
      <div
        ref={pinRef}
        className="absolute inset-0 flex h-screen items-center justify-center overflow-hidden"
      >
        <div className="absolute inset-0">
          <SceneLazy />
        </div>

        <div className="pointer-events-none relative z-10 px-6 text-center">
          <p className="mb-6 text-xs font-medium uppercase tracking-[0.5em] text-muted-foreground">
            Data Sense Pro
          </p>
          <h1 className="text-[clamp(3rem,15vw,12rem)] font-semibold leading-[0.9] tracking-[-0.045em]">
            <span className="block bg-gradient-to-br from-foreground via-foreground/70 to-foreground/20 bg-clip-text text-transparent">
              La météo
            </span>
            <span className="block bg-gradient-to-r from-sky-400 via-cyan-300 to-cyan-100 bg-clip-text text-transparent">
              en immersion.
            </span>
          </h1>
          <p className="mx-auto mt-8 max-w-md text-base text-muted-foreground md:text-lg">
            Des données brutes à l'expérience. Scrollez pour explorer la
            plateforme d'analyse météorologique.
          </p>
        </div>
      </div>
    </section>
  );
}
