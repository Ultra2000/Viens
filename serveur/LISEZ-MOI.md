# Mettre Kichill en ligne sur o2switch

Tout se fait dans cPanel, sans rien installer. Les mots de passe ne sont écrits qu'à un endroit : le fichier `.env` du serveur.

## En attendant `kichill.com` : `kichill.frecorp.fr`

Le site d'essai est sur ce sous-domaine. Tout ce qui suit est pareil, en remplaçant `kichill.com` par `kichill.frecorp.fr`
(adresses e-mail comprises), et en donnant l'adresse aux deux commandes :

```powershell
npm run paquet -- https://kichill.frecorp.fr
```

```powershell
npm run verifier -- https://kichill.frecorp.fr
```

Le jour où `kichill.com` est prêt : ajoute le domaine avec la même racine, remplace l'adresse dans `kichill/api/.env`,
puis installe un paquet fait avec `npm run paquet`. Les liens déjà envoyés gardent l'ancienne adresse : laisse le sous-domaine en place.

## Première installation

### 1. Préparer l'hébergement (cPanel)

1. **Domaines** : ajoute `kichill.com`. Décoche le partage de la racine et indique comme « racine du document » :
   `kichill/api/public`. C'est le point le plus important : avec un autre dossier, les mots de passe et les photos seraient publics.
2. **Sélectionner une version de PHP** : choisis 8.4 ou 8.5 (pas « native »), et coche `gd`, `pdo_mysql`, `mbstring` et `fileinfo`.
   Dans les options, mets `upload_max_filesize` et `post_max_size` à `16M`, et `memory_limit` à `256M`.
   Cette version vaut pour tout l'hébergement : si tu y as d'autres sites, vérifie d'abord qu'ils la supportent.
3. **Bases de données MySQL** : crée une base et un utilisateur, puis ajoute l'utilisateur à la base avec tous les privilèges.
4. **Comptes de messagerie** : crée `bonjour@kichill.com` (expéditeur) et `contact@kichill.com` (signalements).
5. **Certificat SSL** : crée celui de `kichill.com` et `www.kichill.com`, puis active la redirection HTTPS dans **Domaines**.

### 2. Préparer le paquet (sur ton ordinateur)

```powershell
npm run paquet
```

Compte trois à quatre minutes. Le fichier est dans `dist`.

### 3. Installer

1. **Gestionnaire de fichiers** : envoie le `.zip` dans ton dossier personnel (pas dans `public_html`).
2. **Terminal** (de cPanel) :

   ```bash
   unzip -q kichill-*.zip && bash kichill-nouveau/installer.sh
   ```

3. **Gestionnaire de fichiers** : ouvre `kichill/api/.env` (active « Afficher les fichiers cachés » dans les paramètres)
   et remplis les parties « À remplir ». Les mots de passe s'écrivent entre apostrophes.
4. **Terminal** :

   ```bash
   bash ~/kichill/installer.sh && rm -rf ~/kichill-nouveau ~/kichill-*.zip
   ```

5. **Tâches cron** : ajoute celle-ci, chaque minute. Elle rappelle les soirées la veille, prévient avant l'effacement des photos, puis les efface.

   ```bash
   cd ~/kichill/api && php artisan schedule:run > /dev/null 2>&1
   ```

### 4. Vérifier

Sur ton ordinateur :

```powershell
npm run verifier
```

Puis ouvre `https://kichill.com`, crée un compte et connecte-toi avec ton e-mail : si le code arrive, les e-mails marchent.

## Mettre à jour

`npm run paquet`, envoie le `.zip`, puis dans le Terminal :

```bash
unzip -q kichill-*.zip && bash kichill-nouveau/installer.sh && rm -rf ~/kichill-nouveau ~/kichill-*.zip
```

Le script sauvegarde la base, remplace la version, et garde les réglages et les photos. Le site est en pause quelques secondes.
Si quelque chose échoue, il remet la version d'avant.

## Changer un réglage

Modifie `kichill/api/.env`, puis lance `bash ~/kichill/installer.sh`. Sans cette commande, le changement est ignoré.

## Sauvegardes

Une fois par semaine, copie chez toi `kichill/sauvegardes` (la base, à chaque mise à jour) et `kichill/api/storage/app` (les photos).
Pour une copie récente de la base : phpMyAdmin, « Exporter ». o2switch fait aussi ses propres sauvegardes, mais demande de ne pas s'y fier.

Garde aussi une copie de `APP_KEY`, dans un gestionnaire de mots de passe : sans elle, tout le monde devrait se reconnecter.

## En cas de souci

- Les erreurs sont dans `kichill/api/storage/logs`.
- Traiter les signalements : par l'e-mail reçu, ou `cd ~/kichill/api && php artisan moderation:link`.
  Ce lien permet de retirer un contenu et d'exclure quelqu'un : ne le partage pas.
