#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
if [[ -e .env ]]; then
    echo '.env already exists; leaving it unchanged'
    exit 0
fi

umask 077
db_password="$(openssl rand -hex 24)"
secret_key="$(openssl rand -hex 48)"
printf 'POSTGRES_DB=booknest\nPOSTGRES_USER=booknest\nPOSTGRES_PASSWORD=%s\nSECRET_KEY=%s\nWEB_PORT=8080\n' \
    "$db_password" "$secret_key" > .env
chmod 600 .env
echo '.env created with independent random production secrets (mode 600)'
