import {
  type BaixaInput,
  type FiltroParcelas,
  type LancamentoDados,
  type LancamentoEdicaoDados,
  type Lancamento as LancamentoResposta,
  type ParcelaLista,
  ehEmprestimo,
  faturaDaCompra,
  pagamentoSai,
  situacaoParcela,
} from "@prumo/shared";
import { type EntityManager, In, IsNull, MoreThan, MoreThanOrEqual } from "typeorm";
import { dataSource } from "../../database/data-source.ts";
import { dono } from "../../shared/dono.ts";
import { AppError } from "../../shared/errors.ts";
import type { Contexto } from "../../shared/http/contexto.ts";
import * as auditoria from "../auditoria/auditoria.service.ts";
import * as cartoes from "../cartoes/cartoes.service.ts";
import * as categorias from "../categorias/categorias.service.ts";
import * as contas from "../contas/contas.service.ts";
import * as formasPagamento from "../formas-pagamento/formas-pagamento.service.ts";
import { Anexo } from "../anexos/anexo.entity.ts";
import { Movimentacao } from "../movimentacoes/movimentacao.entity.ts";
import * as movimentacoes from "../movimentacoes/movimentacoes.service.ts";
import * as pessoas from "../pessoas/pessoas.service.ts";
import type { Recorrencia } from "../recorrencias/recorrencia.entity.ts";
import { Lancamento } from "./lancamento.entity.ts";
import { Parcela } from "./parcela.entity.ts";
import { hoje } from "../../shared/datas.ts";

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
  const { id, numero, vencimento, valor, valorPago, faturaId } = p;
  return { id, numero, vencimento, valor, valorPago, faturaId, situacao: situacaoParcela(p) };
}

/** Lançamento completo, com as parcelas e as baixas (inclusive as estornadas) de cada uma. */
async function montar(manager: EntityManager, id: string): Promise<LancamentoResposta> {
  const lancamento = await manager.findOneBy(Lancamento, { id, usuarioId: dono() });
  if (!lancamento) throw new AppError("Lançamento não encontrado.", 404);
  const parcelas = await manager.find(Parcela, {
    where: { lancamentoId: id },
    order: { numero: "ASC" },
  });
  const baixas = await movimentacoes.dasParcelas(
    manager,
    parcelas.map((p) => p.id),
  );
  const desembolso = ehEmprestimo(lancamento.natureza)
    ? await movimentacoes.doEmprestimo(manager, id)
    : null;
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
    valorEmprestado: lancamento.valorEmprestado,
    desembolso: desembolso && {
      contaId: desembolso.contaId,
      data: desembolso.data,
      valor: desembolso.valor,
      anuladaEm: desembolso.anuladaEm?.toISOString() ?? null,
    },
    canceladoEm: lancamento.canceladoEm?.toISOString() ?? null,
    motivoCancelamento: lancamento.motivoCancelamento,
    perda: lancamento.perdidoEm
      ? {
          data: lancamento.perdidoEm,
          valor: Number(lancamento.valorPerdido),
          motivo: lancamento.motivoPerda ?? "",
        }
      : null,
    versao: lancamento.versao,
    recorrenciaId: lancamento.recorrenciaId,
    cartaoId: lancamento.cartaoId,
    parcelas: parcelas.map((p) => ({
      ...paraParcela(p),
      baixas: baixas.filter((b) => b.parcelaId === p.id).map(paraBaixa),
    })),
  };
}

/** Trava o lançamento (e depois as parcelas, sempre nessa ordem, para não haver impasse). */
async function travar(manager: EntityManager, id: string): Promise<Lancamento> {
  const lancamento = await manager.findOne(Lancamento, {
    where: { id, usuarioId: dono() },
    lock: { mode: "pessimistic_write" },
  });
  if (!lancamento) throw new AppError("Lançamento não encontrado.", 404);
  return lancamento;
}

