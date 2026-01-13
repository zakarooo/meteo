# Build l'image Docker
docker build -t meteo-madagascar:latest .

# Run localement pour tester
docker run -p 3000:3000 meteo-madagascar:latest

# Pousser sur Docker Hub
docker tag meteo-madagascar:latest votre-username/meteo-madagascar:latest
docker push votre-username/meteo-madagascar:latest

# Déployer sur Docker Compose
cat > docker-compose.yml << 'EOF2'
version: "3.8"

services:
  meteo-app:
    image: votre-username/meteo-madagascar:latest
    container_name: meteo-madagascar
    restart: always
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - PORT=3000
    networks:
      - meteo-network

networks:
  meteo-network:
    driver: bridge
EOF2

# Démarrer avec docker-compose
docker-compose up -d

---

## 📊 Comparaison des options

| Option | Difficulté | Coût | Performance | Recommandé pour |
|--------|-------------|-------|--------------|------------------|
| **Vercel** | ⭐ Facile | Gratuit | ⭐⭐⭐⭐⭐ | Débutants, MVP |
| **Netlify** | ⭐⭐ Facile | Gratuit | ⭐⭐⭐⭐ | Projets personnels |
| **VPS** | ⭐⭐⭐⭐ Difficile | $5-10/mois | ⭐⭐⭐⭐⭐ | Production, entreprise |
| **Docker** | ⭐⭐⭐ Moyen | Variable | ⭐⭐⭐⭐⭐ | DevOps, équipe |

---

## ✅ Checklist avant déploiement

### Code
- [ ] Code commité sur Git
- [ ] .gitignore configuré correctement
- [ ] Variables d'environnement en .env.example
- [ ] Pas de console.log() en production
- [ ] Types TypeScript valides

### Performance
- [ ] Images optimisées
- [ ] Minification CSS/JS activée
- [ ] Cache configuré
- [ ] Build sans erreurs (`bun run lint`)

### Sécurité
- [ ] Pas de secrets dans le code
- [ ] Variables d'environnement sécurisées
- [ ] HTTPS activé
- [ ] Rate limiting sur API

### Tests
- [ ] Fonctionnalité testée
- [ ] Mobile responsive vérifié
- [ ] Cross-browser testé

---

## 🚨 Dépannage

### Erreur: Build failed sur Vercel
**Solution** : Vérifier que toutes les dépendances sont dans package.json
```bash
cat package.json | grep -A 50 "dependencies"
```

### Erreur: Page blanche
**Solution** : Vérifier les logs du serveur
```bash
# Sur Vercel
vercel logs

# Sur VPS avec PM2
pm2 logs meteo-madagascar

# Sur Docker
docker logs meteo-app
```

### Erreur: API ne fonctionne pas
**Solution** : Vérifier les routes API dans Next.js App Router
```bash
# Vérifier structure
ls -la src/app/api/
```

### Erreur: Variables d'environnement non chargées
**Solution** : S'assurer que les variables sont préfixées par NEXT_PUBLIC_ si utilisées côté client

---

## 📈 Monitoring et Maintenance

### Logs
```bash
# Vercel Dashboard → Logs
# Ou CLI
vercel logs
```

### Analytics
- Vercel Analytics (intégré)
- Google Analytics
- Vercel Speed Insights

### Mises à jour
```bash
# Pull latest changes
git pull origin main

# Install dependencies
bun install

# Rebuild (si nécessaire)
bun run build

# Redeploy
vercel --prod
```

---

## 🎯 Recommandation finale

**Pour ce projet Météo Madagascar, je recommande :**

### Phase 1 (Développement/MVP)
→ **Vercel Gratuit**
- Zéro configuration
- Déploiement en 2 minutes
- HTTPS automatique
- Parfait pour tester l'application

### Phase 2 (Production)
→ **VPS avec Nginx + PM2**
- Contrôle total
- Coût mensuel bas (~$6/mois)
- Performance optimale
- Possibilité d'ajouter des services (base de données, WebSocket, etc.)

### Phase 3 (Évolutivité)
→ **Docker + Kubernetes**
- Mise à l'échelle facile
- Environnements multiples (dev, staging, prod)
- CI/CD avancé

---

## 📞 Support et Ressources

- **Next.js Docs** : https://nextjs.org/docs
- **Vercel Docs** : https://vercel.com/docs
- **Docker Docs** : https://docs.docker.com
- **PM2 Docs** : https://pm2.keymetrics.io/docs

---

## 🎉 Félicitations !

Vous avez maintenant toutes les informations pour déployer votre application Météo Madagascar en production !

Commencez par Vercel pour un déploiement rapide et simple, puis évoluez vers une solution VPS/Docker si besoin.
