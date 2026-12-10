import {
  type BaixaInput,
  type FiltroParcelas,
  type LancamentoDados,
  type LancamentoEdicaoDados,
  type Lancamento as LancamentoResposta,
  type ParcelaLista,
  situacaoParcela,
} from "@prumo/shared";
import { type EntityManager, In, IsNull, MoreThan, MoreThanOrEqual } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { AppError } from "../../shared/errors.ts";
import type { Contexto } from "../../shared/http/contexto.ts";
import * as auditoria from "../auditoria/auditoria.service.ts";
import * as categorias from "../categorias/categorias.service.ts";
import * as contas from "../contas/contas.service.ts";
import * as formasPagamento from "../formas-pagamento/formas-pagamento.service.ts";
import type { Movimentacao } from "../movimentacoes/movimentacao.entity.ts";
import * as movimentacoes from "../movimentacoes/movimentacoes.service.ts";
import * as pessoas from "../pessoas/pessoas.service.ts";
import type { Recorrencia } from "../recorrencias/recorrencia.entity.ts";
import { Lancamento } from "./lancamento.entity.ts";
import { Parcela } from "./parcela.entity.ts";

const ENTIDADE = "lancamento";
const VERSAO_DESATUALIZADA =
  "Este lançamento foi alterado em outro lugar. Recarregue a página para ver a versão atual.";

const reais = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function paraBaixa(m: Movimentacao) {
  const { id, contaId, formaPagamentoId, data, valor, motivoAnulacao } = m;
  return {
    id,
    contaId,
    formaPagamentoId,
    data,
    valor,
    motivoAnulacao,
    anuladaEm: m.anuladaEm?.toISOString() ?? null,
  };
}

function paraParcela(p: Parcela) {
  const { id, numero, vencimento, valor, valorPago } = p;
  return { id, numero, vencimento, valor, valorPago, situacao: situacaoParcela(p) };
}

/** Lançamento completo, com as parcelas e as baixas (inclusive as estornadas) de cada uma. */
async function montar(manager: EntityManager, id: string): Promise<LancamentoResposta> {
  const lancamento = await manager.findOneBy(Lancamento, { id });
  if (!lancamento) throw new AppError("Lançamento não encontrado.", 404);
  const parcelas = await manager.find(Parcela, {
    where: { lancamentoId: id },
    order: { numero: "ASC" },
  });
  const baixas = await movimentacoes.dasParcelas(
    manager,
    parcelas.map((p) => p.id),
  );
  const { natureza, descricao, data, categoriaId, pessoaId, classificacao, observacao } =
    lancamento;
  return {
    id,
    natureza,
    descricao,
    data,
    categoriaId,
    pessoaId,
    classificacao,
    observacao,
    valorTotal: lancamento.valorTotal,
    canceladoEm: lancamento.canceladoEm?.toISOString() ?? null,
    motivoCancelamento: lancamento.motivoCancelamento,
    versao: lancamento.versao,
    recorrenciaId: lancamento.recorrenciaId,
    parcelas: parcelas.map((p) => ({
      ...paraParcela(p),
      baixas: baixas.filter((b) => b.parcelaId === p.id).map(paraBaixa),
    })),
  };
}

/** Trava o lançamento (e depois as parcelas, sempre nessa ordem, para não haver impasse). */
async function travar(manager: EntityManager, id: string): Promise<Lancamento> {
  const lancamento = await manager.findOne(Lancamento, {
    where: { id },
    lock: { mode: "pessimistic_write" },
  });
  if (!lancamento) throw new AppError("Lançamento não encontrado.", 404);
  return lancamento;
}

async function travarParcela(manager: EntityManager, id: string): Promise<Parcela> {
  const parcela = await manager.findOne(Parcela, {
    where: { id },
    lock: { mode: "pessimistic_write" },
  });
  if (!parcela) throw new AppError("Parcela não encontrada.", 404);
  return parcela;
}

/** Toda alteração sobe a versão: um formulário aberto antes disso não pode mais salvar. */
async function subirVersao(manager: EntityManager, lancamento: Lancamento): Promise<void> {
  await manager.update(Lancamento, { id: lancamento.id }, { versao: lancamento.versao + 1 });
}

async function validarVinculos(
  dados: Pick<LancamentoDados, "categoriaId" | "pessoaId">,
  natureza: LancamentoDados["natureza"],
  atual?: Lancamento,
): Promise<void> {
  await categorias.garantirParaLancamento(dados.categoriaId, natureza, atual?.categoriaId);
  if (dados.pessoaId && dados.pessoaId !== atual?.pessoaId) {
    await pessoas.garantirAtiva(dados.pessoaId);
  }
}

