import { chavePixSchema } from "./formas-pagamento.ts";
import { enderecoSchema } from "./usuarios.ts";
import { z } from "./zod.ts";

export const TIPOS_PESSOA = ["fisica", "juridica"] as const;
export type TipoPessoa = (typeof TIPOS_PESSOA)[number];

export const NOMES_TIPO_PESSOA: Record<TipoPessoa, string> = {
  fisica: "Pessoa física",
  juridica: "Empresa",
};

/** Papéis que a pessoa tem comigo; uma mesma pessoa pode ter vários (sem cadastro duplicado). */
export const RELACIONAMENTOS = [
  "fornecedor",
  "cliente",
  "devedor",
  "credor",
  "fonte_renda",
  "outro",
] as const;
export type Relacionamento = (typeof RELACIONAMENTOS)[number];

export const NOMES_RELACIONAMENTO: Record<Relacionamento, string> = {
  fornecedor: "Fornecedor",
  cliente: "Cliente",
  devedor: "Me deve",
  credor: "Eu devo",
  fonte_renda: "Fonte de renda",
  outro: "Outro",
};

/** Dígito verificador de CPF/CNPJ (módulo 11) a partir dos pesos. */
function digito(numeros: string, pesos: number[]): number {
  const soma = pesos.reduce((total, peso, i) => total + Number(numeros[i]) * peso, 0);
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

export function cpfValido(cpf: string): boolean {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1+$/.test(cpf)) return false;
  const d1 = digito(cpf, [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = digito(cpf, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return cpf.endsWith(`${d1}${d2}`);
}

export function cnpjValido(cnpj: string): boolean {
  if (!/^\d{14}$/.test(cnpj) || /^(\d)\1+$/.test(cnpj)) return false;
  const d1 = digito(cnpj, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = digito(cnpj, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return cnpj.endsWith(`${d1}${d2}`);
}

/** Só os números: "123.456.789-09" → "12345678909". Vazio vira null. */
const somenteDigitos = z
  .string()
  .transform((texto) => texto.replace(/\D/g, ""))
  .transform((digitos) => digitos || null)
  .nullable();

export const pessoaSchema = z
  .object({
    tipo: z.enum(TIPOS_PESSOA, "Selecione o tipo."),
    nome: z.string().trim().min(1, "Informe o nome.").max(150),
    /** CPF (física) ou CNPJ (jurídica), só números. */
    documento: somenteDigitos,
    /** Opcional: fornecedor, cliente, devedor... (nenhum também vale). */
    relacionamentos: z
      .array(z.enum(RELACIONAMENTOS))
      .default([])
      .transform((lista) => [...new Set(lista)]),
    telefone: somenteDigitos.refine(
      (tel) => tel === null || /^\d{10,11}$/.test(tel),
      "Telefone com DDD: 10 ou 11 números.",
    ),
    email: z.email("E-mail inválido.").max(254).nullable(),
    observacao: z.string().trim().max(1000).nullable(),
    /** Endereço (opcional); a busca por CNPJ ou CEP preenche. */
    endereco: enderecoSchema,
    /** Chave PIX para pagar ou cobrar a pessoa; sem chave, fica null. */
    pix: chavePixSchema
      .nullable()
      .default(null)
      .transform((pix) => (pix?.chave ? pix : null)),
    ativa: z.boolean(),
  })
  .strict()
  .superRefine((pessoa, ctx) => {
    if (!pessoa.documento) return;
    const valido =
      pessoa.tipo === "fisica" ? cpfValido(pessoa.documento) : cnpjValido(pessoa.documento);
    if (!valido) {
      const message = pessoa.tipo === "fisica" ? "CPF inválido." : "CNPJ inválido.";
      ctx.addIssue({ code: "custom", path: ["documento"], message });
    }
  });

export type PessoaInput = z.input<typeof pessoaSchema>;
export type PessoaDados = z.output<typeof pessoaSchema>;

export interface Pessoa extends PessoaDados {
  id: string;
}
