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

export const formaPagamentoSchema = z
  .object({
    nome: z.string().trim().min(1, "Informe o nome.").max(60),
    tipo: z.enum(TIPOS_FORMA_PAGAMENTO, "Selecione o tipo."),
    /** Conta usada por padrão ao lançar com esta forma; pode ser trocada em cada lançamento. */
    contaId: z.uuid("Selecione a conta.").nullable(),
    ativa: z.boolean(),
  })
  .strict()
  .refine((forma) => forma.tipo !== "credito" || !forma.contaId, {
    // A compra no crédito vai para a fatura do cartão, não sai direto de uma conta.
    path: ["contaId"],
    message: "Cartão de crédito não sai direto de uma conta.",
  });

export type FormaPagamentoInput = z.infer<typeof formaPagamentoSchema>;

export interface FormaPagamento extends FormaPagamentoInput {
  id: string;
}
