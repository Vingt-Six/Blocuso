#!/usr/bin/env bash
# Sur le serveur (Ubuntu), lancé par « npm run deploy ». Installe tout la première fois,
# met seulement le site à jour les fois suivantes. Peut être relancé sans risque.
set -euo pipefail

APP=/opt/blocuso
ENV_FILE=${ENV_FILE:-/etc/blocuso/env}
DATA=/var/lib/blocuso
BACKUPS=/var/backups/blocuso
PORT=3001

titre() { printf '\n\033[1m%s\033[0m\n' "$1"; }

# ---------- Réglages ----------

lire() { # valeur actuelle d'un réglage
    [[ -f $ENV_FILE ]] || return 0
    sed -n "s/^$1=//p" "$ENV_FILE" | tail -1 | sed -E "s/^'(.*)'\$/\1/"
}

demander() { # demander NOM "question" [secret] : Entrée garde la valeur actuelle
    local actuel reponse
    actuel=$(lire "$1")
    if [[ ${3:-} == secret ]]; then
        read -rsp "$2${actuel:+ [Entrée = ne pas changer]} : " reponse || exit 1
        echo
    else
        read -rp "$2${actuel:+ [$actuel]} : " reponse || exit 1 # connexion coupée
    fi
    # Espaces autour d'un copier-coller
    reponse="${reponse#"${reponse%%[![:space:]]*}"}"
    reponse="${reponse%"${reponse##*[![:space:]]}"}"
    reponse=${reponse:-$actuel}
    if [[ $reponse == *"'"* ]]; then
        echo "L'apostrophe (') n'est pas possible ici. Choisis une valeur sans apostrophe."
        demander "$@"
        return
    fi
    printf -v "$1" '%s' "$reponse"
}

configurer() {
    local domaine ANTHROPIC_API_KEY GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS DOMAINE
    titre "Réglages du site"
    echo "Les clés et mots de passe ne s'affichent pas quand tu les colles : c'est normal."
    while true; do
        demander DOMAINE "Nom de domaine, sans https ni www (ex. blocuso.be)"
        domaine=$(tr 'A-Z' 'a-z' <<<"$DOMAINE")
        [[ $domaine =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ && $domaine != www.* ]] && break
        echo "Ce nom de domaine n'est pas valable."
    done
    while true; do
        demander ANTHROPIC_API_KEY "Clé Claude (une clé réservée au serveur)" secret
        [[ $ANTHROPIC_API_KEY == sk-ant-* ]] && break
        echo "Une clé Claude commence par sk-ant-."
    done
    echo
    echo "Connexion Google (Entrée pour passer). URI à autoriser chez Google :"
    echo "  https://$domaine/api/auth/google/callback"
    demander GOOGLE_CLIENT_ID "Google Client ID"
    GOOGLE_CLIENT_SECRET=
    [[ -z $GOOGLE_CLIENT_ID ]] || demander GOOGLE_CLIENT_SECRET "Google Client Secret" secret
    echo
    echo "Boîte mail qui envoie les codes (Entrée pour passer : l'inscription par email restera fermée)."
    demander SMTP_USER "Adresse mail (ex. contact@$domaine)"
    SMTP_HOST= SMTP_PORT= SMTP_PASS=
    if [[ -n $SMTP_USER ]]; then
        demander SMTP_HOST "Serveur SMTP (donné par ton hébergeur mail)"
        demander SMTP_PORT "Port SMTP (465 le plus souvent)"
        demander SMTP_PASS "Mot de passe de cette boîte" secret
    fi

    local neuf
    neuf=$(mktemp "$ENV_FILE.XXXXXX")
    {
        # Les autres réglages ajoutés à la main dans ce fichier sont gardés
        [[ ! -f $ENV_FILE ]] || grep -vE '^(DOMAINE|APP_URL|ANTHROPIC_API_KEY|GOOGLE_CLIENT_ID|GOOGLE_CLIENT_SECRET|SMTP_HOST|SMTP_PORT|SMTP_USER|SMTP_PASS|NODE_ENV|PORT|DATA_DIR|TRUST_PROXY)=' "$ENV_FILE" || true
        [[ -f $ENV_FILE ]] || printf '%s\n' "CLAUDE_MODEL='claude-haiku-5-5'" "AI_GLOBAL_DAILY_LIMIT='50'" "SCRYPT_MAX_CONCURRENT='1'"
        printf "%s='%s'\n" DOMAINE "$domaine" APP_URL "https://$domaine" ANTHROPIC_API_KEY "$ANTHROPIC_API_KEY" \
            GOOGLE_CLIENT_ID "$GOOGLE_CLIENT_ID" GOOGLE_CLIENT_SECRET "$GOOGLE_CLIENT_SECRET" \
            SMTP_HOST "$SMTP_HOST" SMTP_PORT "${SMTP_PORT:-465}" SMTP_USER "$SMTP_USER" SMTP_PASS "$SMTP_PASS" \
            NODE_ENV production PORT "$PORT" DATA_DIR "$DATA" TRUST_PROXY 1
    } >"$neuf"
    chmod 640 "$neuf"
    [[ $EUID -ne 0 ]] || chown root:blocuso "$neuf"
    mv "$neuf" "$ENV_FILE"
}

# ---------- Installation ----------

installer_logiciels() {
    export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a
    titre "Installation des logiciels (quelques minutes)"
    apt-get update -qq
    apt-get install -yqq curl gpg ca-certificates ufw unattended-upgrades >/dev/null
    install -d -m 755 /etc/apt/keyrings
    # Dépôts officiels de Node.js 24 et de Caddy (le proxy HTTPS)
    curl -fsSL https://deb.nodesource.com/gpgkey/nodesource.gpg.key | gpg --dearmor --yes -o /etc/apt/keyrings/nodesource.gpg
    echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_24.x nodistro main" >/etc/apt/sources.list.d/nodesource.list
    curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /etc/apt/keyrings/caddy.gpg
    echo "deb [signed-by=/etc/apt/keyrings/caddy.gpg] https://dl.cloudsmith.io/public/caddy/stable/deb/debian any-version main" >/etc/apt/sources.list.d/caddy.list
    chmod 644 /etc/apt/keyrings/*.gpg
    apt-get update -qq
    apt-get install -yqq nodejs caddy >/dev/null
    # Correctifs de sécurité d'Ubuntu, automatiques
    printf 'APT::Periodic::Update-Package-Lists "1";\nAPT::Periodic::Unattended-Upgrade "1";\n' >/etc/apt/apt.conf.d/20auto-upgrades
}

ajouter_reserve() { # petit serveur : 2 Go de disque servent de mémoire de secours en cas de pic
    (($(awk '/^MemTotal/ { print $2 }' /proc/meminfo) < 3000000)) || return 0
    [[ -z $(swapon --show --noheadings) && ! -e /swapfile ]] || return 0
    fallocate -l 2G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile >/dev/null
    swapon /swapfile
    echo '/swapfile none swap sw 0 0' >>/etc/fstab
    echo "Mémoire de secours ajoutée (2 Go)."
}

proteger_serveur() {
    titre "Protection du serveur"
    local port cles
    ufw allow OpenSSH >/dev/null # toujours en premier : ne jamais se fermer la porte
    while read -r port; do ufw allow "$port/tcp" >/dev/null; done < <(sshd -T | awk '$1 == "port" { print $2 }')
    ufw allow 80/tcp >/dev/null
    ufw allow 443 >/dev/null
    ufw --force enable >/dev/null
    echo "Pare-feu : seuls SSH et le site sont ouverts."

    # Connexion par mot de passe coupée seulement si une clé SSH est déjà en place
    cles=$(getent passwd "${SUDO_USER:-root}" | cut -d: -f6)/.ssh/authorized_keys
    if [[ -f $cles ]] && ssh-keygen -lf "$cles" >/dev/null 2>&1; then
        printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\n' >/etc/ssh/sshd_config.d/00-blocuso.conf
        if sshd -t; then
            systemctl reload ssh
            echo "SSH : connexion par clé uniquement."
        else
            rm /etc/ssh/sshd_config.d/00-blocuso.conf
        fi
    else
        echo "⚠️  Pas de clé SSH trouvée : la connexion par mot de passe reste ouverte (voir deploy/GUIDE.md, étape 3)."
    fi
}

preparer_dossiers() {
    id blocuso >/dev/null 2>&1 || useradd --system --home-dir "$DATA" --shell /usr/sbin/nologin blocuso
    install -d -m 755 "$APP" "$APP/versions"
    install -d -m 750 -o root -g blocuso "$(dirname "$ENV_FILE")"
    install -d -m 700 -o blocuso -g blocuso "$DATA" "$BACKUPS"
}

ecrire_services() {
    local domaine
    domaine=$(lire DOMAINE)
    cat >/etc/systemd/system/blocuso.service <<UNIT
[Unit]
Description=Site Blocuso
After=network-online.target
Wants=network-online.target

[Service]
User=blocuso
WorkingDirectory=$APP/actuel
ExecStart=/usr/bin/node --env-file=$ENV_FILE server/index.js
Restart=always
RestartSec=3
MemoryMax=80%
UMask=0077
# Même piraté, le site ne peut écrire que dans ses données
ProtectSystem=strict
ReadWritePaths=$DATA
ProtectHome=true
PrivateTmp=true
PrivateDevices=true
NoNewPrivileges=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictSUIDSGID=true
LockPersonality=true
CapabilityBoundingSet=

[Install]
WantedBy=multi-user.target
UNIT
    cat >/etc/systemd/system/blocuso-sauvegarde.service <<UNIT
[Unit]
Description=Sauvegarde de la base Blocuso

[Service]
Type=oneshot
User=blocuso
UMask=0077
WorkingDirectory=$APP/actuel
ExecStart=/usr/bin/node server/scripts/backup.js $DATA $BACKUPS
UNIT
    cat >/etc/systemd/system/blocuso-sauvegarde.timer <<UNIT
[Unit]
Description=Sauvegarde Blocuso chaque nuit

[Timer]
OnCalendar=*-*-* 03:30
Persistent=true

[Install]
WantedBy=timers.target
UNIT
    # 33 Mo : un cours de 30 Mo et son enveloppe
    cat >/etc/caddy/Caddyfile <<CADDY
$domaine {
	encode zstd gzip
	request_body {
		max_size 33MiB
	}
	reverse_proxy 127.0.0.1:$PORT
}

www.$domaine {
	redir https://$domaine{uri} permanent
}
CADDY
    caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 || { echo "Réglage HTTPS invalide."; exit 1; }
    cat >/usr/local/bin/blocuso <<'CMD'
#!/usr/bin/env bash
# Petites commandes du serveur : sudo blocuso …
[[ $EUID -eq 0 ]] || exec sudo "$0" "$@"
cd /opt/blocuso/actuel || exit 1
case ${1:-} in
    admin) exec runuser -u blocuso -- node --env-file=/etc/blocuso/env server/scripts/create-admin.js ;;
    config) exec bash deploy/serveur.sh config ;;
    journal) exec journalctl -u blocuso -n 80 --no-pager ;;
    statut) systemctl --no-pager --lines=0 status blocuso caddy; df -h / ;;
    sauvegarde) systemctl start blocuso-sauvegarde && echo "Sauvegarde faite." ;;
    *) echo "sudo blocuso admin | config | journal | statut | sauvegarde" ;;
esac
CMD
    chmod 755 /usr/local/bin/blocuso
    systemctl daemon-reload
    systemctl enable -q blocuso caddy
    systemctl enable -q --now blocuso-sauvegarde.timer
}

# ---------- Mise à jour ----------

repond() { # le site répond-il ? (jusqu'à 20 secondes)
    local _
    for _ in $(seq 20); do
        curl -fsS -o /dev/null --max-time 2 "http://127.0.0.1:$PORT/api/auth/config" 2>/dev/null && return 0
        sleep 1
    done
    return 1
}

publier() {
    local source version
    source=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
    version="$APP/versions/$(date +%Y%m%d-%H%M%S)"
    titre "Mise en place du site"
    mkdir "$version"
    cp -R "$source/server" "$source/dist" "$source/deploy" "$source/package.json" "$source/package-lock.json" "$version/"
    chown -R root:root "$version"
    chmod -R u=rwX,go=rX "$version"
    # Avant de toucher au site en ligne : si ça échoue, l'ancienne version continue
    (cd "$version" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund --loglevel=error)
    ln -sfn "$version" "$APP/actuel"
}

remettre() { # remettre ANCIENNE : revient à la version d'avant, et à sa base si elle a été sauvegardée
    systemctl stop blocuso
    if [[ -n ${2:-} ]]; then
        rm -f "$DATA"/blocuso.db-wal "$DATA"/blocuso.db-shm
        install -m 600 -o blocuso -g blocuso "$2" "$DATA/blocuso.db"
    fi
    ln -sfn "$1" "$APP/actuel"
    systemctl start blocuso
    if repond; then echo "❌ La mise à jour a échoué : l'ancienne version est remise en ligne."
    else echo "❌ La mise à jour a échoué et l'ancienne version ne répond pas non plus. Regarde : sudo blocuso journal"; fi
    exit 1
}

demarrer() { # demarrer [ANCIENNE]
    local ancienne=${1:-} copie=
    if [[ -d $ancienne && -f $DATA/blocuso.db ]]; then
        # Site arrêté quelques secondes : la copie contient tout, et permet de revenir en arrière
        systemctl stop blocuso
        systemctl start blocuso-sauvegarde || remettre "$ancienne"
        copie=$(find "$BACKUPS" -name 'blocuso-*.db' | sort | tail -1)
    fi
    systemctl restart blocuso
    if ! repond; then
        journalctl -u blocuso -n 30 --no-pager
        [[ ! -d $ancienne ]] || remettre "$ancienne" "$copie"
        echo "❌ Le site ne démarre pas. Le message ci-dessus dit pourquoi."
        exit 1
    fi
    systemctl reload-or-restart caddy
    # On garde les 3 dernières versions
    find "$APP/versions" -mindepth 1 -maxdepth 1 -type d | sort -r | tail -n +4 | xargs -r rm -rf
}

bilan() {
    local domaine ip
    domaine=$(lire DOMAINE)
    titre "Vérification"
    for ip in 1 2 3 4 5 6; do
        if curl -fsS -o /dev/null --max-time 5 "https://$domaine/api/auth/config" 2>/dev/null; then
            echo "✅ En ligne : https://$domaine"
            return
        fi
        sleep 5
    done
    echo "Le site tourne sur le serveur, mais https://$domaine ne répond pas encore."
    echo "Vérifie chez ton vendeur de domaine que $domaine et www.$domaine pointent (type A) vers : $(hostname -I | cut -d' ' -f1)"
    echo "Après un changement, ça peut prendre quelques heures. Le HTTPS s'active ensuite tout seul."
}

main() {
    [[ $EUID -eq 0 ]] || { echo "À lancer avec sudo."; exit 1; }
    local ancienne
    ancienne=$(readlink -f "$APP/actuel" 2>/dev/null || true)
    if [[ ${1:-} == config ]]; then
        configurer
        ecrire_services
        demarrer
        bilan
        return
    fi
    if ! command -v caddy >/dev/null || [[ $(node -v 2>/dev/null) != v24.* ]]; then installer_logiciels; fi
    ajouter_reserve
    preparer_dossiers
    [[ -f $ENV_FILE ]] || configurer
    publier
    ecrire_services
    proteger_serveur
    demarrer "$ancienne"
    bilan
}

if [[ ${BASH_SOURCE[0]} == "$0" ]]; then main "$@"; fi
