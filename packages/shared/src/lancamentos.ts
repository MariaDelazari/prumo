import { centavosSchema, dataRealizadaSchema, dataSchema } from "./dinheiro.ts";
import { z } from "./zod.ts";

/**
 * Despesa e receita entram no resultado do mês. Empréstimo não: o dinheiro sai (ou entra)
 * e vira algo a receber (ou a pagar) da pessoa; só os juros contam como receita ou despesa.
 */
export const NATUREZAS_LANCAMENTO = [
  "despesa",
  "receita",
  "emprestimo_concedido",
  "emprestimo_tomado",
] as const;
export type NaturezaLancamento = (typeof NATUREZAS_LANCAMENTO)[number];

/** As que têm categoria e entram no resultado (e as únicas que podem ser recorrentes). */
export const NATUREZAS_RESULTADO = ["despesa", "receita"] as const;
export type NaturezaResultado = (typeof NATUREZAS_RESULTADO)[number];

export const NOMES_NATUREZA_LANCAMENTO: Record<NaturezaLancamento, string> = {
  despesa: "Despesa",
  receita: "Receita",
  emprestimo_concedido: "Emprestei",
  emprestimo_tomado: "Peguei emprestado",
};

export const ehEmprestimo = (natureza: NaturezaLancamento) =>
  natureza === "emprestimo_concedido" || natureza === "emprestimo_tomado";

/** Pagar uma parcela tira dinheiro da conta (despesa, empréstimo que você pegou)? */
export const pagamentoSai = (natureza: NaturezaLancamento) =>
  natureza === "despesa" || natureza === "emprestimo_tomado";

/** Fixa se repete todo mês com valor parecido (aluguel); variável muda (mercado). */
export const CLASSIFICACOES_LANCAMENTO = ["fixa", "variavel"] as const;
export type ClassificacaoLancamento = (typeof CLASSIFICACOES_LANCAMENTO)[number];

export const NOMES_CLASSIFICACAO_LANCAMENTO: Record<ClassificacaoLancamento, string> = {
  fixa: "Fixa",
  variavel: "Variável",
};

/** Situação gravável da parcela. "Vencida" não entra: depende do dia de hoje e é calculada na tela. */
export const SITUACOES_PARCELA = ["pendente", "parcial", "paga", "cancelada"] as const;
export type SituacaoParcela = (typeof SITUACOES_PARCELA)[number];

export const MAXIMO_PARCELAS = 360;

const valorPositivo = centavosSchema.min(1, "O valor precisa ser maior que zero.");
const texto = (maximo: number) => z.string().trim().max(maximo);
const opcional = (maximo: number) =>
  texto(maximo)
    .nullable()
    .transform((t) => t || null);

/**
 * Campos do lançamento em si, iguais na criação e na edição. Categoria e classificação
 * são obrigatórias em despesa e receita; empréstimo não tem nenhuma das duas.
 */
const cabecalho = {
  descricao: texto(150).min(1, "Informe a descrição."),
  data: dataSchema,
  categoriaId: z.uuid("Selecione a categoria.").nullable(),
  pessoaId: z.uuid().nullable(),
  classificacao: z.enum(CLASSIFICACOES_LANCAMENTO, "Selecione a classificação.").nullable(),
  observacao: opcional(1000),
};

type Cabecalho = {
  categoriaId: string | null;
  classificacao: string | null;
  pessoaId: string | null;
};

/** Confere os campos que dependem da natureza; os erros aparecem nos campos certos. */
function conferirNatureza(natureza: NaturezaLancamento, dados: Cabecalho, ctx: z.RefinementCtx) {
  if (ehEmprestimo(natureza)) {
    if (!dados.pessoaId) {
      ctx.addIssue({
        code: "custom",
        path: ["pessoaId"],
        message: "Informe com quem é o empréstimo.",
      });
    }
    return;
  }
  if (!dados.categoriaId) {
    ctx.addIssue({ code: "custom", path: ["categoriaId"], message: "Selecione a categoria." });
  }
  if (!dados.classificacao) {
    ctx.addIssue({
      code: "custom",
      path: ["classificacao"],
      message: "Selecione a classificação.",
    });
  }
}