async function travarParcela(manager: EntityManager, id: string): Promise<Parcela> {
  const parcela = await manager.findOne(Parcela, {
    where: { id, usuarioId: dono() },
    lock: { mode: "pessimistic_write" },
  });
  if (!parcela) throw new AppError("Parcela não encontrada.", 404);
  return parcela;
}

/** Toda alteração sobe a versão: um formulário aberto antes disso não pode mais salvar. */
async function subirVersao(manager: EntityManager, lancamento: Lancamento): Promise<void> {
  await manager.update(Lancamento, { id: lancamento.id }, { versao: lancamento.versao + 1 });
}

/** Empréstimo exige pessoa e não tem categoria; despesa e receita exigem categoria do tipo certo. */
async function validarVinculos(
  dados: Pick<LancamentoDados, "categoriaId" | "pessoaId" | "classificacao">,
  natureza: LancamentoDados["natureza"],
  atual?: Lancamento,
): Promise<void> {
  if (ehEmprestimo(natureza)) {
    if (!dados.pessoaId) throw new AppError("Informe com quem é o empréstimo.", 422);
    if (dados.categoriaId || dados.classificacao) {
      throw new AppError("Empréstimo não tem categoria nem classificação.", 422);
    }
  } else {
    if (!dados.categoriaId) throw new AppError("Selecione a categoria.", 422);
    if (!dados.classificacao) throw new AppError("Selecione a classificação.", 422);
    const tipo = natureza === "despesa" ? "despesa" : "receita";
    await categorias.garantirParaLancamento(
      dados.categoriaId,
      tipo,
      atual?.categoriaId ?? undefined,
    );
  }
  if (dados.pessoaId && dados.pessoaId !== atual?.pessoaId) {
    await pessoas.garantirAtiva(dados.pessoaId);
  }
}

/** `saida`: o dinheiro sai da conta (a forma de pagamento precisa servir para pagar). */
async function validarConta(
  dados: Pick<BaixaInput, "contaId" | "formaPagamentoId" | "data">,
  saida: boolean,
): Promise<void> {
  const conta = await contas.garantirAtiva(dados.contaId);
  // Movimento antes do saldo inicial já estaria dentro dele: contaria duas vezes.
  if (dados.data < conta.dataSaldoInicial) {
    throw new AppError("A data é anterior ao saldo inicial da conta.", 422);
  }
  if (dados.formaPagamentoId) {
    await formasPagamento.garantirParaBaixa(dados.formaPagamentoId, saida ? "despesa" : "receita");
  }
}

/** Registra a baixa e recalcula o `valor_pago` a partir das baixas (parcela já travada). */
async function aplicarBaixa(
  manager: EntityManager,
  lancamento: Lancamento,
  parcela: Parcela,
  baixa: BaixaInput,
): Promise<Movimentacao> {
  if (lancamento.perdidoEm) {
    throw new AppError("Este empréstimo foi dado como perdido. Desfaça a perda para receber.", 422);
  }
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
    direcao: pagamentoSai(lancamento.natureza) ? "saida" : "entrada",
  });
  const valorPago = await movimentacoes.totalDaParcela(manager, parcela.id);
  await manager.update(Parcela, { id: parcela.id }, { valorPago });
  return movimentacao;
}

/** Empréstimos feitos no período: o dinheiro do dia em que saiu ou entrou na conta. */
export async function listarEmprestimos(filtro: { de?: string; ate?: string }) {
  const consulta = dataSource
    .createQueryBuilder(Movimentacao, "m")
    .innerJoinAndMapOne("m.lancamento", Lancamento, "l", "l.id = m.lancamento_id")
    .where("m.origem = 'emprestimo' AND m.usuario_id = :dono", { dono: dono() })
    .orderBy("m.data", "ASC")
    .limit(2000);
  if (filtro.de) consulta.andWhere("m.data >= :de", { de: filtro.de });
  if (filtro.ate) consulta.andWhere("m.data <= :ate", { ate: filtro.ate });
  const linhas = (await consulta.getMany()) as (Movimentacao & { lancamento: Lancamento })[];
  return linhas.map((m) => ({
    id: m.id,
    lancamentoId: m.lancamento.id,
    natureza: m.lancamento.natureza,
    descricao: m.lancamento.descricao,
    pessoaId: m.lancamento.pessoaId,
    contaId: m.contaId,
    data: m.data,
    valor: Number(m.valor),
    anuladaEm: m.anuladaEm?.toISOString() ?? null,
  }));
}

