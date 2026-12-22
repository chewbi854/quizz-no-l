# Quiz Battle — Jeu télévisé familial multijoueur

Quiz Battle est une application web multijoueur en temps réel conçue pour les soirées familiales (Noël, anniversaires, réunions).  
Un téléphone correspond à une équipe (1 ou 2 personnes) et le maître de jeu contrôle manuellement toute la soirée depuis son propre écran, sans chronomètre stressant.

---

## Architecture du dépôt

```text
quiz-battle/
├── client/          # Interface React + TypeScript + Vite + Tailwind + Socket.IO Client (Netlify)
│   ├── public/      # Redirections SPA Netlify (_redirects)
│   ├── src/
│   │   ├── components/
│   │   │   ├── avatar/   # Éditeur et rendu vectoriel 2D modulaire des avatars
│   │   │   ├── common/   # En-tête, modales de confirmation, icônes de thèmes
│   │   │   └── game/     # Classement animé, écran Battle VS, podium final
│   │   ├── hooks/        # Routage, connexion Socket.IO, préférences son/animations
│   │   ├── pages/        # Accueil (/), Maître de jeu (/maitre), Joueurs (/inviter)
│   │   ├── services/     # Client Socket.IO + accusés de réception
│   │   └── utils/        # Sons Web Audio API et persistance de session locale
│   ├── .env.example
│   ├── package.json
│   └── vite.config.ts
│
├── server/          # Serveur Node.js + Express + TypeScript + Socket.IO (Render)
│   ├── src/
│   │   ├── app.ts            # Express, CORS, route /health, Socket.IO
│   │   ├── gameLogic.ts      # Logique pure (codes, scores, égalités, Battles, pronostics)
│   │   ├── gameLogic.test.ts # Tests automatisés (node:test)
│   │   ├── gameManager.ts    # Gestionnaire autoritaire des parties en mémoire
│   │   ├── questionBank.ts   # Banque locale de 100 questions (10 thèmes × 10 questions)
│   │   ├── rateLimiter.ts    # Limitation de tentatives contre le spam / codes invalides
│   │   ├── socketHandlers.ts # Événements Socket.IO sécurisés + validation Zod
│   │   └── validation.ts     # Schémas Zod de validation des données entrantes
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
│
├── shared/          # Types TypeScript, constantes et options d'avatars partagés
├── netlify.toml     # Configuration de déploiement frontend Netlify
├── render.yaml      # Configuration de déploiement backend Render
├── server.ts        # Point d'entrée full-stack unifié (prévisualisation port 3000)
└── README.md
```

---

## Principes techniques & sécurité

- **Aucune base de données payante, aucun Firebase, aucun Supabase, aucune clé API IA requise.**
- **Parties stockées en mémoire sur le serveur** : en cas de redémarrage du serveur, les parties actives sont perdues. L'application détecte ce cas et prévient proprement le maître de jeu et les équipes.
- **Serveur seul autoritaire** :
  - les bonnes réponses ne sont **jamais** envoyées aux joueurs avant la révélation officielle ;
  - le score et le bonus de rapidité sont calculés uniquement côté serveur à partir de l'heure de réception ;
  - un double clic ou une reconnexion ne peut jamais attribuer deux fois les points ;
  - chaque partie dispose d'un token secret administrateur (`masterToken`) et chaque équipe de son propre token (`teamToken`), jamais diffusés aux autres joueurs ;
  - toutes les données entrantes sont validées avec `zod` et les tentatives sur codes invalides sont limitées.
- **Route de santé** : `GET /health` renvoie le statut du serveur et le nombre de parties actives.

---

## 1. Installation en local

Prérequis : Node.js 20+ et npm.

```bash
# Installer les dépendances du serveur
npm --prefix server install

# Installer les dépendances du client
npm --prefix client install
```

Ou depuis la racine (mode unifié port 3000) :

```bash
npm install
```

---

## 2. Configurer les variables d'environnement

### Côté serveur (`server/.env`)
Copiez `server/.env.example` en `server/.env` :

- `PORT` : port d'écoute du serveur (`3001` en local séparé, injecté automatiquement par Render).
- `FRONTEND_URL` : origine(s) autorisée(s) par CORS (`http://localhost:5173` en local, ou votre URL `https://...netlify.app` en production).
- `NODE_ENV` : `development` ou `production`.

### Côté client (`client/.env`)
Copiez `client/.env.example` en `client/.env` :

- `VITE_SERVER_URL` : URL publique du serveur Socket.IO (`http://localhost:3001` en local séparé, ou votre URL Render en production).

---

## 3. Lancer en local

### Option A — Deux terminaux séparés (identique à la production Netlify + Render)

Terminal 1 (Serveur) :
```bash
npm --prefix server run dev
```
Le serveur répond sur `http://localhost:3001/health`.

