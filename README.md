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

## Mettre en ligne

Le site et l'API vivent ensemble sur `kichill.com`, chez o2switch. La marche à suivre, pour l'installation comme pour
les mises à jour, est dans [serveur/LISEZ-MOI.md](serveur/LISEZ-MOI.md).

```bash
npm run publier     # compile l'app web et la dépose sur GitHub, où le serveur vient la chercher
npm run verifier    # contrôle le site en ligne, sans rien y modifier
```

Avant une mise en ligne, relancer les tests sur MariaDB, avec une base vide faite pour ça (**elle est effacée**) :

```powershell
cd api
$env:DB_CONNECTION='mariadb'; $env:DB_DATABASE='kichill_test'; $env:DB_USERNAME='root'; $env:DB_PASSWORD=''
php vendor/bin/phpunit
```
