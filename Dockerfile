# 📦 Guide de Déploiement - Météo Madagascar

## 🚀 Option 1: Vercel (RECOMMANDÉ - Le plus simple)

### Avantages
- ✅ Gratuit pour les projets de base
- ✅ Optimisé pour Next.js (créateurs de Next.js)
- ✅ HTTPS automatique
- ✅ Déploiement continu avec GitHub/GitLab
- ✅ CDN mondial
- ✅ Pas de configuration complexe

### Prérequis
- Compte GitHub/GitLab/Bitbucket
- Compte Vercel (gratuit)

### Étapes

#### 1. Pousser le code sur GitHub

```bash
# Initialiser Git (si pas déjà fait)
cd /home/z/my-project
git init

# Créer .gitignore si inexistant
cat > .gitignore << 'EOF'
node_modules
.next
.env
.env.local
*.log
dev.log
server.log
EOF

# Ajouter tous les fichiers
git add .

# Premier commit
git commit -m "Initial commit - Application Météo Madagascar"

# Créer un repository sur GitHub
git remote add origin https://github.com/VOTRE_USERNAME/meteo-madagascar.git

# Pousser
git push -u origin main
```

#### 2. Déployer sur Vercel

##### Méthode A: Via l'interface web (plus simple)

1. Allez sur https://vercel.com/signup
2. Connectez-vous avec GitHub
3. Cliquez sur "Add New Project"
4. Sélectionnez le repository `meteo-madagascar`
5. Configurez le projet :
   ```
   Framework Preset: Next.js
   Root Directory: ./ (ou laisser par défaut)
   Build Command: npm run build (ou bun run build)
   Output Directory: .next
   Install Command: npm install (ou bun install)
   ```
6. Cliquez sur "Deploy"

**Le déploiement prend environ 2-3 minutes.**

Vercel vous donnera une URL comme : `https://meteo-madagascar.vercel.app`

##### Méthode B: Via CLI

```bash
# Installer Vercel CLI
npm install -g vercel

# Se connecter
vercel login

# Déployer
cd /home/z/my-project
vercel
```

Suivez les instructions interactives.

#### 3. Configurer les variables d'environnement (si nécessaire)

Dans Vercel Dashboard → Settings → Environment Variables :

```
DATABASE_URL (optionnel) = file:./dev.db
NEXT_PUBLIC_APP_NAME = Météo Madagascar
NEXT_PUBLIC_APP_VERSION = 1.0.0
```

#### 4. Activer le déploiement automatique

Chaque fois que vous poussez sur GitHub, Vercel déploie automatiquement !

```bash
# Faire des modifications
git add .
git commit -m "Ajout nouvelle fonctionnalité"
git push

# Vercel déploie automatiquement ✨
```

### Coûts Vercel
- **Hobby (Gratuit)** : 100GB bande passante/mois, 6GB mémoire
- **Pro ($20/mois)** : 1TB bande passante, illimité mémoire
- Pour cette application : Le plan gratuit est largement suffisant !

---

## ☁️ Option 2: Netlify (Alternative gratuite)

### Avantages
- ✅ Plan généreux (100GB bande passante/mois)
- ✅ Supporte Next.js
- ✅ Fonctionnalités avancées de Forms
- ✅ CDN mondial

### Étapes

1. Créer un compte sur https://app.netlify.com/signup
2. Pousser le code sur GitHub
3. Dans Netlify Dashboard : "Add new site" → "Import from existing project"
4. Sélectionner votre repository GitHub
5. Configurer :
   ```
   Build command: bun run build
   Publish directory: .next/standalone/public
   ```
6. Cliquez sur "Deploy site"

### Note importante
Netlify nécessite une configuration spéciale pour Next.js avec `output: "standalone"`. Créer un fichier `netlify.toml` :

```toml
[build]
  command = "bun run build"
  publish = ".next/standalone"

[functions]
  included_files = ["package.json"]

[[redirects]]
  from = "/api/*"
  to = "/.netlify/functions/api/:splat"
  status = 200
```

---

## 🐳 Option 3: VPS/Cloud (Pour contrôle total)

