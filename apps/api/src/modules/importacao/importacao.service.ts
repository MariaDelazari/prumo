import {
  type ConfirmarImportacaoInput,
  normalizarTexto,
  type RegraImportacao as RegraResposta,
  type RegraImportacaoInput,
  regraImportacaoSchema,
  confirmarImportacaoSchema,
  lancamentoSchema,
  pagamentoSai,
  type ResultadoImportacao,
  type TransacaoExtrato,
} from "@prumo/shared";
import type { EntityManager } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { AppError } from "../../shared/errors.ts";
import type { Contexto } from "../../shared/http/contexto.ts";
import * as contas from "../contas/contas.service.ts";
import * as lancamentos from "../lancamentos/lancamentos.service.ts";
import * as movimentacoes from "../movimentacoes/movimentacoes.service.ts";
import { dono } from "../../shared/dono.ts";
import { Categoria } from "../categorias/categoria.entity.ts";
import { lerOfx } from "./ofx.ts";
import { RegraImportacao } from "./regra.entity.ts";

const reais = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (iso: string) => iso.split("-").reverse().join("/");
const diasEntre = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;
const somarDias = (iso: string, dias: number) =>
  new Date(Date.parse(iso) + dias * 86_400_000).toISOString().slice(0, 10);

/**
 * Lê o extrato e sugere o que fazer com cada transação: já importada; o mesmo pagamento já
 * lançado (mesmo valor, até 3 dias de diferença); uma conta em aberto com o mesmo valor (até
 * 5 dias do vencimento); ou nada, para criar um lançamento novo.
 */
export async function previsualizar(contaId: string, arquivo: Buffer): Promise<TransacaoExtrato[]> {
  await contas.garantirAtiva(contaId);
  const transacoes = lerOfx(arquivo);
  if (transacoes.length === 0) {
    throw new AppError("Não encontrei transações neste arquivo. Ele é um extrato OFX?", 422);
  }
  const datas = transacoes.map((t) => t.data).sort();
  const de = datas[0] as string;
  const ate = datas.at(-1) as string;
  const manager = dataSource.manager;
  const importadas = await movimentacoes.idsExternos(
    manager,
    contaId,
    transacoes.map((t) => t.idExterno),
  );
  const movimentos = await movimentacoes.candidatosDoExtrato(manager, contaId, de, ate);
  const abertas = (
    await lancamentos.listarParcelas({
      de: somarDias(de, -5),
      ate: somarDias(ate, 5),
      pendentes: "true",
    })
  ).filter((p) => !p.cartaoId);
  // Cada movimento ou parcela é sugerido para uma transação só.
  const usados = new Set<string>();
  const regras = await regrasComTipo();
  /** A primeira regra cujo texto está na descrição e cuja categoria é do lado certo. */
  const categoriaDa = (descricao: string, saida: boolean) => {
    const texto = normalizarTexto(descricao);
    return (
      regras.find((r) => texto.includes(r.texto) && (r.tipo === "despesa") === saida)
        ?.categoriaId ?? null
    );
  };

  return transacoes.map((t) => {
    const saida = t.valor < 0;
    const valor = Math.abs(t.valor);
    const base = {
      ...t,
      jaImportada: importadas.has(t.idExterno),
      sugestao: null,
      categoriaSugerida: categoriaDa(t.descricao, saida),
    };
    if (base.jaImportada) return base;

    const movimento = movimentos.find(
      (m) =>
        !usados.has(m.id) &&
        m.valor === valor &&
        (m.direcao === "saida") === saida &&
        diasEntre(m.data, t.data) <= 3,
    );
    if (movimento) {
      usados.add(movimento.id);
      return {
        ...base,
        sugestao: {
          tipo: "vincular" as const,
          movimentacaoId: movimento.id,
          descricao: `Já lançado: ${reais(valor)} em ${dataBr(movimento.data)}`,
        },
      };
    }
    const parcela = abertas.find(
      (p) =>
        !usados.has(p.id) &&
        p.valor - p.valorPago === valor &&
        pagamentoSai(p.natureza) === saida &&
        diasEntre(p.vencimento, t.data) <= 5,
    );
    if (parcela) {
      usados.add(parcela.id);
      return {
        ...base,
        sugestao: {
          tipo: "baixar" as const,
          parcelaId: parcela.id,
          descricao: `${saida ? "Pagar" : "Receber"} ${parcela.descricao} (vence ${dataBr(parcela.vencimento)})`,
        },
      };
    }
    return base;
  });
}

/**
 * Grava o que foi escolhido para cada transação, na transação de quem chamou: tudo de uma vez
 * (ou nada, se algo falhar).
 */
