# Prumo

Sistema de gestão financeira pessoal. Monólito modular: API em Node + Express + TypeORM,
frontend em React + Ant Design e PostgreSQL.

## Requisitos

- Node.js 26 (`nvm use` lê a versão do arquivo `.nvmrc`)
- Docker com Docker Compose

## Primeira execução

```bash
nvm use
npm install

cp .env.example .env
# edite o .env e preencha DB_PASSWORD (ex.: openssl rand -base64 24)

npm run db:up              # sobe o Postgres de desenvolvimento e o de testes
npm run migration:run      # cria as tabelas
npm run usuario -- criar --email voce@exemplo.com   # pede a senha no terminal
```

## Dia a dia

```bash
npm run db:up       # bancos (se não estiverem no ar)
npm run dev:api     # API em http://127.0.0.1:3340
npm run dev:web     # frontend em http://localhost:5173
```

Abra http://localhost:5173. O Vite repassa as chamadas `/api` para a API.

## Verificações (as mesmas do CI)

```bash
npm run format:check
npm run lint
npm run typecheck
npm test            # precisa do banco de testes no ar (npm run db:up)
npm run build
```

Os testes usam sempre o banco descartável `prumo_test` (porta 5451, em memória).
Eles nunca tocam no banco de desenvolvimento.

## Migrations

O schema do banco só muda por migrations. Nunca use `synchronize`.

```bash
# 1. altere ou crie a entidade (e registre-a em apps/api/src/database/data-source.ts)
# 2. gere a migration a partir da diferença:
npm run migration:generate -w @prumo/api -- src/database/migrations/NomeDaMudanca
# 3. revise o SQL gerado e troque a 1ª linha por `import type { ... } from "typeorm"`
# 4. aplique:
npm run migration:run
```

O CI falha se alguma entidade mudar sem a migration correspondente.

## Usuário e senha

O primeiro usuário (administrador) é criado pelo comando acima; os outros, pela tela
Configurações › Usuários. Com `--gerar-senha`, o comando cria uma senha forte e mostra uma
única vez (troque depois em Perfil › Senha e 2FA). Para redefinir uma senha esquecida:

```bash
npm run usuario -- redefinir-senha --email voce@exemplo.com
```

Isso encerra todas as sessões abertas. Com o e-mail (SMTP) configurado no `.env`, a tela de
login também oferece "Esqueci minha senha".

No servidor (Docker), o mesmo comando roda dentro do contêiner, e o cadastro inicial
(subcategorias, bancos, contas e formas de pagamento) vem de um arquivo SQL:

```bash
docker compose exec -it api node apps/api/dist/scripts/usuario.js criar --email voce@exemplo.com --gerar-senha
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < infra/cadastro-inicial.sql
```

## Usuário do banco só de dados (servidor, recomendado)

Por padrão a API usa o usuário principal do banco (`DB_USER`), que pode tudo. Com um usuário
só de dados, uma falha na API não consegue apagar tabelas, mexer no schema nem adulterar o
histórico (ele só registra). As migrations continuam com o principal.

1. No `.env`, acrescente `DB_APP_USER=prumo_app` e `DB_APP_PASSWORD=` com uma senha forte
   (ex.: `openssl rand -hex 16`).
2. Crie o usuário e suba a API com ele:

```bash
docker compose up -d db
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < infra/usuario-app.sql
docker compose up -d api
```

Para voltar ao usuário principal, apague as duas linhas do `.env` e rode `docker compose up -d`.

## Backup do banco (servidor)

O serviço `backup` do `docker-compose.yml` copia o banco uma vez por dia para
`dados/backups/prumo-AAAA-MM-DD.dump` e guarda os últimos 14 dias. Copie essa pasta para
fora do servidor de vez em quando: o backup no mesmo disco não protege contra perder o disco.
Os arquivos são gravados pelo contêiner como root, então copiá-los pede `sudo`.

Para restaurar um dia (substitui o que está no banco):

```bash
docker compose exec -T db sh -c 'pg_restore --clean --if-exists -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < dados/backups/prumo-AAAA-MM-DD.dump
```