/** Teto de uma lista (anos de uso intenso cabem); acima dele, recusa em vez de cortar em silêncio. */
const LIMITE_PARCELAS = 10_000;

export async function listarParcelas(filtro: FiltroParcelas): Promise<ParcelaLista[]> {
  const consulta = dataSource
    .getRepository(Parcela)
    .createQueryBuilder("p")
    .innerJoinAndSelect("p.lancamento", "l")
    .where("p.usuario_id = :dono", { dono: dono() })
    .orderBy("p.vencimento", "ASC")
    .addOrderBy("l.descricao", "ASC")
    .limit(LIMITE_PARCELAS + 1);
  if (filtro.de) consulta.andWhere("p.vencimento >= :de", { de: filtro.de });
  if (filtro.ate) consulta.andWhere("p.vencimento <= :ate", { ate: filtro.ate });
  if (filtro.pendentes === "true") {
    consulta.andWhere("p.cancelada_em IS NULL AND p.valor_pago < p.valor");
  }
  const parcelas = await consulta.getMany();
  if (parcelas.length > LIMITE_PARCELAS) {
    throw new AppError(
      "O período escolhido tem mais de 10.000 parcelas. Escolha um período menor.",
      422,
    );
  }

  const ids = [...new Set(parcelas.map((p) => p.lancamentoId))];
  const quantidades = ids.length
    ? await dataSource
        .getRepository(Parcela)
        .createQueryBuilder("p")
        .select("p.lancamento_id", "lancamentoId")
        .addSelect("COUNT(*)::int", "total")
        .addSelect("bool_or(p.valor_pago > 0)", "comPagamento")
        .where("p.lancamento_id IN (:...ids)", { ids })
        .groupBy("p.lancamento_id")
        .getRawMany<{ lancamentoId: string; total: number; comPagamento: boolean }>()
    : [];
  const doLancamento = new Map(quantidades.map((q) => [q.lancamentoId, q]));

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
      cartaoId: l.cartaoId,
      totalParcelas: doLancamento.get(l.id)?.total ?? 1,
      lancamentoComPagamento: !!doLancamento.get(l.id)?.comPagamento,
      // A parte de juros de cada parcela é proporcional ao valor dela.
      juros: l.valorEmprestado
        ? Math.round((p.valor * (l.valorTotal - l.valorEmprestado)) / l.valorTotal)
        : 0,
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
  const emprestimo = ehEmprestimo(dados.natureza);
  // No empréstimo, "pagamento" é a conta do dinheiro que sai (emprestei) ou entra (peguei).
  const saida = emprestimo
    ? dados.natureza === "emprestimo_concedido"
    : pagamentoSai(dados.natureza);
  if (dados.pagamento) await validarConta(dados.pagamento, saida);
  const cartao = dados.cartaoId ? await formasPagamento.garantirCartaoAtivo(dados.cartaoId) : null;

  const { parcelas, pagamento, ...cabecalho } = dados;
  // No cartão, cada parcela vence com a fatura em que cai (a 1ª pela data da compra).
  const noCartao: { vencimento: string; faturaId: string }[] = [];
  if (cartao) {
    for (let i = 0; i < parcelas.length; i++) {
      const fatura = faturaDaCompra(cartao, dados.data, i);
      const faturaId = await cartoes.garantirFatura(manager, cartao.id, fatura);
      noCartao.push({ vencimento: fatura.vencimento, faturaId });
    }
  }
  const lancamento = await manager.save(
    manager.create(Lancamento, {
      ...cabecalho,
      valorTotal: parcelas.reduce((soma, p) => soma + p.valor, 0),
      versao: 1,
    }),
  );
  const salvas = await manager.save(
    parcelas.map((p, i) =>
      manager.create(Parcela, {
        ...p,
        ...noCartao[i],
        numero: i + 1,
        valorPago: 0,
        lancamentoId: lancamento.id,
      }),
    ),
  );
  const primeira = salvas[0];
  if (emprestimo && pagamento && dados.valorEmprestado) {
    await movimentacoes.registrarEmprestimo(manager, {
      ...pagamento,
      lancamentoId: lancamento.id,
      valor: dados.valorEmprestado,
      direcao: saida ? "saida" : "entrada",
    });
  } else if (pagamento && primeira) {
    // "Já pago": quita a 1ª parcela inteira na mesma transação.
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
    garantirSemPerda(lancamento);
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
      if (atual.faturaId && nova.vencimento !== atual.vencimento) {
        throw new AppError("No cartão, o vencimento de cada parcela é o da fatura.", 422);
      }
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
    const novoTotal = parcelas.reduce((soma, p) => soma + p.valor, 0);
    if (lancamento.valorEmprestado && novoTotal < lancamento.valorEmprestado) {
      throw new AppError("O total a devolver não pode ser menor que o valor emprestado.", 422);
    }
    await manager.update(
      Lancamento,
      { id },
      {
        ...cabecalho,
        valorTotal: novoTotal,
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
  garantirSemPerda(lancamento);
  const parcelas = await manager.find(Parcela, {
    where: { lancamentoId: id },
    lock: { mode: "pessimistic_write" },
  });
  if (parcelas.some((p) => p.valorPago > 0)) {
    throw new AppError("Estorne os pagamentos deste lançamento antes de cancelar.", 422);
  }
  // Compra no cartão: se uma fatura dela já recebeu pagamento, a compra já foi cobrada.
  const faturaIds = parcelas.flatMap((p) => (p.faturaId ? [p.faturaId] : []));
  const pagas = await movimentacoes.pagamentosDeFaturas(manager, faturaIds);
  if (pagas.some((m) => !m.anuladaEm)) {
    throw new AppError(
      "A fatura desta compra já tem pagamento. Estorne o pagamento da fatura antes de cancelar.",
      422,
    );
  }

  const agora = new Date();
  await manager.update(Parcela, { lancamentoId: id }, { canceladaEm: agora });
  await manager.update(
    Lancamento,
    { id },
    { canceladoEm: agora, motivoCancelamento: dados.motivo, versao: lancamento.versao + 1 },
  );
  if (ehEmprestimo(lancamento.natureza)) {
    await movimentacoes.anularDoEmprestimo(manager, id, dados.motivo);
  }

  const resposta = await montar(manager, id);
  await auditoria.registrar(manager, contexto, {
    entidade: ENTIDADE,
    entidadeId: id,
    acao: "cancelar",
    depois: { motivo: dados.motivo },
  });
  return resposta;
}

/**
 * Exclui de vez um lançamento que nunca mexeu em dinheiro (ex.: lançado por engano): some das
 * listas, dos totais e dos relatórios; fica só o registro nos logs. Com qualquer pagamento
 * (mesmo estornado), a saída é cancelar, que guarda o histórico do dinheiro.
 * Devolve os anexos apagados, para tirar os arquivos do disco depois da transação.
 */
export async function excluir(
  manager: EntityManager,
  contexto: Contexto,
  id: string,
): Promise<string[]> {
  const lancamento = await travar(manager, id);
  garantirSemPerda(lancamento);
  const parcelas = await manager.find(Parcela, {
    where: { lancamentoId: id },
    lock: { mode: "pessimistic_write" },
  });
  const comDinheiro = await manager.count(Movimentacao, {
    where: [{ parcelaId: In(parcelas.map((p) => p.id)) }, { lancamentoId: id }],
  });
  if (comDinheiro > 0) {
    throw new AppError(
      "Este lançamento já teve pagamento (mesmo que estornado). Cancele em vez de excluir: o histórico do dinheiro continua.",
      422,
    );
  }
  // Compra no cartão: se a fatura dela já foi paga, a compra já foi cobrada.
  const faturaIds = parcelas.flatMap((p) => (p.faturaId ? [p.faturaId] : []));
  const pagas = await movimentacoes.pagamentosDeFaturas(manager, faturaIds);
  if (pagas.some((m) => !m.anuladaEm)) {
    throw new AppError(
      "A fatura desta compra já tem pagamento. Estorne o pagamento da fatura antes de excluir.",
      422,
    );
  }

  const anexos = await manager.find(Anexo, { where: { lancamentoId: id } });
  await manager.delete(Anexo, { lancamentoId: id });
  await manager.delete(Parcela, { lancamentoId: id });
  await manager.delete(Lancamento, { id });
  await auditoria.registrar(manager, contexto, {
    entidade: ENTIDADE,
    entidadeId: id,
    acao: "excluir",
    antes: {
      descricao: lancamento.descricao,
      data: lancamento.data,
      valorTotal: lancamento.valorTotal,
      vencimentos: parcelas.map((p) => p.vencimento).sort(),
    },
  });
  return anexos.map((a) => a.id);
}

function garantirSemPerda(lancamento: Lancamento) {
  if (lancamento.perdidoEm) {
    throw new AppError("Este empréstimo foi dado como perdido. Desfaça a perda antes.", 422);
  }
}

/**
 * Empréstimo concedido que não vai voltar. As parcelas em aberto são encerradas (o que já
 * foi recebido fica) e a parte do emprestado que faltava vira prejuízo, como despesa no mês.
 * Os juros que não vieram não contam: nunca foram ganhos.
 */
export async function darComoPerdido(
  manager: EntityManager,
  contexto: Contexto,
  id: string,
  dados: { motivo: string; versao: number },
): Promise<LancamentoResposta> {
  const lancamento = await travar(manager, id);
  if (lancamento.versao !== dados.versao) throw new AppError(VERSAO_DESATUALIZADA, 409);
  if (lancamento.natureza !== "emprestimo_concedido") {
    throw new AppError("Só um empréstimo que você fez pode ser dado como perdido.", 422);
  }
  if (lancamento.canceladoEm) throw new AppError("Este lançamento está cancelado.", 422);
  garantirSemPerda(lancamento);
  const parcelas = await manager.find(Parcela, {
    where: { lancamentoId: id },
    lock: { mode: "pessimistic_write" },
  });
  const abertas = parcelas.filter((p) => p.valorPago < p.valor);
  if (!abertas.length) throw new AppError("Este empréstimo já foi todo recebido.", 422);

  // O que voltou se divide entre emprestado e juros na mesma proporção das parcelas.
  const total = Number(lancamento.valorTotal);
  const emprestado = Number(lancamento.valorEmprestado);
  const recebido = parcelas.reduce((s, p) => s + Number(p.valorPago), 0);
  const valorPerdido = Math.max(0, emprestado - Math.round((recebido * emprestado) / total));

  await manager.update(Parcela, { id: In(abertas.map((p) => p.id)) }, { canceladaEm: new Date() });
  await manager.update(
    Lancamento,
    { id },
    {
      perdidoEm: hoje(),
      valorPerdido,
      motivoPerda: dados.motivo,
      versao: lancamento.versao + 1,
    },
  );
  await auditoria.registrar(manager, contexto, {
    entidade: ENTIDADE,
    entidadeId: id,
    acao: "dar_como_perdido",
    depois: { motivo: dados.motivo, valorPerdido },
  });
  return montar(manager, id);
}

/** Volta o empréstimo a ser cobrado: as parcelas encerradas pela perda reabrem. */
export async function desfazerPerda(
  manager: EntityManager,
  contexto: Contexto,
  id: string,
  dados: { versao: number },
): Promise<LancamentoResposta> {
  const lancamento = await travar(manager, id);
  if (lancamento.versao !== dados.versao) throw new AppError(VERSAO_DESATUALIZADA, 409);
  if (!lancamento.perdidoEm) throw new AppError("Este empréstimo não está dado como perdido.", 422);
  // Parcela de empréstimo só é encerrada pela perda (cancelar encerra o lançamento todo).
  await manager.update(Parcela, { lancamentoId: id }, { canceladaEm: null });
  await manager.update(
    Lancamento,
    { id },
    { perdidoEm: null, valorPerdido: null, motivoPerda: null, versao: lancamento.versao + 1 },
  );
  await auditoria.registrar(manager, contexto, {
    entidade: ENTIDADE,
    entidadeId: id,
    acao: "desfazer_perda",
  });
  return montar(manager, id);
}

export async function baixar(
  manager: EntityManager,
  contexto: Contexto,
  parcelaId: string,
  baixa: BaixaInput,
): Promise<LancamentoResposta> {
  const semTrava = await manager.findOneBy(Parcela, { id: parcelaId, usuarioId: dono() });
  if (!semTrava) throw new AppError("Parcela não encontrada.", 404);
  if (semTrava.faturaId) {
    throw new AppError("Compra no cartão é paga junto com a fatura.", 422);
  }
  const lancamento = await travar(manager, semTrava.lancamentoId);
  garantirSemPerda(lancamento);
  const parcela = await travarParcela(manager, parcelaId);
  await validarConta(baixa, pagamentoSai(lancamento.natureza));

  const movimentacao = await aplicarBaixa(manager, lancamento, parcela, baixa);
  await subirVersao(manager, lancamento);

  await auditoria.registrar(manager, contexto, {
    entidade: ENTIDADE,
    entidadeId: lancamento.id,
    acao: pagamentoSai(lancamento.natureza) ? "pagar" : "receber",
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

/** Soma das compras (parcelas não canceladas) de cada fatura. */
export async function comprasPorFatura(
  manager: EntityManager,
  faturaIds: string[],
): Promise<Map<string, number>> {
  if (faturaIds.length === 0) return new Map();
  const linhas = await manager
    .createQueryBuilder(Parcela, "p")
    .select("p.fatura_id", "faturaId")
    .addSelect("SUM(p.valor)", "total")
    .where("p.fatura_id IN (:...faturaIds) AND p.cancelada_em IS NULL", { faturaIds })
    .groupBy("p.fatura_id")
    .getRawMany<{ faturaId: string; total: string }>();
  return new Map(linhas.map((l) => [l.faturaId, Number(l.total)]));
}

/** As compras de uma fatura, com o essencial do lançamento de cada parcela. */
export async function itensDaFatura(manager: EntityManager, faturaId: string) {
  const parcelas = await manager
    .createQueryBuilder(Parcela, "p")
    .innerJoinAndSelect("p.lancamento", "l")
    .where("p.fatura_id = :faturaId AND p.cancelada_em IS NULL", { faturaId })
    .orderBy("l.data", "ASC")
    .addOrderBy("l.descricao", "ASC")
    .getMany();
  const ids = [...new Set(parcelas.map((p) => p.lancamentoId))];
  const totais = ids.length
    ? await manager
        .createQueryBuilder(Parcela, "p")
        .select("p.lancamento_id", "lancamentoId")
        .addSelect("COUNT(*)::int", "total")
        .where("p.lancamento_id IN (:...ids)", { ids })
        .groupBy("p.lancamento_id")
        .getRawMany<{ lancamentoId: string; total: number }>()
    : [];
  const totalDe = new Map(totais.map((t) => [t.lancamentoId, t.total]));
  return parcelas.map((p) => {
    const l = p.lancamento as Lancamento;
    return {
      parcelaId: p.id,
      lancamentoId: l.id,
      descricao: l.descricao,
      data: l.data,
      categoriaId: l.categoriaId,
      numero: p.numero,
      totalParcelas: totalDe.get(l.id) ?? 1,
      valor: p.valor,
    };
  });
}

/**
 * Receitas e despesas por mês de vencimento. De empréstimo, só a parte de juros de cada
 * parcela: o que você recebe de juros é receita; o que paga, despesa.
 */
/** Parcela encerrada pela perda vale o que foi recebido; as outras, o valor cheio. */
const VALOR_VALIDO = "(CASE WHEN p.cancelada_em IS NULL THEN p.valor ELSE p.valor_pago END)";

export async function resumoPorMes(de: string, ate: string) {
  const linhas = await dataSource
    .createQueryBuilder(Parcela, "p")
    .innerJoin("p.lancamento", "l")
    .select("to_char(p.vencimento, 'YYYY-MM')", "mes")
    .addSelect(
      `SUM(CASE WHEN l.natureza = 'receita' THEN p.valor
        WHEN l.natureza = 'emprestimo_concedido' THEN ${VALOR_VALIDO} * (l.valor_total - l.valor_emprestado) / l.valor_total
        ELSE 0 END)::bigint`,
      "receitas",
    )
    .addSelect(
      `SUM(CASE WHEN l.natureza = 'despesa' THEN p.valor
        WHEN l.natureza = 'emprestimo_tomado' THEN p.valor * (l.valor_total - l.valor_emprestado) / l.valor_total
        ELSE 0 END)::bigint`,
      "despesas",
    )
    .where("p.vencimento BETWEEN :de AND :ate AND p.usuario_id = :dono", { de, ate, dono: dono() })
    // Encerrada pela perda de um empréstimo, a parcela ainda conta o que foi recebido.
    .andWhere("(p.cancelada_em IS NULL OR (l.perdido_em IS NOT NULL AND p.valor_pago > 0))")
    .groupBy("mes")
    .orderBy("mes")
    .getRawMany<{ mes: string; receitas: string; despesas: string }>();
  const perdas = await dataSource
    .createQueryBuilder(Lancamento, "l")
    .select("to_char(l.perdido_em, 'YYYY-MM')", "mes")
    .addSelect("SUM(l.valor_perdido)::bigint", "total")
    .where("l.perdido_em BETWEEN :de AND :ate AND l.usuario_id = :dono", { de, ate, dono: dono() })
    .groupBy("mes")
    .getRawMany<{ mes: string; total: string }>();

  const meses = new Map(
    linhas.map((l) => [
      l.mes,
      { mes: l.mes, receitas: Number(l.receitas), despesas: Number(l.despesas) },
    ]),
  );
  for (const perda of perdas) {
    const mes = meses.get(perda.mes) ?? { mes: perda.mes, receitas: 0, despesas: 0 };
    mes.despesas += Number(perda.total);
    meses.set(perda.mes, mes);
  }
  return [...meses.values()].sort((a, b) => a.mes.localeCompare(b.mes));
}

/** Despesas por categoria principal (subcategoria soma na mãe), pelo vencimento das parcelas. */
export async function despesasPorCategoria(de: string, ate: string) {
  const linhas = await dataSource
    .createQueryBuilder(Parcela, "p")
    .innerJoin("p.lancamento", "l")
    .innerJoin("l.categoria", "c")
    .select("COALESCE(c.pai_id, c.id)", "categoriaId")
    .addSelect("SUM(p.valor)::bigint", "total")
    .where("l.natureza = 'despesa' AND p.cancelada_em IS NULL AND p.usuario_id = :dono", {
      dono: dono(),
    })
    .andWhere("p.vencimento BETWEEN :de AND :ate", { de, ate })
    .groupBy('"categoriaId"')
    .orderBy("total", "DESC")
    .getRawMany<{ categoriaId: string; total: string }>();
  return linhas.map((l) => ({ categoriaId: l.categoriaId, total: Number(l.total) }));
}
