"use client";

import dynamic from "next/dynamic";
import { useInView } from "@/hooks/useInView";

const HeroScene = dynamic(() => import("@/components/scenes/HeroScene"), {
  ssr: false,
  loading: () => null,
});

export default function SceneLazy() {
  const { ref, inView } = useInView<HTMLDivElement>("300px");

  return (
    <div ref={ref} className="absolute inset-0">
      {inView ? <HeroScene /> : null}
    </div>
  );
}
