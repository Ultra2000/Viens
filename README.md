# Viens

L'app d'invitations qui remplace le groupe WhatsApp des soirées.
Expo (SDK 58) + Expo Router : une seule base de code pour iOS, Android et le web.

## Lancer

```bash
npm install
npx expo start        # puis « w » pour le web, ou scanne le QR code avec Expo Go
npm run typecheck
```

## Structure

| Dossier | Contenu |
| --- | --- |
| `src/app/` | Les routes (un fichier = un écran) |
| `src/components/` | Le design system Viens en React Native |
| `src/theme/` | Tokens : couleurs, typo, espacements, rayons, ombres |
| `src/screens/` | Écrans partagés par plusieurs routes |
| `src/data/` | Types, données fictives, store en mémoire, formats de date |

## Écrans

| Maquette | Route |
| --- | --- |
| 1 · Mes soirées | `/` |
| 2 · Créer une soirée | `/creer` |
| 3 · Invitation (vue invité) | `/c/<code>` quand la date est fixée |
| 4 · Gestion (vue hôte) | `/soiree/<id>` |
| 5 · Sondage de dates | `/c/<code>` tant que la date est en sondage |
| 6 · Liste des invités | `/soiree/<id>/invites` |

Liens de démo : `/c/k7x2` (invitation), `/c/r4cl` (sondage).

## Prochaine étape : l'API

`src/data/store.ts` garde tout en mémoire. Chaque fonction exportée
(`createParty`, `respond`, `voteDates`, `useParties`…) correspond à un futur
appel d'API : on les remplacera sans toucher aux écrans.

## Héberger sur o2switch (mutualisé)

- PHP 8.4 ou 8.5 non natif, avec `gd`, `pdo_mysql`, `mbstring`, `fileinfo` ; `upload_max_filesize` et `post_max_size` à 16 Mo au moins.
- Base MySQL/MariaDB créée dans cPanel, et `DB_CONNECTION=mariadb` dans `.env`.
- Le domaine pointe sur `api/public`, jamais sur `api/` : sinon `.env` et les photos seraient publics.
- Cron, chaque minute : `php ~/kichill/api/artisan schedule:run` (rappels et effacement des photos).
- Garder une copie de la base et des photos ailleurs que chez l'hébergeur.

Avant une mise en ligne, relancer les tests sur MariaDB, avec une base vide faite pour ça (**elle est effacée**) :

```powershell
cd api
$env:DB_CONNECTION='mariadb'; $env:DB_DATABASE='kichill_test'; $env:DB_USERNAME='root'; $env:DB_PASSWORD=''
php vendor/bin/phpunit
```

## Mettre à jour le serveur

```bash
cd api
php artisan migrate --force
php artisan view:clear   # indispensable : sans lui, la version texte des e-mails modifiés reste l'ancienne
```

À renseigner en ligne :
- `LEGAL_EDITOR` et `PRIVACY_CONTACT` : pages légales, et adresse qui reçoit les signalements ;
- `APPLE_TEAM_ID` et `ANDROID_CERT_SHA256` : pour que les liens `kichill.com` ouvrent l'app installée.

Traiter les signalements : par le bouton de l'e-mail reçu, ou `php artisan moderation:link` pour ouvrir la liste.
Ces liens donnent le droit de retirer un contenu et d'exclure quelqu'un : ne les partage pas.
