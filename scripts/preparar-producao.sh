#!/bin/sh
# Prepara o banco de produção: aplica as migrações e cria o primeiro acesso.
# Uso: npm run preparar-producao
set -e

printf "Cole a DATABASE_URL do banco de produção (Neon) e aperte Enter: "
read -r URL
[ -z "$URL" ] && { echo "URL vazia, cancelado."; exit 1; }
export DATABASE_URL="$URL"

echo "\n1/2 Aplicando migrações..."
npx prisma migrate deploy

echo "\n2/2 Criando o acesso (negócio + usuário)..."
node scripts/criar-usuario.mjs
