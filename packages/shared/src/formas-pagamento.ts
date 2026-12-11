import { centavosSchema } from "./dinheiro.ts";
import { z } from "./zod.ts";

export const TIPOS_FORMA_PAGAMENTO = [
  "dinheiro",
  "pix",
  "debito",
  "credito",
  "boleto",
  "transferencia",
  "debito_automatico",
  "outra",
] as const;
export type TipoFormaPagamento = (typeof TIPOS_FORMA_PAGAMENTO)[number];

export const NOMES_TIPO_FORMA_PAGAMENTO: Record<TipoFormaPagamento, string> = {
  dinheiro: "Dinheiro",
  pix: "PIX",
  debito: "Cartão de débito",
  credito: "Cartão de crédito",
  boleto: "Boleto",
  transferencia: "Transferência",
  debito_automatico: "Débito automático",
  outra: "Outra",
};

/** Para que a forma serve: só pagar, só receber ou os dois. */
export const USOS_FORMA_PAGAMENTO = ["pagamentos", "recebimentos", "ambos"] as const;
export type UsoFormaPagamento = (typeof USOS_FORMA_PAGAMENTO)[number];

export const NOMES_USO_FORMA_PAGAMENTO: Record<UsoFormaPagamento, string> = {
  pagamentos: "Pagamentos",
  recebimentos: "Recebimentos",
  ambos: "Pagamentos e recebimentos",
};

export const TIPOS_CHAVE_PIX = ["cpf", "cnpj", "email", "telefone", "aleatoria"] as const;
export type TipoChavePix = (typeof TIPOS_CHAVE_PIX)[number];

export const NOMES_TIPO_CHAVE_PIX: Record<TipoChavePix, string> = {
  cpf: "CPF",
  cnpj: "CNPJ",
  email: "E-mail",
  telefone: "Telefone",
  aleatoria: "Chave aleatória",
};

/** Exemplo do formato de cada tipo de chave, para mostrar no campo. */
export const EXEMPLO_CHAVE_PIX: Record<TipoChavePix, string> = {
  cpf: "Só números, 11 dígitos",
  cnpj: "Só números, 14 dígitos",
  email: "voce@exemplo.com",
  telefone: "+5551999998888",
  aleatoria: "Chave de 36 caracteres",
};

/** Formato de cada tipo de chave, como o Banco Central define. */
const FORMATO_CHAVE_PIX: Record<TipoChavePix, RegExp> = {
  cpf: /^\d{11}$/,
  cnpj: /^\d{14}$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  telefone: /^\+55\d{10,11}$/,
  aleatoria: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
};

const digitos = (max: number, campo: string) =>
  z
    .string()
    .trim()
    .regex(new RegExp(`^\\d{1,${max}}$`), `${campo}: use só números (até ${max}).`)
    .nullable();

/** Percentual em centésimos (2,5% = 250), sem erro de arredondamento. */
const percentual = z.int().min(0).max(10000, "Use no máximo 100%.").nullable();

/**
 * Dados para receber por PIX. Usados para mostrar a chave e, numa integração futura,
 * gerar cobranças. As credenciais da integração nunca ficam aqui: só em variáveis de ambiente.
 */
export const chavePixSchema = z
  .object({
    tipoChave: z.enum(TIPOS_CHAVE_PIX, "Selecione o tipo da chave.").nullable(),
    chave: z.string().trim().max(77).nullable(),
  })
  .strict()
  .superRefine((pix, ctx) => {
    if (!pix.chave) return;
    if (!pix.tipoChave) {
      ctx.addIssue({ code: "custom", path: ["tipoChave"], message: "Selecione o tipo da chave." });
    } else if (!FORMATO_CHAVE_PIX[pix.tipoChave].test(pix.chave)) {
      ctx.addIssue({ code: "custom", path: ["chave"], message: "Chave em formato inválido." });
    }
  });

/**
 * Dados para emitir boletos (receber). Os nomes seguem os de bancos e cooperativas
 * (ex.: Sicredi: cooperativa, posto e código do beneficiário), e os padrões valem para
 * todo boleto emitido. Credenciais da integração ficam só em variáveis de ambiente.
 */
