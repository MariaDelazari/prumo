-- Usuário do banco só de dados, para a API rodar com o mínimo de poder:
--   - lê e grava os dados, mas não cria, altera nem apaga tabelas;
--   - no histórico (auditoria), só registra: não altera nem apaga o que já está lá.
-- As migrations continuam com o usuário principal (DB_USER). Pode rodar de novo: atualiza a
-- senha e as permissões. O nome e a senha vêm de DB_APP_USER e DB_APP_PASSWORD (no .env).
--
-- No servidor, na pasta do projeto (com DB_APP_USER e DB_APP_PASSWORD já no .env):
--   docker compose up -d db
--   docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < infra/usuario-app.sql
--   docker compose up -d api

\set ON_ERROR_STOP on
-- Sem as variáveis, ficam vazias (e o script para com a explicação abaixo).
\set usuario ''
\set senha ''
\getenv usuario DB_APP_USER
\getenv senha DB_APP_PASSWORD
SELECT :'usuario' <> '' AND length(:'senha') >= 16 AS configurado \gset
\if :configurado
\else
  \echo 'Defina DB_APP_USER e DB_APP_PASSWORD (16+ caracteres) no .env e rode "docker compose up -d db" antes.'
  \quit
\endif

BEGIN;
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', :'usuario', :'senha')
  WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'usuario') \gexec
SELECT format('ALTER ROLE %I WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD %L', :'usuario', :'senha') \gexec
SELECT format('GRANT CONNECT ON DATABASE %I TO %I', current_database(), :'usuario') \gexec
SELECT format('GRANT USAGE ON SCHEMA public TO %I', :'usuario') \gexec
SELECT format('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO %I', :'usuario') \gexec
SELECT format('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO %I', :'usuario') \gexec
-- O histórico só recebe registros novos; as migrations, só leitura.
SELECT format('REVOKE UPDATE, DELETE ON auditoria FROM %I', :'usuario') \gexec
SELECT format('REVOKE INSERT, UPDATE, DELETE ON migrations FROM %I', :'usuario') \gexec
-- Tabelas criadas por migrations futuras já nascem com as mesmas permissões.
SELECT format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO %I', current_user, :'usuario') \gexec
SELECT format('ALTER DEFAULT PRIVILEGES FOR ROLE %I IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO %I', current_user, :'usuario') \gexec
COMMIT;
\echo 'Usuário da API pronto. Agora: docker compose up -d api'