/** Pagamento ou recebimento de uma parcela (baixa). Pode ser parcial. */
export const baixaSchema = z
  .object({
    contaId: z.uuid("Selecione a conta."),
    formaPagamentoId: z.uuid().nullable(),
    data: dataRealizadaSchema,
    valor: valorPositivo,
  })
  .strict();

export const lancamentoSchema = z
  .object({
    natureza: z.enum(NATUREZAS_LANCAMENTO, "Selecione o tipo."),
    ...cabecalho,
    /** Só no empréstimo: quanto foi emprestado. As parcelas somam o total a devolver. */
    valorEmprestado: valorPositivo.nullable().default(null),
    parcelas: z
      .array(z.object({ vencimento: dataSchema, valor: valorPositivo }).strict())
      .min(1, "Informe ao menos uma parcela.")
      .max(MAXIMO_PARCELAS, `No máximo ${MAXIMO_PARCELAS} parcelas.`),
    /**
     * Despesa e receita: "já pago", quita a 1ª parcela inteira na mesma operação.
     * Empréstimo: obrigatório, é a conta de onde o dinheiro saiu (ou onde entrou).
     */
    pagamento: baixaSchema.omit({ valor: true }).nullable(),
    /**
     * Compra no cartão de crédito: as parcelas vão para as faturas (o vencimento de cada uma
     * é o da fatura) e são pagas junto com ela.
     */
    cartaoId: z.uuid().nullable().default(null),
  })
  .strict()
  .superRefine((l, ctx) => {
    conferirNatureza(l.natureza, l, ctx);
    if (l.cartaoId) {
      if (l.natureza !== "despesa") {
        ctx.addIssue({ code: "custom", path: ["cartaoId"], message: "No cartão, só despesa." });
      }
      if (l.pagamento) {
        ctx.addIssue({
          code: "custom",
          path: ["cartaoId"],
          message: "Compra no cartão é paga junto com a fatura.",
        });
      }
    }
    if (!ehEmprestimo(l.natureza)) return;
    if (!l.valorEmprestado) {
      ctx.addIssue({
        code: "custom",
        path: ["valorEmprestado"],
        message: "Informe o valor emprestado.",
      });
    } else if (l.parcelas.reduce((soma, p) => soma + p.valor, 0) < l.valorEmprestado) {
      ctx.addIssue({
        code: "custom",
        path: ["parcelas"],
        message: "O total a devolver não pode ser menor que o valor emprestado.",
      });
    }
    if (!l.pagamento) {
      ctx.addIssue({
        code: "custom",
        path: ["pagamento", "contaId"],
        message: "Selecione a conta.",
      });
    }
  });

/** Edição: o lançamento e o vencimento/valor das parcelas que já existem. */
export const lancamentoEdicaoSchema = z
  .object({
    ...cabecalho,
    parcelas: z
      .array(z.object({ id: z.uuid(), vencimento: dataSchema, valor: valorPositivo }).strict())
      .min(1)
      .max(MAXIMO_PARCELAS),
    /** Versão que estava na tela: se outra aba salvou antes, a edição é recusada. */
    versao: z.int().min(1),
  })
  .strict();

export const motivoSchema = z.object({ motivo: texto(500).min(3, "Explique o motivo.") }).strict();

export const cancelamentoSchema = motivoSchema.extend({ versao: z.int().min(1) }).strict();

/** Desfazer uma ação que só confere a versão (ex.: desfazer a perda de um empréstimo). */
export const versaoSchema = z.object({ versao: z.int().min(1) }).strict();

/** Período e filtros da listagem de parcelas. */
export const filtroParcelasSchema = z
  .object({
    de: dataSchema.optional(),
    ate: dataSchema.optional(),
    /** Só as que ainda têm saldo a pagar/receber (não pagas e não canceladas). */
    pendentes: z.enum(["true", "false"]).optional(),
  })
  .strict();

export type LancamentoInput = z.input<typeof lancamentoSchema>;
export type LancamentoDados = z.output<typeof lancamentoSchema>;
export type LancamentoEdicaoInput = z.input<typeof lancamentoEdicaoSchema>;
export type LancamentoEdicaoDados = z.output<typeof lancamentoEdicaoSchema>;
export type BaixaInput = z.infer<typeof baixaSchema>;
export type FiltroParcelas = z.infer<typeof filtroParcelasSchema>;