async function validarConta(
  dados: Pick<BaixaInput, "contaId" | "formaPagamentoId" | "data">,
  natureza: LancamentoDados["natureza"],
): Promise<void> {
  const conta = await contas.garantirAtiva(dados.contaId);
  // Movimento antes do saldo inicial já estaria dentro dele: contaria duas vezes.
  if (dados.data < conta.dataSaldoInicial) {
    throw new AppError("A data é anterior ao saldo inicial da conta.", 422);
  }
  if (dados.formaPagamentoId) {
    await formasPagamento.garantirParaBaixa(dados.formaPagamentoId, natureza);
  }
}

/** Registra a baixa e recalcula o `valor_pago` a partir das baixas (parcela já travada). */
async function aplicarBaixa(
  manager: EntityManager,
  lancamento: Lancamento,
  parcela: Parcela,
  baixa: BaixaInput,
): Promise<Movimentacao> {
  if (lancamento.canceladoEm || parcela.canceladaEm) {
    throw new AppError("Este lançamento está cancelado.", 422);
  }
  const falta = parcela.valor - parcela.valorPago;
  if (falta === 0) throw new AppError("Esta parcela já está quitada.", 422);
  if (baixa.valor > falta) {
    throw new AppError(`O valor é maior do que falta nesta parcela (${reais(falta)}).`, 422);
  }
  const movimentacao = await movimentacoes.registrarBaixa(manager, {
    ...baixa,
    parcelaId: parcela.id,
    direcao: lancamento.natureza === "despesa" ? "saida" : "entrada",
  });
  const valorPago = await movimentacoes.totalDaParcela(manager, parcela.id);
  await manager.update(Parcela, { id: parcela.id }, { valorPago });
  return movimentacao;
}

export async function listarParcelas(filtro: FiltroParcelas): Promise<ParcelaLista[]> {
  const consulta = dataSource
    .getRepository(Parcela)
    .createQueryBuilder("p")
    .innerJoinAndSelect("p.lancamento", "l")
    .orderBy("p.vencimento", "ASC")
    .addOrderBy("l.descricao", "ASC")
    .limit(2000);
  if (filtro.de) consulta.andWhere("p.vencimento >= :de", { de: filtro.de });
  if (filtro.ate) consulta.andWhere("p.vencimento <= :ate", { ate: filtro.ate });
  if (filtro.pendentes === "true") {
    consulta.andWhere("p.cancelada_em IS NULL AND p.valor_pago < p.valor");
  }
  const parcelas = await consulta.getMany();

  const ids = [...new Set(parcelas.map((p) => p.lancamentoId))];
  const quantidades = ids.length
    ? await dataSource
        .getRepository(Parcela)
        .createQueryBuilder("p")
        .select("p.lancamento_id", "lancamentoId")
        .addSelect("COUNT(*)::int", "total")
        .where("p.lancamento_id IN (:...ids)", { ids })
        .groupBy("p.lancamento_id")
        .getRawMany<{ lancamentoId: string; total: number }>()
    : [];
  const totalDe = new Map(quantidades.map((q) => [q.lancamentoId, q.total]));

  return parcelas.map((p) => {
    const l = p.lancamento as Lancamento;
    return {
      ...paraParcela(p),
      lancamentoId: l.id,
      natureza: l.natureza,
      descricao: l.descricao,
      categoriaId: l.categoriaId,
      pessoaId: l.pessoaId,
      recorrenciaId: l.recorrenciaId,
      totalParcelas: totalDe.get(l.id) ?? 1,
    };
  });
}

export async function detalhar(id: string): Promise<LancamentoResposta> {
  return montar(dataSource.manager, id);
}

export async function criar(
  manager: EntityManager,
  contexto: Contexto,
  dados: LancamentoDados,
): Promise<LancamentoResposta> {
  await validarVinculos(dados, dados.natureza);
  if (dados.pagamento) await validarConta(dados.pagamento, dados.natureza);

  const { parcelas, pagamento, ...cabecalho } = dados;
  const lancamento = await manager.save(
    manager.create(Lancamento, {
      ...cabecalho,
      valorTotal: parcelas.reduce((soma, p) => soma + p.valor, 0),
      versao: 1,
    }),
  );
  const salvas = await manager.save(
    parcelas.map((p, i) =>
      manager.create(Parcela, { ...p, numero: i + 1, valorPago: 0, lancamentoId: lancamento.id }),
    ),
  );
  // "Já pago": quita a 1ª parcela inteira na mesma transação.
  const primeira = salvas[0];
  if (pagamento && primeira) {
    await aplicarBaixa(manager, lancamento, primeira, { ...pagamento, valor: primeira.valor });
  }

  const resposta = await montar(manager, lancamento.id);
  await auditoria.registrar(manager, contexto, {
    entidade: ENTIDADE,
    entidadeId: lancamento.id,
    acao: "criar",
    depois: resposta,
  });
  return resposta;
}

