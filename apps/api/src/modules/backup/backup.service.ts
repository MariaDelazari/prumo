import { randomUUID } from "node:crypto";
import {
  type EntityManager,
  type EntityTarget,
  In,
  IsNull,
  Not,
  type ObjectLiteral,
} from "typeorm";
import { z } from "@prumo/shared";
import { dataSource } from "../../database/data-source.ts";
import { dono } from "../../shared/dono.ts";
import { AppError } from "../../shared/errors.ts";
import type { Contexto } from "../../shared/http/contexto.ts";
import * as auditoria from "../auditoria/auditoria.service.ts";
import { Fatura } from "../cartoes/fatura.entity.ts";
import { Categoria } from "../categorias/categoria.entity.ts";
import { Conta } from "../contas/conta.entity.ts";
import { FormaPagamento } from "../formas-pagamento/forma-pagamento.entity.ts";
import { RegraImportacao } from "../importacao/regra.entity.ts";
import { Instituicao } from "../instituicoes/instituicao.entity.ts";
import { Lancamento } from "../lancamentos/lancamento.entity.ts";
import { Parcela } from "../lancamentos/parcela.entity.ts";
import { Meta, MovimentoMeta } from "../metas/meta.entity.ts";
import { Movimentacao } from "../movimentacoes/movimentacao.entity.ts";
import { Orcamento } from "../orcamentos/orcamento.entity.ts";
import { Pessoa } from "../pessoas/pessoa.entity.ts";
import { Recorrencia } from "../recorrencias/recorrencia.entity.ts";
import { Transferencia } from "../transferencias/transferencia.entity.ts";

const VERSAO = 1;

/**
 * As tabelas do backup, na ordem em que podem ser restauradas (quem é referenciado vem antes).
 * `refs`: os campos que apontam para outra tabela do backup.
 */
const TABELAS: {
  nome: string;
  entidade: EntityTarget<ObjectLiteral>;
  refs: Record<string, string>;
}[] = [
  { nome: "instituicoes", entidade: Instituicao, refs: {} },
  { nome: "contas", entidade: Conta, refs: { instituicaoId: "instituicoes" } },
  { nome: "formasPagamento", entidade: FormaPagamento, refs: { contaId: "contas" } },
  { nome: "categorias", entidade: Categoria, refs: { paiId: "categorias" } },
  { nome: "pessoas", entidade: Pessoa, refs: {} },
  {
    nome: "recorrencias",
    entidade: Recorrencia,
    refs: { categoriaId: "categorias", pessoaId: "pessoas" },
  },
  { nome: "faturas", entidade: Fatura, refs: { cartaoId: "formasPagamento" } },
  {
    nome: "lancamentos",
    entidade: Lancamento,
    refs: {
      categoriaId: "categorias",
      pessoaId: "pessoas",
      recorrenciaId: "recorrencias",
      cartaoId: "formasPagamento",
    },
  },
  {
    nome: "parcelas",
    entidade: Parcela,
    refs: { lancamentoId: "lancamentos", faturaId: "faturas" },
  },
  {
    nome: "transferencias",
    entidade: Transferencia,
    refs: { contaOrigemId: "contas", contaDestinoId: "contas" },
  },
  {
    nome: "movimentacoes",
    entidade: Movimentacao,
    refs: {
      contaId: "contas",
      parcelaId: "parcelas",
      lancamentoId: "lancamentos",
      faturaId: "faturas",
      transferenciaId: "transferencias",
      formaPagamentoId: "formasPagamento",
    },
  },
  { nome: "orcamentos", entidade: Orcamento, refs: { categoriaId: "categorias" } },
  { nome: "regrasImportacao", entidade: RegraImportacao, refs: { categoriaId: "categorias" } },
  { nome: "metas", entidade: Meta, refs: {} },
  { nome: "metaMovimentos", entidade: MovimentoMeta, refs: { metaId: "metas" } },
];

type Linha = Record<string, unknown> & { id: string };