export async function confirmar(
  manager: EntityManager,
  contexto: Contexto,
  entrada: ConfirmarImportacaoInput,
): Promise<ResultadoImportacao> {
  const { contaId, itens } = confirmarImportacaoSchema.parse(entrada);
  await contas.garantirAtiva(contaId);
  const resultado: ResultadoImportacao = { criados: 0, vinculados: 0, baixados: 0, ignorados: 0 };

  {
    const importadas = await movimentacoes.idsExternos(
      manager,
      contaId,
      itens.map((i) => i.idExterno),
    );
    for (const item of itens) {
      if (item.acao === "ignorar" || importadas.has(item.idExterno)) {
        resultado.ignorados += 1;
        continue;
      }
      const valor = Math.abs(item.valor);
      if (item.acao === "criar") {
        if (!item.categoriaId) {
          throw new AppError(`Escolha a categoria de "${item.descricao}".`, 422);
        }
        const criado = await lancamentos.criar(
          manager,
          contexto,
          lancamentoSchema.parse({
            natureza: item.valor < 0 ? "despesa" : "receita",
            descricao: item.descricao,
            data: item.data,
            categoriaId: item.categoriaId,
            pessoaId: null,
            classificacao: "variavel",
            observacao: "Importado do extrato do banco.",
            parcelas: [{ vencimento: item.data, valor }],
            pagamento: { contaId, formaPagamentoId: null, data: item.data },
          }),
        );
        const baixa = criado.parcelas[0]?.baixas[0];
        if (baixa) await movimentacoes.marcarDoExtrato(manager, baixa.id, item.idExterno);
        resultado.criados += 1;
      } else if (item.acao === "vincular") {
        const movimento = item.movimentacaoId
          ? await movimentacoes.buscar(manager, item.movimentacaoId)
          : null;
        if (!movimento || movimento.contaId !== contaId || movimento.idExterno) {
          throw new AppError(`Não deu para ligar "${item.descricao}" ao lançamento sugerido.`, 422);
        }
        await movimentacoes.marcarDoExtrato(manager, movimento.id, item.idExterno);
        resultado.vinculados += 1;
      } else {
        if (!item.parcelaId)
          throw new AppError(`Falta a conta a pagar de "${item.descricao}".`, 422);
        const pago = await lancamentos.baixar(manager, contexto, item.parcelaId, {
          contaId,
          formaPagamentoId: null,
          data: item.data,
          valor,
        });
        const baixa = pago.parcelas
          .find((p) => p.id === item.parcelaId)
          ?.baixas.filter((b) => !b.anuladaEm)
          .at(-1);
        if (baixa) await movimentacoes.marcarDoExtrato(manager, baixa.id, item.idExterno);
        resultado.baixados += 1;
      }
    }
  }
  return resultado;
}

/** As regras com o tipo da categoria (despesa ou receita), as mais longas primeiro. */
async function regrasComTipo() {
  const regras = await dataSource.manager.find(RegraImportacao, {
    where: { usuarioId: dono() },
    relations: { categoria: true },
  });
  // "uber eats" vence "uber": o texto mais específico decide.
  return regras
    .map((r) => ({ texto: r.texto, categoriaId: r.categoriaId, tipo: r.categoria?.tipo }))
    .sort((a, b) => b.texto.length - a.texto.length);
}

export async function listarRegras(): Promise<RegraResposta[]> {
  const regras = await dataSource.manager.find(RegraImportacao, {
    where: { usuarioId: dono() },
    order: { texto: "ASC" },
  });
  return regras.map(({ id, texto, categoriaId }) => ({ id, texto, categoriaId }));
}

/** Cria ou troca a categoria de uma regra (o mesmo texto não se repete). */
export async function salvarRegra(entrada: RegraImportacaoInput): Promise<RegraResposta> {
  const { texto, categoriaId } = regraImportacaoSchema.parse(entrada);
  const usuarioId = dono();
  if (!(await dataSource.manager.existsBy(Categoria, { id: categoriaId, usuarioId }))) {
    throw new AppError("Selecione uma categoria.", 422);
  }
  await dataSource.manager.upsert(RegraImportacao, { usuarioId, texto, categoriaId }, [
    "usuarioId",
    "texto",
  ]);
  const regra = await dataSource.manager.findOneByOrFail(RegraImportacao, { usuarioId, texto });
  return { id: regra.id, texto: regra.texto, categoriaId: regra.categoriaId };
}

export async function excluirRegra(id: string): Promise<void> {
  const { affected } = await dataSource.manager.delete(RegraImportacao, { id, usuarioId: dono() });
  if (!affected) throw new AppError("Regra não encontrada.", 404);
}
