import Link from "next/link";
import type { ReactNode } from "react";

/** Gabarit commun aux pages d'information publiques (à propos, méthodologie). */
export function InfoShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/60">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="text-sm font-semibold tracking-tight text-foreground">
            Météo Orpin
          </Link>
          <nav aria-label="Navigation" className="flex flex-wrap items-center gap-4 text-xs font-medium text-muted-foreground">
            <Link href="/" className="hover:text-foreground">Analyse météo</Link>
            <Link href="/a-propos" className="hover:text-foreground">À propos</Link>
            <Link href="/methodologie" className="hover:text-foreground">Méthodologie</Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 py-10">{children}</main>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-6 text-xs text-muted-foreground">
          <Link href="/" className="font-medium text-cyan-300 underline decoration-cyan-500/40 underline-offset-2 hover:text-cyan-200">
            Ouvrir l&apos;analyse météorologique
          </Link>
          <Link href="/a-propos" className="hover:text-foreground">À propos</Link>
          <Link href="/methodologie" className="hover:text-foreground">Méthodologie</Link>
        </div>
      </footer>
    </div>
  );
}