### Options de fournisseurs
- **DigitalOcean** : $6/mois pour droplet basic
- **Linode** : $5/mois
- **AWS EC2** : Instance t3.micro gratuite (12 mois)
- **Google Cloud** : e2-micro gratuit (toute l'année)
- **Hetzer** : €4.5/mois
- **Scaleway** : Instance gratuite mensuelle

### Prérequis
- Serveur Linux (Ubuntu 22.04 recommandé)
- Node.js 18+ ou Bun
- Nginx (optionnel mais recommandé)
- Domaine (optionnel)

### Étapes détaillées

#### 1. Préparer le serveur

```bash
# Se connecter au serveur SSH
ssh root@votre-ip-serveur

# Mise à jour
apt update && apt upgrade -y

# Installer Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs

# OU installer Bun (plus rapide)
curl -fsSL https://bun.sh/install | bash
source ~/.bashrc

# Vérifier
node --version
# ou
bun --version
```

#### 2. Installer PM2 (gestionnaire de processus)

```bash
npm install -g pm2
# ou
bun install -g pm2
```

#### 3. Transférer le code sur le serveur

**Option A: Via Git**

```bash
# Sur le serveur
cd /var/www
git clone https://github.com/VOTRE_USERNAME/meteo-madagascar.git
cd meteo-madagascar
bun install
bun run build
```

**Option B: Via SCP/RSYNC**

```bash
# Depuis votre machine locale
cd /home/z/my-project

# Créer l'archive
bun run build
tar -czf meteo-madagascar.tar.gz .next public package.json

# Transférer
scp meteo-madagascar.tar.gz root@votre-serveur:/var/www/

# Sur le serveur
cd /var/www
mkdir -p meteo-madagascar
cd meteo-madagascar
tar -xzf ../meteo-madagascar.tar.gz
bun install --production
```

#### 4. Configurer et démarrer avec PM2

```bash
# Dans le dossier du projet sur le serveur
cd /var/www/meteo-madagascar

# Créer fichier ecosystem.config.js
cat > ecosystem.config.js << 'EOF'
module.exports = {
  apps: [{
    name: 'meteo-madagascar',
    script: 'server.js',
    cwd: '/var/www/meteo-madagascar/.next/standalone',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '1G',
    error_file: '/var/log/meteo-error.log',
    out_file: '/var/log/meteo-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
  }]
};
EOF

# Démarrer avec PM2
pm2 start ecosystem.config.js

# Sauvegarder la configuration
pm2 save

# Configurer PM2 pour démarrer au boot
pm2 startup
```

#### 5. Configurer Nginx (recommandé pour production)

```bash
# Installer Nginx
apt install -y nginx

# Créer configuration
cat > /etc/nginx/sites-available/meteo-madagascar << 'EOF'
server {
    listen 80;
    server_name votre-domaine.com www.votre-domaine.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF

# Activer le site
ln -s /etc/nginx/sites-available/meteo-madagascar /etc/nginx/sites-enabled/

# Tester configuration
nginx -t

# Redémarrer Nginx
systemctl restart nginx
```

#### 6. Configurer HTTPS avec Certbot (Let's Encrypt)

```bash
# Installer Certbot
apt install -y certbot python3-certbot-nginx

# Obtenir certificat
certbot --nginx -d votre-domaine.com -d www.votre-domaine.com

# Suivre les instructions (certbot configure Nginx automatiquement)

# Renouvellement automatique est déjà configuré
certbot renew --dry-run
```

---

## 🐋 Option 4: Docker (Pour portabilité)

### Avantages
- ✅ Environnement isolé et reproductible
- ✅ Facile à déployer n'importe où
- ✅ Même environnement en dev et prod
- ✅ Facile mise à l'échelle

### Créer le Dockerfile<tool_call>Write<arg_key>content</arg_key><arg_value># Use Node.js 20 Alpine for smaller image
FROM node:20-alpine AS base

# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Install dependencies based on the preferred package manager
COPY package.json bun.lockb* package-lock.json* pnpm-lock.yaml* yarn.lock* ./
RUN \
  if [ -f bun.lockb ]; then corepack enable bun && bun install --frozen-lockfile; \
  elif [ -f package-lock.json ]; then npm ci; \
  elif [ -f pnpm-lock.yaml ]; then corepack enable pnpm && pnpm i --frozen-lockfile; \
  elif [ -f yarn.lock ]; then yarn install --frozen-lockfile; \
  else echo "Lockfile not found." && exit 1; \
  fi

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Skip linting and type checking during build for speed
ENV NEXT_TELEMETRY_DISABLED=1

# Build the application
RUN \
  if [ -f bun.lockb ]; then corepack enable bun && bun run build; \
  elif [ -f package-lock.json ]; then npm run build; \
  elif [ -f pnpm-lock.yaml ]; then corepack enable pnpm && pnpm run build; \
  elif [ -f yarn.lock ]; then yarn build; \
  else echo "Lockfile not found." && exit 1; \
  fi

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public

# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/advanced-features/output-file-tracing
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

CMD ["node", "server.js"]
