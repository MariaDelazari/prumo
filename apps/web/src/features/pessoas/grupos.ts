import type { Relacionamento } from "@prumo/shared";

/**
 * Submenus de Pessoas, pela direção do dinheiro. São filtros do mesmo cadastro único:
 * quem é fornecedor e também me paga aparece nos dois, sem cadastro duplicado.
 */
export const GRUPOS_PESSOAS = [
  {
    chave: "todas",
    rotulo: "Todas",
    titulo: "Pessoas",
    descricao: "Todas as pessoas e empresas com quem você tem dinheiro envolvido.",
    relacionamentos: null,
  },
  {
    chave: "fornecedores",
    rotulo: "Fornecedores",
    titulo: "Fornecedores",
    descricao: "A quem você paga: empresas e pessoas que vendem produtos ou serviços para você.",
    relacionamentos: ["fornecedor"],
  },
  {
    chave: "pagantes",
    rotulo: "Pagantes",
    titulo: "Pagantes",
    descricao: "Quem te paga: clientes e fontes de renda, como o seu empregador.",
    relacionamentos: ["cliente", "fonte_renda"],
  },
  {
    chave: "me-devem",
    rotulo: "Me devem",
    titulo: "Me devem",
    descricao: "Quem pegou dinheiro emprestado com você ou ainda tem algo a te pagar.",
    relacionamentos: ["devedor"],
  },
  {
    chave: "eu-devo",
    rotulo: "Eu devo",
    titulo: "Eu devo",
    descricao: "A quem você deve: empréstimos e valores que ainda vai pagar.",
    relacionamentos: ["credor"],
  },
] as const satisfies readonly {
  chave: string;
  rotulo: string;
  titulo: string;
  descricao: string;
  relacionamentos: readonly Relacionamento[] | null;
}[];

export type GrupoPessoas = (typeof GRUPOS_PESSOAS)[number];

export const grupoPessoas = (chave: string | null | undefined) =>
  GRUPOS_PESSOAS.find((g) => g.chave === chave);
