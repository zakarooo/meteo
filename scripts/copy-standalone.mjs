// Copie les assets statiques dans le dossier standalone produit par `next build`.
// Remplace les commandes `cp -r` (Unix uniquement) par une version cross-platform (Node >= 18).
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

const root = process.cwd();
const standalone = join(root, ".next", "standalone");

if (!existsSync(standalone)) {
  console.log("[copy-standalone] .next/standalone introuvable — rien à copier.");
  process.exit(0);
}

const copies = [
  [join(root, ".next", "static"), join(standalone, ".next", "static")],
  [join(root, "public"), join(standalone, "public")],
];

for (const [src, dest] of copies) {
  if (!existsSync(src)) continue;
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(src, dest, { recursive: true, force: true });
  console.log(`[copy-standalone] ${src} -> ${dest}`);
}
