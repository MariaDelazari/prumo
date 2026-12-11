import "reflect-metadata";
import "./tipos-pg.ts";
import path from "node:path";
import { DataSource } from "typeorm";
import { env } from "../config/env.ts";
import { Anexo } from "../modules/anexos/anexo.entity.ts";
import { Auditoria } from "../modules/auditoria/auditoria.entity.ts";
import { Sessao } from "../modules/auth/sessao.entity.ts";
import { RegraImportacao } from "../modules/importacao/regra.entity.ts";
import { DonoSubscriber } from "./dono.subscriber.ts";
import { GrupoPermissao } from "../modules/usuarios/grupo.entity.ts";
import { Usuario } from "../modules/auth/usuario.entity.ts";
import { Fatura } from "../modules/cartoes/fatura.entity.ts";
import { Categoria } from "../modules/categorias/categoria.entity.ts";
import { Conta } from "../modules/contas/conta.entity.ts";
import { FormaPagamento } from "../modules/formas-pagamento/forma-pagamento.entity.ts";
import { Idempotencia } from "../modules/idempotencia/idempotencia.entity.ts";
import { Instituicao } from "../modules/instituicoes/instituicao.entity.ts";
import { Lancamento } from "../modules/lancamentos/lancamento.entity.ts";
import { Parcela } from "../modules/lancamentos/parcela.entity.ts";
import { Movimentacao } from "../modules/movimentacoes/movimentacao.entity.ts";
import { Meta, MetaParte, MetaParticipante, MovimentoMeta } from "../modules/metas/meta.entity.ts";
import { Orcamento } from "../modules/orcamentos/orcamento.entity.ts";
import { Pessoa } from "../modules/pessoas/pessoa.entity.ts";
import { Recorrencia } from "../modules/recorrencias/recorrencia.entity.ts";
import { Transferencia } from "../modules/transferencias/transferencia.entity.ts";
import { SnakeNamingStrategy } from "./naming-strategy.ts";

export const dataSource = new DataSource({
  type: "postgres",
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_NAME,
  username: env.DB_USER,
  password: env.DB_PASSWORD,
  namingStrategy: new SnakeNamingStrategy(),
  // Lista explícita: toda entidade nova precisa ser registrada aqui.
  entities: [
    Usuario,
    Sessao,
    Instituicao,
    Conta,
    FormaPagamento,
    Categoria,
    Pessoa,
    Lancamento,
    Parcela,
    Movimentacao,
    Transferencia,
    Recorrencia,
    Fatura,
    Orcamento,
    Meta,
    MovimentoMeta,
    MetaParticipante,
    MetaParte,
    GrupoPermissao,
    Anexo,
    Auditoria,
    Idempotencia,
    RegraImportacao,
  ],
  subscribers: [DonoSubscriber],
  migrations: [path.join(import.meta.dirname, "migrations/*.{ts,js}")],
  // O schema só muda por migrations revisadas, aplicadas pelo comando de deploy.
  synchronize: false,
  migrationsRun: false,
  migrationsTransactionMode: "each",
  // Datas de negócio são `date` e momentos são `timestamptz` (UTC).
  extra: { max: 10, options: "-c timezone=UTC" },
});
