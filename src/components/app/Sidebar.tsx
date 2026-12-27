"use client"

import { Activity, Trash2 } from "lucide-react"
import { NAV_ITEMS, type SavedEntry, type ViewKey } from "@/components/app/types"
import { cn } from "@/lib/utils"

interface NavProps {
  view: ViewKey
  onViewChange: (view: ViewKey) => void
}

export function Sidebar({
  view,
  onViewChange,
  saved,
  onOpenSaved,
  onDeleteSaved,
}: NavProps & {
  saved: SavedEntry[]
  onOpenSaved: (entry: SavedEntry) => void
  onDeleteSaved: (entry: SavedEntry) => void
}) {
  return (
    <aside
      aria-label="Navigation principale"
      className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-sidebar lg:flex"
    >
      <div className="flex items-center gap-2.5 border-b border-border px-4 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-md border border-cyan-500/40 bg-cyan-500/10">
          <Activity className="h-4 w-4 text-cyan-300" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="text-[13px] font-semibold leading-tight tracking-tight text-foreground">
            Météo Orpin
          </div>
          <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Analyse météorologique
          </div>
        </div>
      </div>

      <div className="px-4 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        Navigation
      </div>
      <nav className="flex-1 overflow-y-auto px-2 pb-3" aria-label="Rubriques de l'application">
        <ul className="space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const active = view === item.key
            const Icon = item.icon
            return (
              <li key={item.key}>
                <button
                  type="button"
                  onClick={() => onViewChange(item.key)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-md border-l-2 px-3 py-2 text-left text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-cyan-400 bg-cyan-500/10 font-medium text-cyan-200"
                      : "border-transparent text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              </li>
            )
          })}
        </ul>

        {saved.length > 0 ? (
          <div className="mt-6">
            <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Analyses récentes
            </div>
            <ul className="space-y-0.5">
              {saved.map((entry) => (
                <li
                  key={`${entry.city}-${entry.startDate}-${entry.endDate}`}
                  className="group flex items-center gap-1 rounded-md pr-1 hover:bg-accent/50"
                >
                  <button
                    type="button"
                    onClick={() => onOpenSaved(entry)}
                    className="min-w-0 flex-1 rounded-md px-3 py-1.5 text-left text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    title={`${entry.city} · ${entry.startDate} → ${entry.endDate}`}
                  >
                    <span className="block truncate font-medium text-foreground">
                      {entry.city}
                    </span>
                    <span className="block truncate font-mono text-[10px] text-muted-foreground">
                      {entry.startDate} → {entry.endDate}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSaved(entry)}
                    aria-label={`Supprimer l'analyse ${entry.city}`}
                    title="Supprimer"
                    className="rounded p-1 text-muted-foreground/60 opacity-0 transition-opacity hover:bg-background/60 hover:text-rose-400 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover:opacity-100"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </nav>

      <div className="border-t border-border px-4 py-3 text-[10px] leading-relaxed text-muted-foreground">
        Source : Open-Meteo
        <br />
        Données publiques · sans clé API
      </div>
    </aside>
  )
}

export function MobileNav({ view, onViewChange }: NavProps) {
  return (
    <nav
      aria-label="Navigation principale (mobile)"
      className="flex gap-1 overflow-x-auto border-b border-border bg-sidebar px-2 py-1.5 lg:hidden"
    >
      {NAV_ITEMS.map((item) => {
        const active = view === item.key
        const Icon = item.icon
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onViewChange(item.key)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active
                ? "bg-cyan-500/15 text-cyan-200"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
            )}
          >
            <Icon className="size-3.5" aria-hidden="true" />
            {item.shortLabel}
          </button>
        )
      })}
    </nav>
  )
}