const detalhesBoleto = z
  .object({
    agencia: digitos(5, "Agência/cooperativa"),
    posto: digitos(2, "Posto"),
    codigoBeneficiario: digitos(12, "Código do beneficiário"),
    /** Juros ao mês, em centésimos de %. */
    juros: percentual,
    /** Multa por atraso, em centésimos de %. */
    multa: percentual,
    diasProtesto: z.int().min(0).max(90).nullable(),
    /** Até quantos dias após o vencimento o boleto ainda pode ser pago. */
    diasValidade: z.int().min(0).max(60).nullable(),
    /** Boleto híbrido: também traz um QR Code PIX. */
    comPix: z.boolean(),
  })
  .strict();

const base = {
  nome: z.string().trim().min(1, "Informe o nome.").max(60),
  uso: z.enum(USOS_FORMA_PAGAMENTO, "Selecione para que ela serve."),
  /** Conta (e, por ela, o banco ou cooperativa) por onde o dinheiro passa. */
  contaId: z.uuid("Selecione a conta."),
  observacao: z.string().trim().max(500).nullable(),
  ativa: z.boolean(),
};

const dia = (rotulo: string) =>
  z.int(`Informe o dia de ${rotulo}.`).min(1, "Dia de 1 a 31.").max(31, "Dia de 1 a 31.");

/**
 * Cartão de crédito: as compras vão para as faturas. A conta da forma é a que paga a fatura.
 * Compra antes do dia de fechamento entra na fatura daquele mês; no dia ou depois, na seguinte.
 */
const detalhesCredito = z
  .object({
    /** Os 4 últimos números, para reconhecer o cartão. */
    final: z
      .string()
      .trim()
      .regex(/^(\d{4})?$/, "Informe os 4 últimos números.")
      .nullable()
      .transform((t) => t || null),
    limite: centavosSchema.min(1, "O limite precisa ser maior que zero.").nullable(),
    diaFechamento: dia("fechamento"),
    diaVencimento: dia("vencimento"),
  })
  .strict();

const OUTROS_TIPOS = TIPOS_FORMA_PAGAMENTO.filter(
  (t) => t !== "pix" && t !== "boleto" && t !== "credito",
);

export const formaPagamentoSchema = z
  .discriminatedUnion("tipo", [
    z.object({ ...base, tipo: z.literal("pix"), detalhes: chavePixSchema }).strict(),
    z.object({ ...base, tipo: z.literal("boleto"), detalhes: detalhesBoleto }).strict(),
    z.object({ ...base, tipo: z.literal("credito"), detalhes: detalhesCredito }).strict(),
    z.object({ ...base, tipo: z.enum(OUTROS_TIPOS), detalhes: z.object({}).strict() }).strict(),
  ])
  .refine((f) => f.tipo !== "credito" || f.uso === "pagamentos", {
    message: "Cartão de crédito serve só para pagar.",
    path: ["uso"],
  });

export type FormaPagamentoInput = z.infer<typeof formaPagamentoSchema>;
export type DetalhesPix = z.infer<typeof chavePixSchema>;
export type DetalhesBoleto = z.infer<typeof detalhesBoleto>;
export type DetalhesCredito = z.output<typeof detalhesCredito>;

export type FormaPagamento = FormaPagamentoInput & { id: string };

/** Detalhes vazios de cada tipo, para começar um cadastro ou trocar de tipo. */
export function detalhesVazios(tipo: TipoFormaPagamento): FormaPagamentoInput["detalhes"] {
  if (tipo === "pix") return { tipoChave: null, chave: null };
  if (tipo === "credito") {
    return { final: null, limite: null, diaFechamento: 1, diaVencimento: 10 };
  }
  if (tipo === "boleto") {
    return {
      agencia: null,
      posto: null,
      codigoBeneficiario: null,
      juros: null,
      multa: null,
      diasProtesto: null,
      diasValidade: null,
      comPix: false,
    };
  }
  return {};
}
