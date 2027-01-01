# Mettre Kichill en ligne sur o2switch

Le serveur a une copie Git du projet. Il installe lui-même les dépendances PHP ; l'app web, elle, est compilée sur ton
ordinateur et déposée sur GitHub, dans la branche `site`. Les mots de passe ne sont écrits qu'à un endroit : `api/.env`, sur le serveur.

Le site d'essai est sur `kichill.frecorp.fr`, dans le dossier du même nom. Pour `kichill.com`, remplace l'adresse partout.

## Première installation

### 1. Préparer l'hébergement (cPanel)

1. **Domaines** : ajoute `kichill.frecorp.fr`. Décoche le partage de la racine et indique comme « racine du document » :
   `kichill.frecorp.fr/api/public`. C'est le point le plus important : avec un autre dossier, les mots de passe et les photos seraient publics.
2. **Sélectionner une version de PHP** : choisis 8.4 ou 8.5 (pas « native »), et coche `gd`, `pdo_mysql`, `mbstring` et `fileinfo`.
   Dans les options, mets `upload_max_filesize` et `post_max_size` à `16M`, et `memory_limit` à `256M`.
   Cette version vaut pour tout l'hébergement : si tu y as d'autres sites, vérifie d'abord qu'ils la supportent.
3. **Bases de données MySQL** : crée une base et un utilisateur, puis ajoute l'utilisateur à la base avec tous les privilèges.
4. **Comptes de messagerie** : crée `bonjour@kichill.frecorp.fr` (expéditeur) et `contact@kichill.frecorp.fr` (signalements).
5. **Certificat SSL** : crée celui de `kichill.frecorp.fr` et `www.kichill.frecorp.fr`, puis active la redirection HTTPS dans **Domaines**.

### 2. Publier l'app web (sur ton ordinateur)

```powershell
npm run publier -- https://kichill.frecorp.fr
```

### 3. Installer

1. **Terminal** (de cPanel) :

   ```bash
   cd ~/kichill.frecorp.fr && git pull && bash serveur/installer.sh
   ```

2. Remplis les parties « À remplir » de `api/.env`, avec `nano api/.env` ou le **Gestionnaire de fichiers**
   (active « Afficher les fichiers cachés »). Les mots de passe s'écrivent entre apostrophes.
3. **Terminal** :

   ```bash
   bash serveur/installer.sh
   ```

4. **Tâches cron** : ajoute celle-ci, chaque minute. Elle rappelle les soirées la veille, prévient avant l'effacement des photos, puis les efface.

   ```bash
   cd ~/kichill.frecorp.fr/api && php artisan schedule:run > /dev/null 2>&1
   ```

### 4. Vérifier

Sur ton ordinateur :

```powershell
npm run verifier -- https://kichill.frecorp.fr
```

Puis ouvre le site, crée un compte et connecte-toi avec ton e-mail : si le code arrive, les e-mails marchent.

## Mettre à jour

Sur ton ordinateur, pousse le code comme d'habitude. Si l'app a changé (`src`, `assets`), publie-la aussi, comme à l'étape 2.
Puis, dans le Terminal du serveur :

```bash
cd ~/kichill.frecorp.fr && git pull && bash serveur/installer.sh
```

Le script sauvegarde la base, met le site en pause une minute ou deux, puis le remet en route. Les réglages et les photos ne bougent pas.
Si quelque chose échoue, le site reste en pause et le script dit pourquoi : corrige, puis relance-le.

## Passer à `kichill.com`

Ajoute le domaine dans cPanel avec la même racine du document, remplace l'adresse dans `api/.env`, lance `npm run publier`
(sans adresse), puis mets à jour. Les liens déjà envoyés gardent l'ancienne adresse : laisse le sous-domaine en place.

## Changer un réglage

Modifie `api/.env`, puis lance `bash serveur/installer.sh`. Sans cette commande, le changement est ignoré.

## Sauvegardes

Une fois par semaine, copie chez toi `sauvegardes` (la base, à chaque mise à jour) et `api/storage/app` (les photos).
Pour une copie récente de la base : phpMyAdmin, « Exporter ». o2switch fait aussi ses propres sauvegardes, mais demande de ne pas s'y fier.

Garde aussi une copie de `APP_KEY`, dans un gestionnaire de mots de passe : sans elle, tout le monde devrait se reconnecter.

## En cas de souci

- Les erreurs sont dans `api/storage/logs`.
- Traiter les signalements : par l'e-mail reçu, ou `cd ~/kichill.frecorp.fr/api && php artisan moderation:link`.
  Ce lien permet de retirer un contenu et d'exclure quelqu'un : ne le partage pas.
