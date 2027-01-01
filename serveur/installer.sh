#!/usr/bin/env bash
# Installe Kichill sur l'hébergement, ou le met à jour. À lancer dans le Terminal de cPanel :
#   depuis le paquet : installe la nouvelle version, en gardant les réglages (.env) et les photos (storage) ;
#   depuis ~/kichill : applique les réglages modifiés dans .env.
set -euo pipefail

app="${KICHILL_DIR:-$HOME/kichill}"
updating=''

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
    file="$app/sauvegardes/base-$(date +%Y%m%d-%H%M%S).sql.gz"
    database mysqldump --single-transaction --no-tablespaces | gzip > "$file" \
        || { rm -f "$file"; stop "la base n'a pas pu être sauvegardée. Rien n'a été changé."; }
    chmod 600 "$file"
    echo "Base sauvegardée : $file"
    # On garde les dix dernières.
    ls -1t "$app"/sauvegardes/base-*.sql.gz | tail -n +11 | xargs -r rm -f
}

# La mise à jour a échoué : on remet la version d'avant, avec les photos.
roll_back() {
    [ -n "$updating" ] || return 0
    updating=''
    echo
    echo "La mise à jour a échoué : je remets la version d'avant."
    cd "$app"
    # Selon le moment de l'échec, la version d'avant a déjà bougé ou non, et ses photos aussi.
    if [ -d ancien ]; then
        if [ ! -d ancien/storage ]; then mv api/storage ancien/storage; fi
        rm -rf echec
        if [ -d api ]; then mv api echec; fi
        mv ancien api
    fi
    (cd api && php artisan optimize > /dev/null && php artisan up) || true
    echo "Le site tourne de nouveau avec l'ancienne version. Si besoin, la base d'avant est dans $app/sauvegardes."
}

place_files() {
    local source="$1"

    # Sans .env, ce n'est pas une installation, par exemple une copie du dépôt : on la met de côté.
    if [ -f "$app/api/artisan" ] && [ -f "$app/api/.env" ]; then
        echo "Mise à jour…"
        save_database
        (cd "$app/api" && php artisan down --retry=30) || true
        rm -rf "$app/ancien"
        updating=1
        mv "$app/api" "$app/ancien"
        mv "$source/api" "$app/api"
        cp -p "$app/ancien/.env" "$app/api/.env"
        rm -rf "$app/api/storage"
        mv "$app/ancien/storage" "$app/api/storage"
    else
        echo "Première installation…"
        # cPanel crée le dossier en ajoutant le domaine.
        if [ -e "$app/api" ]; then mv "$app/api" "$app/avant-$(date +%Y%m%d-%H%M%S)"; fi
        mv "$source/api" "$app/api"
        cp "$source/env.exemple" "$app/api/.env"
        chmod 600 "$app/api/.env"
    fi

    cp "$source/installer.sh" "$app/installer.sh"
}

main() {
    local source name
    source="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    trap roll_back EXIT

    check_php
    mkdir -p "$app/sauvegardes"
    chmod 700 "$app/sauvegardes"
    app="$(cd "$app" && pwd)"

    if [ "$source" != "$app" ] && [ -f "$source/api/artisan" ]; then place_files "$source"; fi
    [ -f "$app/api/.env" ] || stop "Kichill n'est pas installé dans $app."

    cd "$app/api"
    setting APP_NAME > /dev/null 2>&1 || stop "le fichier $app/api/.env contient une erreur. Un mot de passe s'écrit entre apostrophes : DB_PASSWORD='…'"
    php artisan config:clear > /dev/null
    if [ -z "$(setting APP_KEY)" ]; then php artisan key:generate --force > /dev/null; fi

    for name in DB_DATABASE DB_USERNAME DB_PASSWORD; do
        if [ -z "$(setting $name)" ]; then
            echo
            echo "Fichiers en place. Il reste à remplir les réglages : $app/api/.env"
            echo "Puis relance : bash $app/installer.sh"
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
    updating=''

    echo
    echo "Kichill est en place : $(setting APP_URL)"
    for name in MAIL_HOST MAIL_PASSWORD LEGAL_EDITOR PRIVACY_CONTACT; do
        if [ -z "$(setting $name)" ]; then echo "  À remplir dans .env : $name"; fi
    done
}

# Tout est lu avant d'être lancé : le script peut se remplacer lui-même.
main "$@"
exit 0