export async function atualizar(
  contexto: Contexto,
  id: string,
  dados: LancamentoEdicaoDados,
): Promise<LancamentoResposta> {
  return dataSource.transaction(async (manager) => {
    const lancamento = await travar(manager, id);
    if (lancamento.versao !== dados.versao) throw new AppError(VERSAO_DESATUALIZADA, 409);
    if (lancamento.canceladoEm) {
      throw new AppError("Um lançamento cancelado não pode ser editado.", 422);
    }
    await validarVinculos(dados, lancamento.natureza, lancamento);

    const antes = await montar(manager, id);
    const atuais = await manager.find(Parcela, {
      where: { lancamentoId: id },
      lock: { mode: "pessimistic_write" },
    });
    const mesmas =
      atuais.length === dados.parcelas.length &&
      dados.parcelas.every((p) => atuais.some((a) => a.id === p.id));
    if (!mesmas) throw new AppError("As parcelas não conferem. Recarregue a página.", 422);

    for (const nova of dados.parcelas) {
      const atual = atuais.find((a) => a.id === nova.id) as Parcela;
      if (nova.valor < atual.valorPago) {
        throw new AppError(
          `A parcela ${atual.numero} não pode ficar menor que o já pago (${reais(atual.valorPago)}).`,
          422,
        );
      }
      await manager.update(
        Parcela,
        { id: nova.id },
        { vencimento: nova.vencimento, valor: nova.valor },
      );
    }

    const { parcelas, versao: _versao, ...cabecalho } = dados;
    await manager.update(
      Lancamento,
      { id },
      {
        ...cabecalho,
        valorTotal: parcelas.reduce((soma, p) => soma + p.valor, 0),
        versao: lancamento.versao + 1,
      },
    );

    const depois = await montar(manager, id);
    await auditoria.registrar(manager, contexto, {
      entidade: ENTIDADE,
      entidadeId: id,
      acao: "editar",
      antes,
      depois,
    });
    return depois;
  });
}

/** Cancelar exige motivo e nenhum pagamento ativo (estorne antes). */
export async function cancelar(
  manager: EntityManager,
  contexto: Contexto,
  id: string,
  dados: { motivo: string; versao: number },
): Promise<LancamentoResposta> {
  const lancamento = await travar(manager, id);
  if (lancamento.versao !== dados.versao) throw new AppError(VERSAO_DESATUALIZADA, 409);
  if (lancamento.canceladoEm) throw new AppError("Este lançamento já está cancelado.", 422);
  const parcelas = await manager.find(Parcela, {
    where: { lancamentoId: id },
    lock: { mode: "pessimistic_write" },
  });
  if (parcelas.some((p) => p.valorPago > 0)) {
    throw new AppError("Estorne os pagamentos deste lançamento antes de cancelar.", 422);
  }

  const agora = new Date();
  await manager.update(Parcela, { lancamentoId: id }, { canceladaEm: agora });
  await manager.update(
    Lancamento,
    { id },
    { canceladoEm: agora, motivoCancelamento: dados.motivo, versao: lancamento.versao + 1 },
  );

  const resposta = await montar(manager, id);
  await auditoria.registrar(manager, contexto, {
    entidade: ENTIDADE,
    entidadeId: id,
    acao: "cancelar",
    depois: { motivo: dados.motivo },
  });
  return resposta;
}

export async function baixar(
  manager: EntityManager,
  contexto: Contexto,
  parcelaId: string,
  baixa: BaixaInput,
): Promise<LancamentoResposta> {
  const semTrava = await manager.findOneBy(Parcela, { id: parcelaId });
  if (!semTrava) throw new AppError("Parcela não encontrada.", 404);
  const lancamento = await travar(manager, semTrava.lancamentoId);
  const parcela = await travarParcela(manager, parcelaId);
  await validarConta(baixa, lancamento.natureza);

  const movimentacao = await aplicarBaixa(manager, lancamento, parcela, baixa);
  await subirVersao(manager, lancamento);

  await auditoria.registrar(manager, contexto, {
    entidade: ENTIDADE,
    entidadeId: lancamento.id,
    acao: lancamento.natureza === "despesa" ? "pagar" : "receber",
    depois: { parcela: parcela.numero, ...paraBaixa(movimentacao) },
  });
  return montar(manager, lancamento.id);
}

