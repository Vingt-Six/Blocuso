# Suivi Claude

## Demande — 1er décembre 2026

> alors maintenant, j'aimerais que tu fasses un système de connexion, propre et pousser, t'es un dev senior et senior egalement en cybersécurité. possibilité de s'inscrire et se connecter (ajouter egalement la possibilité de s'inscrire et se connecter avec google), j'aimerai que tu crées un compte admin qui sera le mien. les cours, flashcard et tout lié a l'utilisateur bref le truc classique. le site est très bien niveau design et tout, ne change rien par rapport a ça. essayez d'être plusieurs agents afin de pas vous marcher dessus, un qui fait, un autre qui relis, un qui test,... .  je veux aussi dans le fichier suivisclaude.md tu note mon prompt et en dessous ce que t'as fais

## Ce qui a été fait

### Organisation en plusieurs agents

1. **Cahier des charges commun** (Claude, coordinateur) : choix d'architecture et contrat d'API fixés avant de coder, pour que les agents ne se marchent pas dessus.
2. **Deux agents développeurs en parallèle**, chacun sur ses propres fichiers :
   - agent **serveur** → uniquement `server/` ;
   - agent **interface** → uniquement `src/`.
3. **Un agent relecteur sécurité** (lecture seule, référentiel OWASP ASVS niveau 2) : 1ʳᵉ revue → 1 constat élevé, 4 moyens, 6 faibles. Contre-revue après corrections → 15/18 corrigés et 1 régression trouvée, puis corrigés à leur tour.
4. **Un agent testeur** : écrit et lance la suite de tests automatisés (`server/tests/`), mise à jour à chaque série de corrections. Résultat final : **165 tests, 165 réussis**.
5. **Trois séries de corrections** : implémentation → revue + tests → corrections → contre-revue + tests → corrections finales → tests.
6. Vérification finale par Claude :
   - tests, lint et build ;
   - captures d'écran des pages de connexion, d'inscription (y compris sur mobile), de l'accueil, de Mon compte et de l'admin, avec des données temporaires.

### Fonctionnalités

- **Inscription / connexion** par email + mot de passe, et **avec Google**.
- **Données par utilisateur** : cours, examens, résultats et flashcards appartiennent à leur compte. Un autre utilisateur reçoit « introuvable ».
- **Mon compte** :
  - changer son nom et son mot de passe ;
  - lier / délier Google ;
  - déconnecter les autres appareils ;
  - supprimer son compte et toutes ses données.
- **Administration** (lien « Admin » visible seulement pour les admins) :
  - statistiques ;
  - liste des utilisateurs ;
  - nommer / retirer admin, désactiver / réactiver, supprimer.
  - Impossible d'agir sur soi-même ou de supprimer le dernier admin.
- **Compte admin** : `npm run create-admin` (saisie masquée du mot de passe). Il rattache aussi à l'admin les cours importés avant l'ajout des comptes. Option `ADMIN_EMAIL` pour la connexion Google.
- **Topbar** : « Bon retour {prénom} », menu de l'avatar (Mon compte, Administration, Se déconnecter).
- **Design existant inchangé** ; les nouvelles pages réutilisent les mêmes couleurs, polices et composants.

### Sécurité

- **Sessions** :
  - jeton aléatoire de 32 octets, seul son hash SHA-256 est stocké ;
  - cookie `HttpOnly`, `SameSite=Lax`, `Secure` + préfixe `__Host-` en production ;
  - expiration après 7 jours d'inactivité / 30 jours maximum ;
  - révocation au changement de mot de passe, à la désactivation et à la suppression.
- **Mots de passe** :
  - scrypt (N=2¹⁷), comparaison en temps constant ;
  - 10 à 128 caractères ;
  - message d'erreur unique (pas de fuite sur l'existence d'un compte).
- **Anti force brute** :
  - limites par IP et par IP + email ;
  - ralentissement progressif par email, identique que le compte existe ou non ;
  - cookie « appareil de confiance » pour que personne ne puisse bloquer ton compte à distance.
- **Google (OpenID Connect)** :
  - `state` + `nonce` + PKCE, vérification de l'ID token et de l'email vérifié ;
  - pas de liaison automatique avec un compte existant (protection contre le pré-détournement de compte) ;
  - liaison / déliaison protégées par mot de passe ;
  - ré-authentification Google pour les actions sensibles des comptes sans mot de passe.
