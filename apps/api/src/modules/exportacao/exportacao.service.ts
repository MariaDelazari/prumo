import { dataSource } from "../../database/data-source.ts";
import { dono } from "../../shared/dono.ts";
import { Parcela } from "../lancamentos/parcela.entity.ts";
import { Movimentacao } from "../movimentacoes/movimentacao.entity.ts";

/** "1234.5" → "1234,50": vírgula decimal, como o Excel em português espera. */
const reais = (centavos: number | string) => (Number(centavos) / 100).toFixed(2).replace(".", ",");

/** "2026-12-10" → "10/12/2026". */
const data = (iso: string | null | undefined) => (iso ? iso.split("-").reverse().join("/") : "");

/** Marca de UTF-8 no começo do arquivo: sem ela, o Excel troca os acentos. */
const BOM = "\uFEFF";

/** Campo seguro para CSV: aspas em volta e aspas internas dobradas. */
const campo = (valor: unknown) => `"${String(valor ?? "").replaceAll('"', '""')}"`;

/**
 * CSV com ";" (o separador do Excel em português) e BOM, para os acentos abrirem certos.
 * Começa com "=", "+", "-" ou "@"? Ganha um apóstrofo: o Excel não executa como fórmula.
 */
function csv(cabecalho: string[], linhas: unknown[][]): string {
  const seguro = (v: unknown) => {
    const texto = String(v ?? "");
    return campo(
      /^[=+\-@]/.test(texto) && Number.isNaN(Number(texto.replace(",", "."))) ? `'${texto}` : texto,
    );
  };
  return `${BOM}${[cabecalho, ...linhas].map((l) => l.map(seguro).join(";")).join("\r\n")}\r\n`;
}

const NATUREZAS: Record<string, string> = {
  despesa: "Despesa",
  receita: "Receita",
  emprestimo_concedido: "Emprestei",
  emprestimo_tomado: "Peguei emprestado",
};

/** Parcelas com vencimento no período (pagas, em aberto e canceladas). */
export async function parcelas(de: string, ate: string): Promise<string> {
  const linhas = await dataSource
    .createQueryBuilder(Parcela, "p")
    .innerJoin("p.lancamento", "l")
    .leftJoin("l.categoria", "c")
    .leftJoin("categorias", "mae", "mae.id = c.pai_id")
    .leftJoin("l.pessoa", "pe")
    .leftJoin("l.cartao", "ca")
    .select([
      "p.vencimento AS vencimento",
      "l.data AS data",
      "l.descricao AS descricao",
      "l.natureza AS natureza",
      "COALESCE(mae.nome || ' › ' || c.nome, c.nome) AS categoria",
      "pe.nome AS pessoa",
      "ca.nome AS cartao",
      "p.numero AS numero",
      "(SELECT COUNT(*) FROM parcelas x WHERE x.lancamento_id = l.id) AS total",
      "p.valor AS valor",
      "p.valor_pago AS pago",
      "p.cancelada_em AS cancelada",
    ])
    .where("p.vencimento BETWEEN :de AND :ate AND p.usuario_id = :dono", { de, ate, dono: dono() })
    .orderBy("p.vencimento")
    .getRawMany<Record<string, string | null>>();
  return csv(
    [
      "Vencimento",
      "Data",
      "Descrição",
      "Tipo",
      "Categoria",
      "Pessoa",
      "Cartão",
      "Parcela",
      "Valor",
      "Pago",
      "Situação",
    ],
    linhas.map((l) => [
      data(l.vencimento),
      data(l.data),
      l.descricao,
      NATUREZAS[l.natureza ?? ""],
      l.categoria,
      l.pessoa,
      l.cartao,
      `${l.numero}/${l.total}`,
      reais(l.valor ?? 0),
      reais(l.pago ?? 0),
      l.cancelada
        ? "Cancelada"
        : Number(l.pago) >= Number(l.valor)
          ? "Paga"
          : Number(l.pago) > 0
            ? "Paga em parte"
            : "Em aberto",
    ]),
  );
}

const ORIGENS: Record<string, string> = {
  baixa: "Pagamento/recebimento",
  transferencia: "Transferência",
  ajuste: "Ajuste de saldo",
  emprestimo: "Empréstimo",
  fatura: "Pagamento de fatura",
};

/** Todo dinheiro que entrou e saiu das contas no período, inclusive os estornados. */
export async function extrato(de: string, ate: string): Promise<string> {
  const linhas = await dataSource
    .createQueryBuilder(Movimentacao, "m")
    .innerJoin("m.conta", "co")
    .leftJoin("m.parcela", "p")
    .leftJoin("p.lancamento", "l")
    .leftJoin("m.lancamento", "le")
    .leftJoin("m.transferencia", "t")
    .select([
      "m.data AS data",
      "co.nome AS conta",
      "m.origem AS origem",
      "COALESCE(l.descricao, le.descricao, t.descricao, m.justificativa) AS descricao",
      "m.direcao AS direcao",
      "m.valor AS valor",
      "m.motivo_anulacao AS estorno",
    ])
    .where("m.data BETWEEN :de AND :ate AND m.usuario_id = :dono", { de, ate, dono: dono() })
    .orderBy("m.data")
    .addOrderBy("m.criada_em")
    .getRawMany<Record<string, string | null>>();
  return csv(
    ["Data", "Conta", "Origem", "Descrição", "Entrada", "Saída", "Estornado (motivo)"],
    linhas.map((l) => [
      data(l.data),
      l.conta,
      ORIGENS[l.origem ?? ""],
      l.descricao,
      l.direcao === "entrada" ? reais(l.valor ?? 0) : "",
      l.direcao === "saida" ? reais(l.valor ?? 0) : "",
      l.estorno,
    ]),
  );
}
