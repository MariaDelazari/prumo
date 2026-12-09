# Prumo

Sistema de gestão financeira pessoal. Monólito modular: API em Node + Express + TypeORM,
frontend em React + Ant Design e PostgreSQL.

As decisões de arquitetura e as regras do projeto estão em [docs/arquitetura.md](docs/arquitetura.md).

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

O Prumo tem um único usuário, criado pelo comando acima. Para redefinir a senha
(até a recuperação por e-mail existir):

```bash
npm run usuario -- redefinir-senha --email voce@exemplo.com
```

Isso encerra todas as sessões abertas.
