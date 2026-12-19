#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
compose=(sudo docker compose -f docker-compose.yml -f docker-compose.prod.yml)
backup_dir="$HOME/booknest-backups"
umask 077
mkdir -p "$backup_dir"
backup="$backup_dir/booknest-$(date -u +%Y%m%dT%H%M%SZ).dump"

"${compose[@]}" exec -T db pg_dump -U booknest -Fc booknest > "$backup"
test -s "$backup"
restore_db="booknest_restore_$(date -u +%Y%m%d%H%M%S)_$(openssl rand -hex 2)"
"${compose[@]}" exec -T db createdb -U booknest "$restore_db"
"${compose[@]}" exec -T db pg_restore -U booknest -d "$restore_db" --no-owner --no-privileges < "$backup"

sql='SELECT (SELECT count(*) FROM books), (SELECT count(*) FROM users), (SELECT count(*) FROM loans);'
original="$(printf '%s\n' "$sql" | "${compose[@]}" exec -T db psql -U booknest -d booknest -At -v ON_ERROR_STOP=1)"
restored="$(printf '%s\n' "$sql" | "${compose[@]}" exec -T db psql -U booknest -d "$restore_db" -At -v ON_ERROR_STOP=1)"
if [[ "$original" != "$restored" ]]; then
    echo "Restore mismatch: original=$original restored=$restored" >&2
    exit 1
fi

printf 'backup=%s\nbytes=%s\nrestore_db=%s\nbooks|users|loans=%s\n' \
    "$backup" "$(stat -c %s "$backup")" "$restore_db" "$restored"