export interface Baixa {
  id: string;
  contaId: string;
  formaPagamentoId: string | null;
  data: string;
  valor: number;
  anuladaEm: string | null;
  motivoAnulacao: string | null;
}

export interface Parcela {
  id: string;
  numero: number;
  vencimento: string;
  valor: number;
  valorPago: number;
  situacao: SituacaoParcela;
  /** Só nas compras no cartão: a fatura em que a parcela é cobrada. */
  faturaId: string | null;
}

export interface Lancamento {
  id: string;
  natureza: NaturezaLancamento;
  descricao: string;
  data: string;
  categoriaId: string | null;
  pessoaId: string | null;
  classificacao: ClassificacaoLancamento | null;
  observacao: string | null;
  valorTotal: number;
  /** Só no empréstimo: quanto foi emprestado (o resto do total são juros). */
  valorEmprestado: number | null;
  /** Só no empréstimo: o dinheiro que saiu (ou entrou) na conta quando foi feito. */
  desembolso: Pick<Baixa, "contaId" | "data" | "valor" | "anuladaEm"> | null;
  canceladoEm: string | null;
  motivoCancelamento: string | null;
  /** Empréstimo concedido que não vai voltar: o valor é o que faltava do emprestado. */
  perda: { data: string; valor: number; motivo: string } | null;
  versao: number;
  /** Preenchido quando foi gerado por uma recorrência. */
  recorrenciaId: string | null;
  /** Compra no cartão de crédito. */
  cartaoId: string | null;
  parcelas: (Parcela & { baixas: Baixa[] })[];
}

/** O dinheiro que saiu (emprestei) ou entrou (peguei emprestado) no dia do empréstimo. */
export interface EmprestimoFeito {
  /** Da movimentação do dia do empréstimo. */
  id: string;
  lancamentoId: string;
  natureza: NaturezaLancamento;
  descricao: string;
  pessoaId: string | null;
  contaId: string;
  data: string;
  valor: number;
  anuladaEm: string | null;
}

/** Linha das listagens (a pagar, a receber...): uma parcela com o essencial do lançamento. */
export interface ParcelaLista extends Parcela {
  lancamentoId: string;
  natureza: NaturezaLancamento;
  descricao: string;
  categoriaId: string | null;
  pessoaId: string | null;
  recorrenciaId: string | null;
  cartaoId: string | null;
  totalParcelas: number;
  /** Alguma parcela do lançamento (esta ou outra) já recebeu pagamento: não dá para cancelar. */
  lancamentoComPagamento: boolean;
  /** Parte da parcela que é juros (só em empréstimo; nos outros, 0). */
  juros: number;
}

export function situacaoParcela(p: {
  valor: number;
  valorPago: number;
  canceladaEm: unknown;
}): SituacaoParcela {
  if (p.canceladaEm) return "cancelada";
  if (p.valorPago >= p.valor) return "paga";
  return p.valorPago > 0 ? "parcial" : "pendente";
}

/** Soma meses mantendo o dia; se o mês não tem o dia (31/01 + 1 mês), usa o último dia dele. */
export function somarMeses(data: string, meses: number): string {
  const [ano, mes, dia] = data.split("-").map(Number) as [number, number, number];
  const total = ano * 12 + (mes - 1) + meses;
  const novoAno = Math.floor(total / 12);
  const novoMes = (total % 12) + 1;
  const ultimoDia = new Date(Date.UTC(novoAno, novoMes, 0)).getUTCDate();
  const doisDigitos = (n: number) => String(n).padStart(2, "0");
  return `${novoAno}-${doisDigitos(novoMes)}-${doisDigitos(Math.min(dia, ultimoDia))}`;
}

/**
 * Divide o total em parcelas mensais. Os centavos que sobram da divisão vão para as
 * primeiras parcelas (R$ 100 em 3× = 33,34 + 33,33 + 33,33), então a soma bate sempre.
 */
export function gerarParcelas(
  totalCentavos: number,
  quantidade: number,
  primeiroVencimento: string,
): { vencimento: string; valor: number }[] {
  const base = Math.floor(totalCentavos / quantidade);
  const sobra = totalCentavos - base * quantidade;
  return Array.from({ length: quantidade }, (_, i) => ({
    vencimento: somarMeses(primeiroVencimento, i),
    valor: base + (i < sobra ? 1 : 0),
  }));
}