/** Tudo o que é do usuário, tabela por tabela. Anexos (os arquivos) ficam de fora. */
export async function gerar(): Promise<{
  versao: number;
  geradoEm: string;
  tabelas: Record<string, Linha[]>;
}> {
  const usuarioId = dono();
  const manager = dataSource.manager;
  const tabelas: Record<string, Linha[]> = {};
  for (const { nome, entidade } of TABELAS) {
    if (nome === "metaMovimentos") continue;
    tabelas[nome] = (await manager.find(entidade, { where: { usuarioId } })) as Linha[];
  }
  // Mães antes das subcategorias: a restauração insere na ordem.
  tabelas.categorias!.sort((a, b) => Number(!!a.paiId) - Number(!!b.paiId));
  // Movimentos das minhas metas (inclusive os de quem participa).
  const metaIds = tabelas.metas!.map((m) => m.id);
  tabelas.metaMovimentos = metaIds.length
    ? ((await manager.find(MovimentoMeta, {
        where: { metaId: In(metaIds) },
      })) as unknown as Linha[])
    : [];
  // O dono não vai no arquivo: na restauração, tudo vira de quem restaura.
  for (const linhas of Object.values(tabelas)) for (const l of linhas) delete l.usuarioId;
  return { versao: VERSAO, geradoEm: new Date().toISOString(), tabelas };
}

const arquivoSchema = z.object({
  versao: z.literal(VERSAO, "Este arquivo não é um backup do Prumo (ou é de outra versão)."),
  tabelas: z.record(z.string(), z.array(z.object({ id: z.string() }).loose())),
});

/** Só restaura numa conta sem nada lançado: assim nada é misturado nem duplicado. */
async function garantirContaVazia(manager: EntityManager, usuarioId: string) {
  for (const entidade of [Conta, Lancamento, Pessoa, Meta, Transferencia]) {
    if (await manager.existsBy(entidade, { usuarioId })) {
      throw new AppError(
        "Só dá para restaurar um backup numa conta vazia (sem contas, lançamentos, pessoas ou metas).",
        422,
      );
    }
  }
}

/**
 * Restaura o backup na conta de quem está logado. Cada registro ganha um id novo e as ligações
 * são reescritas: funciona até no mesmo servidor, e um arquivo alterado não consegue apontar
 * para dados de outra pessoa (referência desconhecida recusa tudo).
 */
export async function restaurar(
  contexto: Contexto,
  conteudo: Buffer,
): Promise<Record<string, number>> {
  let json: unknown;
  try {
    json = JSON.parse(conteudo.toString("utf8"));
  } catch {
    throw new AppError("Este arquivo não é um backup do Prumo.", 422);
  }
  const arquivo = arquivoSchema.safeParse(json);
  if (!arquivo.success) {
    throw new AppError(arquivo.error.issues[0]?.message ?? "Backup inválido.", 422);
  }
  const usuarioId = dono();

  // Ids novos para tudo, antes de inserir: as referências são trocadas pelo mapa.
  const novos = new Map<string, Map<string, string>>();
  for (const { nome } of TABELAS) {
    const mapa = new Map<string, string>();
    for (const linha of arquivo.data.tabelas[nome] ?? []) mapa.set(linha.id, randomUUID());
    novos.set(nome, mapa);
  }

  const contagem: Record<string, number> = {};
  await dataSource.transaction(async (manager) => {
    await garantirContaVazia(manager, usuarioId);
    // As categorias padrão da conta nova saem: as do backup entram no lugar.
    await manager.delete(Categoria, { usuarioId, paiId: Not(IsNull()) });
    await manager.delete(Categoria, { usuarioId });

    for (const { nome, entidade, refs } of TABELAS) {
      const linhas = (arquivo.data.tabelas[nome] ?? []).map((linha) => {
        const nova: Record<string, unknown> = {
          ...linha,
          id: novos.get(nome)!.get(linha.id),
          usuarioId,
        };
        for (const [campo, tabela] of Object.entries(refs)) {
          const valor = linha[campo];
          if (valor === null || valor === undefined) continue;
          const id = novos.get(tabela)!.get(String(valor));
          if (!id)
            throw new AppError("Backup inválido: há uma ligação que não está no arquivo.", 422);
          nova[campo] = id;
        }
        return nova;
      });
      for (let i = 0; i < linhas.length; i += 500) {
        await manager.insert(entidade, linhas.slice(i, i + 500));
      }
      contagem[nome] = linhas.length;
    }

    await auditoria.registrar(manager, contexto, {
      entidade: "backup",
      entidadeId: usuarioId,
      acao: "restaurar",
      depois: contagem,
    });
  });
  return contagem;
}
