---
name: generate-favicon
description: Generate a complete set of website favicons (favicon.ico, 16/32/48/180/192/512 PNGs, site.webmanifest PWA) from a single square source image using a local Python CLI script. Use when the user needs favicons, Apple touch icons, PWA icons, or a site.webmanifest. No API key required.
license: MIT
---

# Generate Favicon

Generate a complete set of favicon files from a single source image using the local CLI script `./generate_favicon`. Creates PNG files in all standard sizes, an ICO file, and `site.webmanifest` for PWA support.

**Script Location**: `{skill_path}/generate_favicon`
**Full reference**: see `{skill_path}/README.md`.

## Quick Start

```bash
cd {skill_path}
./generate_favicon logo.png
```

Creates in `public/` (default): `favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`, `favicon-48x48.png`, `apple-touch-icon.png` (180x180), `favicon-192x192.png`, `favicon-512x512.png`, `site.webmanifest`.

## Options

| Option | Description | Default |
|--------|-------------|---------|
| `--output, -o` | Output directory | `public` |
| `--name, -n` | Site/app name for manifest | `My Site` |
| `--theme, -t` | Theme color (hex) | `#000000` |
| `--manifest/--no-manifest` | Create site.webmanifest | `true` |

## Input Requirements

- Any Pillow-supported image (PNG, JPG, WebP)
- Square 1:1 preferred, min 512x512, PNG with alpha recommended

## Dependencies

- `pillow` and `typer` — installed automatically via `uv` inline script dependencies.

## Next.js Integration

Add the generated files to `metadata.icons` and `metadata.manifest` in `app/layout.tsx` (see README for exact snippet).
