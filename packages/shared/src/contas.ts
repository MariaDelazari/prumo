import { centavosSchema, dataSchema } from "./dinheiro.ts";
import { z } from "./zod.ts";

export const TIPOS_CONTA = ["corrente", "poupanca", "investimento", "carteira", "outra"] as const;
export type TipoConta = (typeof TIPOS_CONTA)[number];

export const NOMES_TIPO_CONTA: Record<TipoConta, string> = {
  corrente: "Conta corrente",
  poupanca: "Poupança",
  investimento: "Investimento",
  carteira: "Carteira (dinheiro)",
  outra: "Outra",
};

/** Tipos que sempre pertencem a um banco. Carteira nunca pertence; "outra" pode ou não. */
export const TIPOS_COM_INSTITUICAO: readonly TipoConta[] = ["corrente", "poupanca", "investimento"];

export const contaSchema = z
  .object({
    nome: z.string().trim().min(1, "Informe o nome.").max(100),
    tipo: z.enum(TIPOS_CONTA, "Selecione o tipo."),
    instituicaoId: z.uuid("Selecione a instituição.").nullable(),
    saldoInicial: centavosSchema,
    dataSaldoInicial: dataSchema,
    ativa: z.boolean(),
  })
  .strict()
  .superRefine((conta, ctx) => {
    if (conta.tipo === "carteira" && conta.instituicaoId) {
      ctx.addIssue({
        code: "custom",
        path: ["instituicaoId"],
        message: "Carteira não pertence a uma instituição.",
      });
    }
    if (TIPOS_COM_INSTITUICAO.includes(conta.tipo) && !conta.instituicaoId) {
      ctx.addIssue({
        code: "custom",
        path: ["instituicaoId"],
        message: "Selecione a instituição.",
      });
    }
  });

export type ContaInput = z.infer<typeof contaSchema>;

export interface Conta extends ContaInput {
  id: string;
  /** Saldo inicial mais as entradas e menos as saídas registradas. */
  saldoAtual: number;
}