Terminal 2 (Interface) :
```bash
npm --prefix client run dev
```
L'interface est accessible sur :
- Accueil : `http://localhost:5173/`
- Maître de jeu : `http://localhost:5173/maitre`
- Joueurs : `http://localhost:5173/inviter`

### Option B — Mode unifié (port 3000)
```bash
npm run dev
```

---

## 4. Exécuter les tests automatisés

```bash
npm --prefix server test
```
(ou `npm test` depuis la racine).

Les tests couvrent : génération de codes uniques sans caractères ambigus, calcul des scores et bonus de rapidité, désactivation du bonus, refus des doubles réponses, refus des actions non autorisées, sélection des finalistes de Battle, pronostics gratuits, reconnexion et export JSON.

---

## 5. Mettre le projet sur GitHub

1. Créez un nouveau dépôt GitHub vide nommé `quiz-battle`.
2. Initialisez Git et envoyez le code :
   ```bash
   git init
   git add .
   git commit -m "Initial Quiz Battle multiplayer app"
   git branch -M main
   git remote add origin https://github.com/<votre-compte>/quiz-battle.git
   git push -u origin main
   ```

*(Aucun déploiement n'a été effectué automatiquement : les étapes ci-dessous sont à réaliser dans vos comptes GitHub, Render et Netlify.)*

---

## 6. Déployer le serveur sur Render

1. Connectez-vous sur [Render](https://render.com) avec votre compte GitHub.
2. Cliquez sur **New → Blueprint** et sélectionnez votre dépôt `quiz-battle` (ou **New → Web Service**).
3. Le fichier `render.yaml` configure automatiquement :
   - Plan : `free`
   - Build Command : `npm --prefix server install && npm --prefix server run build`
   - Start Command : `npm --prefix server start`
   - Health Check Path : `/health`
4. Quand Render vous demande `FRONTEND_URL`, saisissez votre URL Netlify exacte (ex : `https://quizz-noell.netlify.app`, sans slash final) — vous pourrez aussi la renseigner juste après l'étape 7.
5. Notez l'URL publique attribuée par Render (ex : `https://quiz-battle-server.onrender.com`).

> **Astuce soirée de Noël (offre gratuite Render)** : les instances gratuites Render se mettent en veille après inactivité. Ouvrez `https://quiz-battle-server.onrender.com/health` 2 minutes avant de commencer la soirée pour réveiller le serveur instantanément.

---

## 7. Déployer l'interface sur Netlify

1. Connectez-vous sur [Netlify](https://www.netlify.com) avec votre compte GitHub.
2. Cliquez sur **Add new site → Import an existing project** et sélectionnez `quiz-battle`.
3. Le fichier `netlify.toml` configure automatiquement :
   - Build Command : `npm --prefix client install && npm --prefix client run build`
   - Publish Directory : `client/dist`
   - Redirections SPA (`/* -> /index.html`).
4. Avant ou après le premier déploiement, allez dans **Site configuration → Environment variables** et ajoutez :
   - `VITE_SERVER_URL` = l'URL publique de votre serveur Render (sans slash final).
   - `VITE_PUBLIC_APP_URL` = l'URL publique de votre site Netlify (ex : `https://quiz-battle-famille.netlify.app`, sans slash final) pour que le lien de partage dans `/maitre` pointe toujours vers Netlify.
5. Déclenchez un redéploiement Netlify si vous avez ajouté la variable après le premier build.

---

## 8. Relier Render à Netlify & vérifier que tout fonctionne

1. Copiez votre URL Netlify (ex : `https://quiz-battle-famille.netlify.app`).
2. Sur Render, ouvrez **Environment** et définissez :
   - `FRONTEND_URL` = `https://quiz-battle-famille.netlify.app` (sans slash final).
3. Enregistrez pour que Render redémarre avec la bonne règle CORS.
4. Vérifications finales :
   - Ouvrez `https://<votre-serveur>.onrender.com/health` → doit afficher `{"status":"ok", ...}`.
   - Ouvrez `https://<votre-site>.netlify.app/maitre` sur un ordinateur/tablette → l'indicateur en haut à droite doit afficher **Connecté**.
   - Cliquez sur **Créer une partie** → un code de 6 caractères et un lien `/inviter?code=...` s'affichent.
   - Ouvrez ce lien sur 2 ou 3 téléphones, créez vos équipes et avatars, puis vérifiez qu'elles apparaissent instantanément chez le maître de jeu.

---

## Routes de l'application

- `/` : page d'accueil et accès rapide aux deux espaces
- `/maitre` : interface privée de l'organisateur
- `/inviter` (ou `/inviter?code=XXXXXX`) : interface mobile des joueurs
