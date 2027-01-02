#!/usr/bin/env bash
# Installe Kichill sur l'hébergement, ou le met à jour. À lancer dans le dossier du projet :
#   git pull && bash serveur/installer.sh
# À relancer aussi après avoir modifié api/.env. Les réglages (.env) et les photos (storage) ne sont jamais touchés.
set -euo pipefail

app=''
paused=''

stop() {
    echo
    echo "ARRÊT : $1"
    exit 1
}

# La valeur d'un réglage de .env, lue comme Laravel la lit.
setting() {
    php -r 'require $argv[1]."/vendor/autoload.php"; echo Dotenv\Dotenv::parse(file_get_contents($argv[1]."/.env"))[$argv[2]] ?? "";' "$app/api" "$1"
}

# Lance un programme de MariaDB (mysql, mysqldump) avec les réglages de la base.
database() {
    local program="$1"
    shift
    MYSQL_PWD="$(setting DB_PASSWORD)" "$program" --host="$(setting DB_HOST)" --port="$(setting DB_PORT)" --user="$(setting DB_USERNAME)" "$@" "$(setting DB_DATABASE)"
}

check_php() {
    php -r 'exit(PHP_VERSION_ID >= 80401 ? 0 : 1);' \
        || stop "il faut PHP 8.4 ou 8.5, et le Terminal utilise $(php -r 'echo PHP_VERSION;'). Change-le dans cPanel, « Sélectionner une version de PHP »."
    for extension in gd pdo_mysql mbstring fileinfo openssl; do
        php -r "exit(extension_loaded('$extension') ? 0 : 1);" \
            || stop "l'extension PHP « $extension » manque. Coche-la dans cPanel, « Sélectionner une version de PHP »."
    done
}

save_database() {
    local file
    mkdir -p "$app/sauvegardes"
    chmod 700 "$app/sauvegardes"
    file="$app/sauvegardes/base-$(date +%Y%m%d-%H%M%S).sql.gz"
    database mysqldump --single-transaction --no-tablespaces | gzip > "$file" \
        || { rm -f "$file"; stop "la base n'a pas pu être sauvegardée. Rien n'a été changé."; }
    chmod 600 "$file"
    echo "Base sauvegardée : $file"
    # On garde les dix dernières.
    ls -1t "$app"/sauvegardes/base-*.sql.gz | tail -n +11 | xargs -r rm -f
}

# Le site compilé, déposé sur GitHub par « npm run publier ». D'abord depuis l'origine de cette copie, si elle en a une.
fetch_site() {
    local url origin
    origin="$(git -C "$app" remote get-url origin 2> /dev/null || true)"
    for url in "$origin" https://github.com/Ultra2000/Viens.git; do
        [ -n "$url" ] || continue
        rm -rf "$app/site-nouveau"
        if GIT_TERMINAL_PROMPT=0 git clone --quiet --depth 1 --branch site "$url" "$app/site-nouveau" 2> /dev/null; then break; fi
    done
    [ -f "$app/site-nouveau/web/index.html" ] \
        || stop "le site compilé n'a pas pu être récupéré sur GitHub. Sur ton ordinateur : npm run publier"
}

place_site() {
    rm -rf "$app/api/web" "$app/api/public/_expo" "$app/api/public/assets"
    mv "$app/site-nouveau/web" "$app/api/web"
    mv "$app/site-nouveau/public/_expo" "$app/site-nouveau/public/assets" "$app/api/public/"
}

install_dependencies() {
    local composer
    composer="$(command -v composer || true)"
    if [ -z "$composer" ] && [ -f /opt/cpanel/composer/bin/composer ]; then composer=/opt/cpanel/composer/bin/composer; fi
    [ -n "$composer" ] || stop "Composer est introuvable sur ce serveur."
    # Ces fichiers décrivent la version d'avant : ils sont refaits plus bas.
    rm -f "$app"/api/bootstrap/cache/*.php
    # Un fichier PHP est lancé avec le PHP vérifié plus haut, pas avec un autre.
    if head -n 1 "$composer" | grep -q php; then set -- php "$composer"; else set -- "$composer"; fi
    (cd "$app/api" && "$@" install --no-dev --optimize-autoloader --no-interaction --no-progress --quiet) \
        || stop "les dépendances PHP n'ont pas pu être installées."
}

finish() {
    rm -rf "$app/site-nouveau"
    if [ -n "$paused" ]; then
        echo "Le site est en pause. Corrige, puis relance : bash serveur/installer.sh"
    fi
}

main() {
    local name
    app="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
    [ -f "$app/api/artisan" ] || stop "le dossier api est introuvable dans $app."
    trap finish EXIT

    check_php
    fetch_site

    if [ -f "$app/api/.env" ]; then
        # Déjà installé : la base a ses tables. On la sauvegarde avant de la modifier.
        if [ -f "$app/api/vendor/autoload.php" ] && database mysql -e 'select 1 from migrations limit 1' > /dev/null 2>&1; then
            save_database
            (cd "$app/api" && php artisan down --retry=30 > /dev/null) || true
            paused=1
        fi
    else
        sed "s/kichill\.com/$(cat "$app/site-nouveau/adresse")/g" "$app/serveur/env.exemple" > "$app/api/.env"
        chmod 600 "$app/api/.env"
    fi

    echo "Dépendances PHP (une à deux minutes la première fois)…"
    install_dependencies
    place_site

    cd "$app/api"
    setting APP_NAME > /dev/null 2>&1 || stop "le fichier $app/api/.env contient une erreur. Un mot de passe s'écrit entre apostrophes : DB_PASSWORD='…'"
    if [ -z "$(setting APP_KEY)" ]; then php artisan key:generate --force > /dev/null; fi

    for name in DB_DATABASE DB_USERNAME DB_PASSWORD; do
        if [ -z "$(setting $name)" ]; then
            echo
            echo "Fichiers en place. Il reste à remplir les réglages : $app/api/.env"
            echo "Puis relance : bash serveur/installer.sh"
            return 0
        fi
    done

    database mysql -e 'select 1' > /dev/null \
        || stop "la base ne répond pas avec ces réglages. Vérifie DB_DATABASE, DB_USERNAME et DB_PASSWORD dans $app/api/.env, et que l'utilisateur est bien ajouté à la base dans cPanel."
    php artisan migrate --force
    # Dans cet ordre : sans vider les vues, la version texte des e-mails modifiés resterait l'ancienne.
    php artisan optimize:clear > /dev/null
    php artisan optimize > /dev/null
    php artisan up > /dev/null
    paused=''

    echo
    echo "Kichill est en place : $(setting APP_URL)"
    for name in MAIL_HOST MAIL_PASSWORD LEGAL_EDITOR PRIVACY_CONTACT; do
        if [ -z "$(setting $name)" ]; then echo "  À remplir dans .env : $name"; fi
    done
}

# Tout est lu avant d'être lancé : « git pull » peut remplacer le script sans le gêner.
main "$@"
exit 0