/** Estorno de um pagamento/recebimento: a baixa é anulada e o `valor_pago` recalculado. */
export async function estornar(
  manager: EntityManager,
  contexto: Contexto,
  movimentacaoId: string,
  motivo: string,
): Promise<LancamentoResposta> {
  const { parcelaId } = await movimentacoes.buscar(manager, movimentacaoId);
  if (!parcelaId) throw new AppError("Este movimento não é um pagamento.", 422);
  const semTrava = await manager.findOneByOrFail(Parcela, { id: parcelaId });
  const lancamento = await travar(manager, semTrava.lancamentoId);
  const parcela = await travarParcela(manager, parcelaId);

  const anulada = await movimentacoes.anular(manager, movimentacaoId, motivo);
  const valorPago = await movimentacoes.totalDaParcela(manager, parcela.id);
  await manager.update(Parcela, { id: parcela.id }, { valorPago });
  await subirVersao(manager, lancamento);

  await auditoria.registrar(manager, contexto, {
    entidade: ENTIDADE,
    entidadeId: lancamento.id,
    acao: "estornar",
    depois: { parcela: parcela.numero, ...paraBaixa(anulada) },
  });
  return montar(manager, lancamento.id);
}

/**
 * Cria a ocorrência de uma recorrência numa data: lançamento de 1 parcela, sem baixa.
 * Se já existir (o índice único impede duplicar), não faz nada e devolve false.
 */
export async function gerarOcorrencia(
  manager: EntityManager,
  regra: Recorrencia,
  data: string,
): Promise<boolean> {
  const { natureza, descricao, categoriaId, pessoaId, classificacao, observacao, valor } = regra;
  const inserido = await manager
    .createQueryBuilder()
    .insert()
    .into(Lancamento)
    .values({
      natureza,
      descricao,
      data,
      categoriaId,
      pessoaId,
      classificacao,
      observacao,
      valorTotal: valor,
      versao: 1,
      recorrenciaId: regra.id,
      competenciaRecorrencia: data,
    })
    .orIgnore()
    .returning("id")
    .execute();
  const id = (inserido.raw as { id: string }[])[0]?.id;
  if (!id) return false;
  await manager.insert(Parcela, {
    lancamentoId: id,
    numero: 1,
    valor,
    valorPago: 0,
    vencimento: data,
  });
  return true;
}

/** Data da última ocorrência já criada de uma recorrência (para gerar só as seguintes). */
export async function ultimaOcorrencia(
  manager: EntityManager,
  recorrenciaId: string,
): Promise<string | null> {
  const ultima = await manager.findOne(Lancamento, {
    where: { recorrenciaId },
    order: { competenciaRecorrencia: "DESC" },
  });
  return ultima?.competenciaRecorrencia ?? null;
}

/**
 * Leva a mudança da regra às próximas ocorrências que ninguém mexeu ainda
 * (versão 1: sem edição, sem pagamento). As alteradas à mão ficam como estão.
 */
export async function atualizarOcorrencias(
  manager: EntityManager,
  regra: Recorrencia,
  desde: string,
): Promise<number> {
  const intocadas = await manager.find(Lancamento, {
    where: {
      recorrenciaId: regra.id,
      versao: 1,
      canceladoEm: IsNull(),
      competenciaRecorrencia: MoreThanOrEqual(desde),
    },
  });
  if (intocadas.length === 0) return 0;
  const ids = intocadas.map((l) => l.id);
  const { descricao, categoriaId, pessoaId, classificacao, observacao, valor } = regra;
  await manager.update(
    Lancamento,
    { id: In(ids) },
    { descricao, categoriaId, pessoaId, classificacao, observacao, valorTotal: valor },
  );
  await manager.update(Parcela, { lancamentoId: In(ids) }, { valor });
  return ids.length;
}

/** Cancela as ocorrências não pagas depois de uma data (fim da recorrência). */
export async function cancelarOcorrenciasDepois(
  manager: EntityManager,
  recorrenciaId: string,
  data: string,
  motivo: string,
): Promise<number> {
  const depois = await manager.find(Lancamento, {
    where: { recorrenciaId, canceladoEm: IsNull(), competenciaRecorrencia: MoreThan(data) },
  });
  if (depois.length === 0) return 0;
  const parcelas = await manager.find(Parcela, {
    where: { lancamentoId: In(depois.map((l) => l.id)) },
  });
  const pagos = new Set(parcelas.filter((p) => p.valorPago > 0).map((p) => p.lancamentoId));
  const cancelar = depois.filter((l) => !pagos.has(l.id));
  const agora = new Date();
  for (const lancamento of cancelar) {
    await manager.update(Parcela, { lancamentoId: lancamento.id }, { canceladaEm: agora });
    await manager.update(
      Lancamento,
      { id: lancamento.id },
      { canceladoEm: agora, motivoCancelamento: motivo, versao: lancamento.versao + 1 },
    );
  }
  return cancelar.length;
}
