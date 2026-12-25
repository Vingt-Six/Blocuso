#!/usr/bin/env bash
# Depuis le Mac : npm run sauvegarde
# Copie la base et les cours du serveur dans ~/Blocuso-sauvegardes.
set -euo pipefail
cible=$(cat "$(dirname "$0")/serveur.local" 2>/dev/null) || { echo "Mets d'abord le site en ligne : npm run deploy"; exit 1; }
dossier="$HOME/Blocuso-sauvegardes"
mkdir -p -m 700 "$dossier"
fichier="$dossier/blocuso-$(date +%Y-%m-%d-%H%M).tar.gz"
umask 077
trap 'rm -f "$fichier.partiel"' EXIT
ssh "$cible" 'sudo -n blocuso sauvegarde >&2 && sudo -n tar czf - -C / var/backups/blocuso var/lib/blocuso/uploads var/lib/blocuso/avatars' >"$fichier.partiel"
tar tzf "$fichier.partiel" >/dev/null # archive complète et lisible
mv "$fichier.partiel" "$fichier"
echo "Sauvegarde copiée : $fichier ($(du -h "$fichier" | cut -f1 | tr -d ' '))"
echo "Elle contient les données personnelles des étudiants : ne la partage pas."
# La politique de confidentialité promet 30 jours maximum
anciennes=$(find "$dossier" -name 'blocuso-*.tar.gz' -mtime +29)
[[ -z $anciennes ]] || printf 'À supprimer, elles ont 30 jours ou plus :\n%s\n' "$anciennes"
