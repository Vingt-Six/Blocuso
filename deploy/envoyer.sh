#!/usr/bin/env bash
# Depuis le Mac : npm run deploy -- ubuntu@ADRESSE   (l'adresse est retenue pour les fois suivantes)
# Vérifie le site, le construit, l'envoie, puis lance deploy/serveur.sh sur le serveur.
set -euo pipefail
cd "$(dirname "$0")/.."

memo=deploy/serveur.local # ignoré par Git
cible=${1:-$(cat "$memo" 2>/dev/null || true)}
if [[ ! $cible =~ ^[a-z_][a-z0-9_-]*@[A-Za-z0-9.-]+$ ]]; then
    echo "Indique ton serveur, par exemple : npm run deploy -- ubuntu@51.83.0.10"
    exit 1
fi

if grep -q "RESPONSABLE = 'À COMPLÉTER'" src/pages/privacy/PrivacyPage.jsx; then
    echo "Mets d'abord ton nom dans src/pages/privacy/PrivacyPage.jsx (politique de confidentialité)."
    exit 1
fi

journal=$(mktemp)
trap 'rm -f "$journal"' EXIT
etape() {
    printf '%s… ' "$1"
    shift
    if ! "$@" >"$journal" 2>&1; then
        echo "échec. Rien n'a été envoyé."
        tail -40 "$journal"
        exit 1
    fi
    echo "ok"
}
etape "Tests" npm test
etape "Construction du site" npm run build

# Liste précise de ce qui part : ni .env, ni server/data (tes comptes et cours locaux)
echo "Envoi vers ${cible}…"
COPYFILE_DISABLE=1 tar czf - --exclude server/data --exclude server/tests --exclude '*.local' --exclude .DS_Store \
    server dist deploy package.json package-lock.json |
    ssh "$cible" 'rm -rf blocuso-envoi && mkdir -m 700 blocuso-envoi && tar xzf - -C blocuso-envoi'
echo "$cible" >"$memo"

ssh -t "$cible" 'sudo bash blocuso-envoi/deploy/serveur.sh && rm -rf blocuso-envoi'
