# Arquitetura do Prumo

Documento curto com o que precisa ser entendido para mexer no projeto com segurança.
Cada decisão tem o seu porquê.

## Estrutura

```
apps/api        API (Express + TypeORM)
apps/web        Frontend (React + Vite + Ant Design)
packages/shared Schemas Zod e tipos usados pelo front e pela API
infra/          Docker de desenvolvimento
docs/           Este documento
```

### API

```
src/
├─ app.ts               monta o Express: segurança, rotas, tratamento de erros
├─ server.ts            conecta ao banco e sobe o servidor
├─ config/env.ts        variáveis de ambiente validadas no boot
├─ database/            DataSource, nomes snake_case e migrations
├─ shared/              erros, logger e middlewares HTTP
├─ modules/<modulo>/    uma pasta por assunto (ex.: auth)
└─ scripts/             comandos administrativos
```

Dentro de um módulo, cada arquivo tem um papel fixo:

| Arquivo         | Responsabilidade                                       |
| --------------- | ------------------------------------------------------ |
| `*.entity.ts`   | Tabela do banco (TypeORM)                              |
| `*.routes.ts`   | Endpoints: valida a entrada, chama o service, responde |
| `*.service.ts`  | Regras de negócio e transações                         |
| `*.test.ts`     | Testes unitários                                       |
| `*.int.test.ts` | Testes de integração (HTTP + Postgres real)            |

Regras:

1. Regra de negócio fica só no service. As rotas não decidem nada.
2. Não existem classes de repositório, interfaces nem factories: o service usa os
   repositórios do próprio TypeORM. Como os testes usam um Postgres real, não há o que simular.
3. Um módulo usa outro chamando o service dele, nunca mexendo nas tabelas do outro.
4. As respostas são montadas explicitamente; uma entidade nunca é devolvida crua
   (evita vazar campos como `senhaHash`).
5. Arquivo ou código só existe se for usado agora.

### Frontend

```
src/
├─ app/            providers, rotas, layout e tema
├─ components/     componentes visuais reutilizáveis
├─ lib/            cliente HTTP
└─ features/<x>/   telas e chamadas à API de cada assunto
```

As chamadas à API ficam em `features/<x>/api.ts`, como hooks do TanStack Query.
Estilos usam CSS Modules (`*.module.css`) e os tokens do tema em `app/tema.ts`.

## Decisões

| Decisão                                                                         | Motivo                                                                                                                          |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Sessão em cookie `HttpOnly` + `SameSite=Strict`, token guardado só como hash    | JavaScript não lê o cookie (protege contra XSS), a sessão pode ser revogada no logout e um vazamento do banco não expõe sessões |
| Front e API no mesmo endereço (`/api`)                                          | Dispensa CORS e reforça a proteção contra CSRF                                                                                  |
| Senha com argon2id                                                              | Algoritmo recomendado pela OWASP                                                                                                |
| Mesma resposta para e-mail inexistente e senha errada, com tempo constante      | Impede descobrir quais e-mails existem                                                                                          |
| Bloqueio progressivo por conta (1, 2, 4… até 60 min) + limite por IP            | Força bruta fica inviável, sem bloqueio definitivo                                                                              |
| `synchronize` e `migrationsRun` desligados; API não sobe com migration pendente | O schema muda só por migrations revisadas                                                                                       |
| Entidades registradas explicitamente no `data-source.ts`                        | Fica visível num lugar só quais tabelas existem                                                                                 |
| TypeScript 6 (não 7)                                                            | O `typescript-eslint` ainda não suporta o 7, e os decorators do TypeORM são o ponto sensível da versão nova                     |
| IDs UUID v7 (`uuidv7()` do Postgres 18)                                         | Não revelam a quantidade de registros e mantêm boa ordem no índice                                                              |
| Datas de negócio como `date`, momentos como `timestamptz` (UTC)                 | Evita erros de fuso horário                                                                                                     |
| Valores em dinheiro em centavos inteiros (`BIGINT`)                             | Sem erros de arredondamento de ponto flutuante. Entra na Fase 1                                                                 |

## Segurança já implementada

- Headers de segurança (helmet), CSP restritiva na API e `Cache-Control: no-store`
- Recusa de requisições que alteram dados vindas de outra origem
- Validação de toda entrada com Zod, recusando campos desconhecidos
- Erros internos nunca expostos: o cliente recebe uma mensagem genérica e um `requestId`
- Logs sem headers, cookies ou corpo das requisições
- Banco de desenvolvimento acessível só em localhost
- Segredos apenas no `.env`, que não vai para o Git