- **CSRF** : contrôle de l'origine des requêtes, en plus de `SameSite`.
- **En-têtes de sécurité** : `helmet` (CSP stricte, interdiction d'affichage dans une iframe).
- **Imports de fichiers** :
  - vérification du contenu réel (signature binaire) ;
  - limite de taille avant lecture ;
  - au plus 2 imports simultanés par utilisateur ;
  - protection contre les « bombes zip » dans les .docx.
- **Coût de l'IA** : quotas par utilisateur (réduits pour les comptes de moins de 24 h) et quota global par jour.
- **Examens** : les réponses ne sont plus envoyées au navigateur avant la correction.
- **Fichiers de données** : permissions restreintes (`600` / `700`) ; secrets jamais écrits dans les logs.

### Fichiers principaux

- Serveur :
  - `server/auth/` (password, sessions, google, middleware, throttle) ;
  - `server/routes/` (auth, account, admin, learning) ;
  - `server/config.js`, `limits.js`, `users.js`, `docx.js`, `admin-setup.js`, `admin-requests.js` ;
  - `server/scripts/create-admin.js` ;
  - `server/tests/`.
- Interface :
  - `src/auth/` ;
  - `src/pages/auth/`, `src/pages/account/`, `src/pages/admin/` ;
  - `src/components/ui/PasswordField.jsx` ;
  - mises à jour de `api.js`, `App.jsx`, `Topbar`, `Sidebar`.
- Configuration : `.env.example` (toutes les variables, commentées), `README.md`, `package.json` (scripts `create-admin` et `test`).

### À faire de ton côté

1. **Créer ton compte admin** : `npm run create-admin` (ton mot de passe ne passe jamais par Claude). Tes cours actuels y seront rattachés.
2. **Connexion Google** (facultatif) : créer un « ID client OAuth » sur Google Cloud (voir `README.md`) et remplir `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.
3. Relancer `npm run dev`.

### Limites connues / prochaines étapes

- Pas de service d'email : pas de vérification d'adresse ni de « mot de passe oublié » par mail.
- Le retour Google réussi n'a pas pu être testé automatiquement (il faut de vrais identifiants Google) : à tester à la main.
- Base JSON = un seul serveur. Pour plusieurs instances, passer à une vraie base (ex. Postgres / Supabase).

# Suivi 2.0

## Demande — 5 décembre 2026

> en gros je veux que les utilisateurs puissent se connecter avec leurs comptes google. et j'aimerais bien comprendre l'utilisation de la base de données, parce que là c'est en local mais si je souhaite mettre un nom de domaine et que tout le monde puisse avoir accès je sais pas comment faire, et comprendre comment les autres font quand ils intègrent de l'ia sur leurs site. avant de faire quoi que ce soit peux tu m'expliquer stp dans le fichier suivisclaude.md j'ai mis un point "suivi 2.0" peux tu m'expliquer facilement et peut-être mettre des exemples ou quoi stp.

## Explications (rien n'a été modifié dans le code)

### 1. Comment ton site marche aujourd'hui

Ton site est fait de **3 morceaux** qui tournent tous sur ton Mac :

```
   Ton navigateur                 Ton Mac
 ┌────────────────┐      ┌──────────────────────────┐        ┌──────────────┐
 │  Le site       │ ───► │  Le serveur Node         │ ─────► │  Claude      │
 │  (React)       │ ◄─── │  (server/index.js)       │ ◄───── │  (Anthropic) │
 │  ce que tu vois│      │  - vérifie qui tu es     │        └──────────────┘
 └────────────────┘      │  - garde la clé API      │
                         │  - lit/écrit les données │
                         │         │                │
                         │         ▼                │
                         │  server/data/            │
                         │   ├─ db.json  (la base)  │
                         │   └─ uploads/ (tes PDF)  │
                         └──────────────────────────┘
```

- **Le site** (le « front ») : les pages, les boutons, le design. Il ne contient **aucun secret**.
- **Le serveur** (le « back ») : le cerveau. Il vérifie que tu es connecté, garde ta clé Claude secrète, enregistre les cours, appelle l'IA.
- **Les données** : pour l'instant un simple fichier `db.json` + un dossier avec les PDF.

Tout ça est sur **ta machine** : si ton Mac est éteint, le site n'existe plus pour personne.

---

### 2. La base de données, c'est quoi ?

C'est **l'endroit où le site se souvient des choses** : qui est inscrit, quels cours chacun a importés, ses flashcards, ses scores…

#### Aujourd'hui : un fichier JSON (comme un cahier)

`db.json` ressemble à ça (exemple simplifié) :

```json
{
  "users": [
    { "id": "u1", "name": "Marouane", "email": "marouane@gmail.com", "role": "admin" },
    { "id": "u2", "name": "Lina",     "email": "lina@gmail.com",     "role": "user"  }
  ],
  "courses": [
    { "id": "c1", "userId": "u1", "title": "Biologie – chapitre 3" },
    { "id": "c2", "userId": "u2", "title": "Histoire – la Révolution" }
  ],
  "flashcards": [
    { "id": "f1", "userId": "u1", "courseId": "c1", "front": "Pigment vert ?", "back": "La chlorophylle" }
  ]
}
```

Le `userId` est ce qui relie chaque cours à son propriétaire : c'est comme ça que Lina ne voit jamais tes cours.

**Avantage** : ultra simple, rien à installer.
**Limites dès qu'on met en ligne** :
- un seul serveur peut écrire dedans (si 2 serveurs tournent en même temps, ils s'écrasent mutuellement) ;
- chaque modification réécrit **tout** le fichier → lent quand il y a beaucoup d'utilisateurs ;
- pas de sauvegarde automatique : si le disque de l'hébergeur est effacé, tout est perdu ;
- beaucoup d'hébergeurs **effacent le disque** à chaque mise à jour du site.

#### En ligne : une « vraie » base de données (comme un tableur partagé et blindé)

Les sites pros utilisent une base comme **PostgreSQL** (« Postgres »). Les données sont rangées en **tableaux** :

Table `users`

| id | name     | email               | role  |
|----|----------|---------------------|-------|
| u1 | Marouane | marouane@gmail.com  | admin |
| u2 | Lina     | lina@gmail.com      | user  |

Table `courses`

| id | user_id | title                     |
|----|---------|---------------------------|
| c1 | u1      | Biologie – chapitre 3     |
| c2 | u2      | Histoire – la Révolution  |

Le serveur lui pose des questions dans un langage appelé **SQL**, par exemple « donne-moi les cours de Marouane » :

```sql
SELECT * FROM courses WHERE user_id = 'u1';
```

Ce qu'elle apporte : plusieurs serveurs peuvent l'utiliser en même temps, elle reste rapide avec des milliers d'utilisateurs, elle est **sauvegardée automatiquement**, et elle est hébergée à part (ton serveur peut redémarrer sans rien perdre).

#### Et les fichiers PDF ?

On ne met pas les PDF dans la base : on les met dans un **stockage de fichiers** (« bucket »), une sorte de Google Drive pour serveurs (ex. Supabase Storage, Cloudflare R2, Amazon S3). La base garde juste le chemin : `cours c1 → fichier "u1/c1/0.pdf"`.

#### Où trouver une base Postgres en ligne ?

Des services s'en occupent pour toi (tu crées un projet, ils te donnent une « adresse de connexion » à mettre dans `.env`) :
- **Supabase** : Postgres + stockage de fichiers + connexion (dont Google) au même endroit. Formule gratuite pour démarrer (voir les limites dans la réponse précédente : 500 Mo de base, 1 Go de fichiers, projet mis en pause après 1 semaine sans activité).
- **Neon** : Postgres seul, formule gratuite aussi.
- **Railway** : peut héberger à la fois ton serveur et une base Postgres.

---

### 3. Mettre le site en ligne avec un nom de domaine

Il faut **4 pièces** :

```
 Utilisateur
     │  tape  https://blocuso.fr
     ▼
 ① Nom de domaine ──(pointe vers)──► ② Hébergeur : ton serveur Node tourne 24h/24
     (ex. OVH, Cloudflare,                │  sert le site + l'API
      ~10 à 15 €/an)                      │
                                          ├──► ③ Base de données Postgres (Supabase / Neon…)
                                          ├──► ④ Stockage des PDF (Supabase Storage / R2…)
                                          └──► Claude (Anthropic)
```

1. **Le nom de domaine** (`blocuso.fr`) : c'est juste une **adresse**, comme une adresse postale. Tu l'achètes chez un registrar (OVH, Gandi, Cloudflare, Namecheap…), puis tu dis « cette adresse pointe vers mon hébergeur » (réglage appelé **DNS**, l'hébergeur te dit exactement quoi copier).
2. **L'hébergeur** : un ordinateur allumé en permanence dans un datacenter, qui fait tourner ton `npm start`. Exemples simples : **Railway**, **Render**, **Fly.io** (à partir de quelques dollars par mois). Tu relies ton dépôt GitHub : à chaque `git push`, le site se met à jour tout seul. Le **HTTPS** (le cadenas) est fourni automatiquement.
3. **La base de données** : voir partie 2.
4. **Le stockage des fichiers** : voir partie 2.

Les secrets (clé Claude, identifiants Google…) ne sont **jamais** dans le code : tu les colles dans l'interface de l'hébergeur, rubrique « Variables d'environnement » (c'est l'équivalent en ligne de ton `.env`).

#### Exemple concret de mise en ligne (ce qu'on ferait ensemble)

1. Mettre le projet sur GitHub (le `.env` reste chez toi, il est ignoré).
2. Créer un projet Supabase → récupérer l'adresse de la base + activer le stockage.
3. Adapter le serveur pour utiliser Postgres + le stockage au lieu de `db.json` + `uploads/` *(c'est le gros du travail de code)*.
4. Créer le service sur Railway/Render, relié à GitHub, et remplir les variables : `ANTHROPIC_API_KEY`, `APP_URL=https://blocuso.fr`, `NODE_ENV=production`, `TRUST_PROXY=1`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `DATABASE_URL`…
5. Acheter le domaine et le faire pointer vers l'hébergeur.
6. Dans Google Cloud : ajouter `https://blocuso.fr/api/auth/google/callback` comme URI de redirection, et **publier l'application** (voir partie 4).

---

### 4. La connexion Google pour tout le monde

Ton site sait **déjà** gérer la connexion Google (c'est codé et sécurisé). Ce qui manque, c'est la partie **réglages chez Google** :

1. Sur Google Cloud, tu crées un « ID client OAuth ». Google te donne deux valeurs : `GOOGLE_CLIENT_ID` (public) et `GOOGLE_CLIENT_SECRET` (secret) → à mettre dans `.env` (en local) ou chez l'hébergeur (en ligne).
2. Tu déclares les adresses de retour autorisées :
   - en local : `http://localhost:5173/api/auth/google/callback`
   - en ligne : `https://blocuso.fr/api/auth/google/callback`
3. **Point important** : au début, ton application Google est en mode **« Test »** → seules les adresses que tu ajoutes à la main comme « utilisateurs de test » peuvent se connecter. Pour que **n'importe qui** puisse se connecter, il faut passer l'écran de consentement en **« En production »**. Comme ton site ne demande que le nom et l'email (les infos de base), Google ne demande en général pas de vérification lourde ; il faut juste remplir le nom de l'app, un email de contact et, idéalement, une page « Politique de confidentialité ».

Comment ça se passe pour l'utilisateur :
```
Clic « Continuer avec Google » → page Google « Choisis un compte » → retour sur ton site, connecté
```
Ton site ne voit **jamais** le mot de passe Google : Google lui confirme juste « c'est bien lina@gmail.com ».

---

### 5. Comment les autres sites intègrent l'IA

Presque tous font exactement comme toi :

```
 Navigateur ──► Leur serveur ──► API de l'IA (Claude, GPT…)
                    │
                    ├─ vérifie que l'utilisateur est connecté
                    ├─ vérifie son quota / son abonnement
                    ├─ ajoute la clé API secrète
                    └─ enregistre le résultat en base
```

Les règles d'or :
1. **La clé API n'est jamais dans le navigateur** : sinon n'importe qui la copie et dépense ton argent. Elle reste sur le serveur (c'est déjà le cas chez toi).
2. **On paie à l'usage** : l'IA facture au nombre de « tokens » (≈ morceaux de mots) lus et écrits.
3. **On met des limites** : quotas par utilisateur, plafond par jour (déjà en place chez toi), et une limite de dépense dans la console Anthropic.
4. **On fait payer si besoin** : formule gratuite limitée + abonnement (souvent avec Stripe) pour plus de générations.

#### Exemple de coût (ordre de grandeur, tarifs Anthropic actuels)

Un cours de ~20 pages ≈ 30 000 tokens lus, un QCM de 10 questions ≈ 5 000 tokens écrits :

| Modèle            | Prix lu / écrit (par million de tokens) | Coût d'une génération |
|-------------------|------------------------------------------|-----------------------|
| Claude Haiku 5.5  | 0,10 $ / 0,50 $                          | ≈ 0,006 $ (moins d'1 centime) |
| Claude Sonnet 5.5 | 2 $ / 10 $                               | ≈ 0,11 $              |

Donc avec Haiku, 1 000 générations ≈ 6 $ ; avec Sonnet ≈ 110 $. Quand on refait un test sur le **même** cours, le cours est en cache et coûte beaucoup moins cher (déjà activé chez toi).

---

### 6. Les choix possibles (à décider ensemble)

| Option | Pour qui | Ce qu'il faut changer | Coût mensuel indicatif |
|---|---|---|---|
| **A. Simple** : serveur + `db.json` sur un hébergeur avec disque persistant | toi + quelques proches | presque rien | hébergeur ~5 $ + domaine + IA |
| **B. Recommandée** : serveur sur Railway/Render + **Postgres** et **stockage** chez Supabase, en gardant ton système de connexion actuel (Google inclus) | ouvert à tout le monde | remplacer `db.json`/`uploads` par Postgres + stockage | hébergeur ~5 $ + Supabase gratuit au début + domaine + IA |
| **C. Tout Supabase** (y compris leur système de connexion) | gros projet | réécrire aussi toute la connexion | idem B, plus de travail |

**Mon conseil : l'option B.** Ton système de connexion est déjà solide et testé (165 tests) ; on change seulement l'endroit où sont rangées les données, et le site devient prêt pour un vrai nom de domaine.

---

### 7. Petit glossaire

- **Front / Back** : le site affiché / le serveur qui fait le travail.
- **API** : la « porte » par laquelle le site parle au serveur (ou ton serveur parle à Claude).
- **Base de données** : la mémoire du site. **Postgres** = la plus utilisée. **SQL** = la langue pour l'interroger.
- **Hébergeur** : l'ordinateur en ligne qui fait tourner ton serveur 24h/24.
- **Nom de domaine / DNS** : l'adresse du site / l'annuaire qui relie l'adresse à l'hébergeur.
- **Variables d'environnement** : les réglages secrets (clés, mots de passe) donnés au serveur, jamais dans le code.
- **OAuth / « Se connecter avec Google »** : Google confirme l'identité de l'utilisateur sans donner son mot de passe à ton site.
- **Token (IA)** : unité de texte facturée par l'IA (≈ ¾ de mot).
## Demande — 22 décembre 2026

> peux tu créer une page d'accueil stp ? parce que si quelqu'un vient sur mon site, il tombe directement sur la page de connexion, un truc propre, attractif, qui donne envie de découvrire, faut que l'expérience utilisateur sois vraiment cool

## Ce qui a été fait

- **Nouvelle page d'accueil publique** (`src/pages/landing/`) : un visiteur non connecté qui arrive sur le site voit cette page au lieu du formulaire de connexion. La connexion reste à `#/connexion` et l'inscription à `#/inscription`.
- **Ce qu'on y trouve** : une barre en haut (Se connecter / Commencer), un grand titre « Ton cours devient un examen blanc en 2 minutes » avec le trait citron de la charte, une **vraie question cliquable** (le visiteur peut tester), « Comment ça marche » en 3 étapes, des onglets pour essayer chaque type de question, des **flashcards qu'on peut retourner**, les avantages, et un dernier appel à s'inscrire (« Bon blocus ! »).
- **Animations douces** : les blocs apparaissent quand on défile. Elles sont coupées si l'ordinateur de la personne demande moins d'animations (réglage d'accessibilité).
- **Logo de la charte** : nouveau composant `src/components/ui/Logo.jsx` (le crayon qui trace le « b »), utilisé sur la page d'accueil et sur la page de connexion. Cliquer dessus sur la page de connexion ramène à l'accueil.
- Si le serveur ne répond pas, on reste sur la page de connexion, pour que le message d'erreur et le bouton « Réessayer » restent visibles.

## Demande — 22 décembre 2026 (page d'accueil, version 2)

> j'aime bien ma page d'accueil, pourrait tu faire un truc vraiment cool sans que ça fasse IA stp, les patterne revienne souvent, les card, les icons et tout, déjà j'aimerais que tu trouves d'autres icon (un peu cool ou original). et faut que l'expérience utilisateur soit trop cool.

## Ce qui a été fait

- **L'idée** : la page d'accueil est devenue un mini examen blanc. Le visiteur répond en descendant et reçoit sa note sur 20 tout en bas.
- **La fiche de cours** : un petit cours surligné se transforme en texte à trous. Les mots quittent le texte et le visiteur les remet en place, puis c'est corrigé.
- **Vrai ou faux** : deux moitiés d'écran géantes. La réponse s'ouvre depuis l'endroit cliqué.
- **Flashcards** : une pile à trier, on jette la carte à droite (je savais) ou à gauche (à revoir).
- **Copie corrigée** : un exemple de réponse avec les remarques dans la marge rouge.
- **Nouvelles icônes** : des fournitures dessinées pour Blocuso dans le style du logo (`src/pages/landing/Fournitures.jsx`).
- **À savoir** : la police des titres n'a pas de lettres accentuées. Il faut donc écrire les gros titres sans accents, ou changer de police un jour.

## Demande — 22 décembre 2026 (page d'accueil, version 3)

> j'aime bien mais c'est trop gros, et je trouve ça fait pas trop page d'accueil, mais je veux pas une page d'accueil générique non plus

## Ce qui a été fait

- **Plus petit** : les titres et les textes sont réduits, et le contenu tient dans une largeur de 1120 px.
- **Une vraie page d'accueil** : la promesse et le bouton « Créer mon compte » d'abord, la fiche à essayer à côté, puis « Comment ça marche » en 4 étapes. Le menu mène à chaque partie.
- **Questions pratiques** : fichiers acceptés, types de questions, fiabilité de l'IA, qui voit les cours.
- **Gardé** : la fiche à trous, le vrai ou faux, la pile de cartes, la copie corrigée et la note sur 20, qui sert maintenant à inviter à s'inscrire.

## Demande — 22 décembre 2026 (design de l'app connectée)

> 1: peux tu modifier le design de home page quand on est connecté, pareil les icons stp, design plus attractif et moins IA be like. pareil avec les pages cours, flashcard et tout. 2: Par contre si j'enregistre les pdf a chaque fois, ma base de données sera saturé j'imagine, avant de faire le point 2 donnes moi tes idées les plus otpimisé autant pour les serveurs que pour l'utilisateur

## Ce qui a été fait (point 1)

- **L'idée** : l'app ressemble au bureau d'un étudiant. Un cours = un cahier de couleur, l'import = une feuille perforée, les flashcards = des piles, les notes = entourées au stylo.
- **Accueil** : la feuille d'import, puis « À revoir en premier », qui propose le cours où il y a le plus à gagner.
- **Icônes** : toutes redessinées (`src/components/ui/Icones.jsx` et `Fournitures.jsx`).
- **Flashcards** : une fois retournée, la carte se jette à droite (je savais) ou à gauche (à revoir).
- **Résultats** : un bilan en une phrase et la courbe des derniers tests.
- **Téléphone** : le menu passe en bas de l'écran.
- **Accents** : la police des titres n'a pas de lettres accentuées, les titres de l'app utilisent donc Google Sans en gras.

## Point 2 (stockage des PDF) : idées données, rien de codé

- Les PDF ne sont pas dans la base de données : ce sont des fichiers dans `server/data/uploads`.

## Demande — 22 décembre 2026 (base de données SQLite)

> passe ma base de données à SQLite stp

## Ce qui a été fait

- **La base** est maintenant `server/data/blocuso.db` (SQLite) au lieu de `db.json`. Aucun paquet à installer : SQLite est inclus dans Node (24 ou plus).
- **Tes données** sont reprises toutes seules au premier démarrage. L'ancien fichier est gardé : `server/data/db.avant-sqlite.json`.
- **Chaque changement** n'écrit que la ligne concernée, au lieu de réécrire tout le fichier.
- **Supprimer** un compte ou un cours supprime aussi ses examens, résultats et flashcards : c'est la base qui le garantit.
- **`npm run create-admin`** écrit directement dans la base, serveur allumé ou non (`server/admin-requests.js` n'existe plus).
- **Pour voir ou modifier la base à la main** : DB Browser for SQLite. Arrêter le site et copier `blocuso.db` avant.

## Demande — 22 décembre 2026 (page de connexion)

> avant de tester quoi que ce soit tu peux modifier et faire un design original pour la page de connexion stp

## Ce qui a été fait

- **L'idée** : la page est un cahier ouvert. Couverture à gauche, page où l'on écrit à droite.
- **L'étiquette** « Ce cahier appartient à » se remplit pendant la saisie.
- **Le crayon du logo** suit le texte qu'on tape.
- **Les onglets** du cahier passent de « Se connecter » à « S'inscrire ». Un nouveau cahier est rouge brique.
- **Les erreurs** s'écrivent en rouge, comme une correction.
- **Téléphone** : la couverture passe en haut, le formulaire en dessous.

## Demande — 22 décembre 2026 (nombre de questions)

> j'ai tester avec le pdf a 264 pages avec haiku, j'ai demandé un qcm 50 questions et difficile, il m'a fait 46 questions et ça m'a couté 34 centimes

## Ce qui a été fait

- **Le curseur s'arrête à 40** : Haiku en avait écrit 46, il compte mal.
- **Correction** : s'il y a trop de questions ou de flashcards, le site n'en garde que le nombre demandé, réparties sur tout le cours. S'il en manque, rien n'est ajouté.
- **À améliorer** : dans les QCM, la bonne réponse est trop souvent la plus longue (59 % sur ce test, 25 % serait normal).

## Demande — 22 décembre 2026 (vider la base)

> nan attend clear la base de donné stp

## Ce qui a été fait

- **Tout est effacé** (option B, confirmée) : comptes, cours, PDF, tests, résultats, flashcards, photo de profil et ancienne sauvegarde.
- **Gardé** : le code, le `.env` et la structure de la base, prête à servir.

## Demande — 22 décembre 2026 (limites des comptes de base)

> ok on va faire point par point, premier point pour éviter de me faire avoir pour l'instant les user de base ont droit a 15Mo et 50 pages et droit a 1 test par jour (je reflechirais plus tard de mon business plan)

## Ce qui a été fait

- **Compte de base** : 15 Mo et 50 pages par cours, 1 test par jour. Les flashcards par l'IA sont limitées à part, à 1 génération par jour.
- **Admin** : aucune de ces limites (30 Mo par cours reste le maximum technique).
- **Le compteur** repart à minuit, heure de Bruxelles. Un test qui échoue ne compte pas, supprimer un test ne le rend pas.
- **Sur le site** : « Il te reste 1 test aujourd'hui », et le bouton se bloque quand il n'y en a plus.
- **Pour changer les chiffres** : `FREE_UPLOAD_MB`, `FREE_MAX_PAGES`, `FREE_TESTS_PER_DAY` et `FREE_FLASHCARDS_PER_DAY` dans le `.env` (0 = sans limite), puis redémarrer le serveur.
- **Comptage des pages** : bibliothèque `unpdf`. Une photo = 1 page, un texte = 1 page par 3 000 caractères.

## Demande — 22 décembre 2026 (accès illimité)

> deuxième point: j'aimerai faire le truc de l'admin qui peut octroyer le truc sans limite a un utilisateur (du genre un proche ou autre) avec un bouton ou je sais pas, le plus opti sécuriser

## Ce qui a été fait

- **Page Admin** : bouton « Accès illimité » à côté de chaque utilisateur, avec confirmation, et une étiquette « Illimité » sur son compte.
- **Droit séparé du rôle admin** : la personne génère sans limite par jour, mais ne peut pas gérer le site.
- **Sécurité** : seul un admin peut le donner ou le retirer, c'est vérifié par le serveur. Le changement est immédiat.
- **Limites gardées pour tout le monde**, admins compris : générations par heure et total par jour pour le site.

## Demande — 22 décembre 2026 (vérification de la sécurité et des emails)

> troisième point: peux tu tout vérifier ? niveau sécurité et tout, (les comptes avec les emails, faudrait des emails valide)

## Ce qui a été fait

- **Emails** : code à 6 chiffres envoyé à l'inscription (15 minutes, 5 essais). Sans lui, ni cours ni IA. Google n'en a pas besoin.
- **Emails refusés** : adresses jetables connues, et variantes d'une même boîte (`moi+1@…`).
- **Comptes jamais confirmés** : effacés après 48 h, et ils ne bloquent pas l'adresse de son vrai propriétaire.
- **Bibliothèques** : 6 failles connues corrigées (`npm audit fix`).
- **Stockage** : 150 Mo au total par compte de base.
- **En ligne** : le serveur n'est joignable que par le proxy HTTPS, et les protections de production s'activent dès que `APP_URL` est en https.
- **PDF piégés** : ouverts à part, avec 15 secondes maximum, et le nombre de pages est recompté.
- **À faire avant la mise en ligne** : remplir `SMTP_HOST`, `SMTP_USER` et `SMTP_PASS` dans le `.env`, sinon l'inscription par email est fermée.

## Demande — 22 décembre 2026 (mot de passe oublié)

> oui fais le mot de passe oublié

## Ce qui a été fait

- **Lien « Mot de passe oublié ? »** sur la page de connexion, qui envoie un lien par email (30 minutes, une seule utilisation).
- **Après le changement** : tous les appareils sont déconnectés et un email prévient le titulaire.
- **Sécurité** : la réponse ne dit jamais si un compte existe, et chaque compte reçoit 3 emails par heure au plus.
- **Comptes Google sans mot de passe** : l'email rappelle de passer par « Continuer avec Google ».
- **Pages de connexion** : l'email déjà tapé est gardé quand on change de page.
- **En ligne** : utilise les mêmes réglages `SMTP_…` que les codes de vérification.

## Demande — 23 décembre 2026 (2 appareils par compte)

> c'est possible de mettre une sécurité sur les comptes, en mode max 2 appareils en même temps par comtpe pour éviter le partage

## Ce qui a été fait

- **2 appareils connectés en même temps par compte**, admins compris. Au troisième, le moins récemment utilisé est déconnecté.
- **L'appareil déconnecté** voit un message qui explique pourquoi et conseille de changer de mot de passe si ce n'est pas lui.
- **Pendant un examen**, l'appareil reste compté comme utilisé.
- **Réglage** : `MAX_DEVICES` dans le `.env` (0 = sans limite).

## Demande — 23 décembre 2026 (mise en ligne)

> tranquille on va le garder en tête pour plus tard. j'aimerais le mettre en ligne maintenant

## Ce qui a été fait

- **`npm run deploy`** : teste, construit et envoie le site. La première fois, il installe aussi tout le serveur.
- **Sur le serveur** : HTTPS automatique, pare-feu, redémarrage automatique et sauvegarde de la base chaque nuit.
- **Mise à jour ratée** : l'ancienne version et sa base sont remises en ligne.
- **`npm run sauvegarde`** : copie la base et les cours sur le Mac.
- **Guide pas à pas** : `deploy/GUIDE.md`.
- **Gardé pour plus tard** : le choix entre un test « Rapide » et « Approfondi » (Opus).

## Demande — 23 décembre 2026 (page de confidentialité)

> ip : 89.234.183.186
> et oui contact@blocuso.be c'est bien

- **Nouvelle page** `#/confidentialite` : ce que le site garde, pourquoi, qui y a accès, combien de temps et les droits de l'étudiant.
- **Liens** en bas de l'accueil, à l'inscription et dans « Mon compte ».
- **Garde-fou** : `npm run deploy` refuse de partir tant que le nom du responsable n'est pas rempli.
- **Sauvegardes** : `npm run sauvegarde` signale les copies de 30 jours ou plus, à supprimer.
