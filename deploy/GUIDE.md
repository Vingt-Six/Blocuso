# Mettre Blocuso en ligne

Compte une petite heure la première fois. Ensuite, une mise à jour = une seule commande.
Marche pareil chez Infomaniak, Contabo, OVHcloud et Hostinger.

Remplace partout `ubuntu@1.2.3.4` par ton utilisateur et l'adresse IP de ton serveur
(chez Contabo et Hostinger l'utilisateur est `root`, chez Infomaniak et OVH c'est `ubuntu`) et `blocuso.be` par ton domaine.

## 1. Commander

- **Un VPS** avec au moins 2 Go de mémoire, sous **Ubuntu 24.04 ou 26.04**, en Europe.
- **Un nom de domaine**, si possible avec une adresse mail (ex. `contact@blocuso.be`) pour envoyer les codes.

Tu reçois l'adresse IP du serveur, l'utilisateur et souvent un mot de passe provisoire.

> **Chez Infomaniak**, la clé d'accès est demandée pendant la commande : fais donc d'abord `ssh-keygen` (étape 3),
> puis colle le résultat de `cat ~/.ssh/id_ed25519.pub`. Tu n'auras pas besoin de `ssh-copy-id`.
> Dans l'espace client, vérifie aussi que le **pare-feu** du VPS laisse entrer les ports TCP **22, 80 et 443**.

## 2. Relier le domaine au serveur

Chez ton vendeur de domaine, dans la **zone DNS**, mets deux lignes de type **A** :

| Nom | Type | Valeur |
|---|---|---|
| (vide ou `@`) | A | l'adresse IP du serveur |
| `www` | A | l'adresse IP du serveur |

Supprime les autres lignes A ou AAAA qui portent ces deux noms. **Ne touche pas aux lignes MX et TXT** : elles servent aux mails.
Le changement prend de quelques minutes à quelques heures.

## 3. Créer ta clé d'accès (une seule fois)

Dans le Terminal de ton Mac :

```
ssh-keygen -t ed25519
```

Appuie sur Entrée pour l'emplacement, puis choisis une phrase secrète. Ensuite :

```
ssh-copy-id ubuntu@1.2.3.4
ssh ubuntu@1.2.3.4
```

La première commande demande le mot de passe reçu par email (rien ne s'affiche quand tu tapes, c'est normal).
Certains hébergeurs obligent à le changer tout de suite : fais-le, puis relance la commande.
La seconde doit te connecter **sans** ce mot de passe. Tape `exit` pour revenir sur ton Mac.

> L'installation coupe ensuite la connexion par mot de passe : seul ton Mac pourra entrer.
> Garde donc une copie du dossier `~/.ssh`. En cas de perte, il reste la console de secours de l'hébergeur.

## 4. Préparer tes clés

- **Claude** : une **nouvelle** clé réservée au serveur, et une limite de dépense par mois, dans la console Anthropic.
- **Google** : dans ton ID client OAuth, ajoute l'URI de redirection `https://blocuso.be/api/auth/google/callback`.
- **Mail** : le serveur SMTP, l'adresse et le mot de passe de ta boîte.

Tu les colleras toi-même à l'étape suivante. Elles restent sur le serveur, jamais dans Git.

## 5. Mettre en ligne

Dans le dossier du projet, sur ton Mac :

```
npm run deploy -- ubuntu@1.2.3.4
```

La première fois, le script installe tout et te pose les questions. À la fin, il affiche `✅ En ligne`.

## 6. Créer ton compte admin

```
ssh -t ubuntu@1.2.3.4 sudo blocuso admin
```

La base du serveur est neuve : tes comptes et cours de test restent sur ton Mac.

## 7. Vérifier

- [ ] Le site s'ouvre en `https://`, sur ton téléphone aussi
- [ ] Inscription avec une vraie adresse : le code arrive (regarde les spams)
- [ ] « Mot de passe oublié ? » : le lien arrive
- [ ] « Continuer avec Google »
- [ ] Import d'un cours et création d'un test

Pour que tout le monde puisse utiliser Google, l'application doit être **publiée** dans la console Google, pas en mode « Test ».

## Au quotidien

| Je veux… | Commande sur ton Mac |
|---|---|
| Mettre à jour le site | `npm run deploy` |
| Copier la base et les cours sur mon Mac | `npm run sauvegarde` |
| Changer une clé ou un réglage | `ssh -t ubuntu@1.2.3.4 sudo blocuso config` |
| Voir les derniers messages du serveur | `ssh ubuntu@1.2.3.4 sudo blocuso journal` |
| Voir si tout tourne, et la place restante | `ssh ubuntu@1.2.3.4 sudo blocuso statut` |

- Si une mise à jour ne démarre pas, l'ancienne version et sa base sont remises toutes seules.
- Une mise à jour coupe le site quelques secondes : évite les heures où les étudiants passent des tests.
- La base est sauvegardée chaque nuit sur le serveur (14 jours gardés). Fais `npm run sauvegarde` chaque semaine : c'est ta copie si le serveur disparaît.
- Les correctifs de sécurité d'Ubuntu s'installent seuls. Redémarre le serveur une fois par mois depuis le site de l'hébergeur.
