import { SENHA_TAMANHO_MAXIMO } from "./auth.ts";
import { dataSchema } from "./dinheiro.ts";
import { z } from "./zod.ts";

/** Cada tela do sistema que um grupo de permissões libera (uma permissão por tela). */
export const AREAS = [
  "lancamentos",
  "pessoas",
  "orcamento",
  "metas",
  "relatorios",
  "contas",
  "formas_pagamento",
  "categorias",
  "instituicoes",
  "usuarios",
  "grupos",
] as const;
export type Area = (typeof AREAS)[number];

/** Como as telas aparecem agrupadas no cadastro do grupo. */
export const GRUPOS_DE_AREAS: { nome: string; areas: Area[] }[] = [
  { nome: "Dia a dia", areas: ["lancamentos", "pessoas", "orcamento", "metas", "relatorios"] },
  { nome: "Cadastros", areas: ["contas", "formas_pagamento", "categorias", "instituicoes"] },
  { nome: "Administração", areas: ["usuarios", "grupos"] },
];

export const NOMES_AREA: Record<Area, { nome: string; descricao: string }> = {
  lancamentos: {
    nome: "Lançamentos",
    descricao: "Contas a pagar e a receber, transferências, ajustes, faturas e extratos.",
  },
  pessoas: { nome: "Pessoas", descricao: "Fornecedores, quem paga e quem deve." },
  orcamento: { nome: "Orçamento", descricao: "Os limites de gasto de cada mês." },
  metas: { nome: "Metas", descricao: "As caixinhas." },
  relatorios: { nome: "Relatórios", descricao: "Gráficos, previsão, PDF e exportação." },
  contas: { nome: "Contas", descricao: "Contas de banco, carteira e saldos." },
  formas_pagamento: {
    nome: "Formas de pagamento",
    descricao: "PIX, boleto, débito e cartões de crédito.",
  },
  categorias: { nome: "Categorias", descricao: "Categorias e subcategorias." },
  instituicoes: { nome: "Instituições", descricao: "Os bancos." },
  usuarios: { nome: "Usuários", descricao: "Quem usa o Prumo." },
  grupos: { nome: "Grupos de permissões", descricao: "O que cada grupo pode fazer." },
};

/**
 * O que cada nível libera, escrito por extenso para as caixinhas de marcar dos grupos.
 * Sem `editar`, a tela só tem o que consultar.
 */
export const PERMISSOES_AREA: Record<Area, { ver: string; editar?: string }> = {
  lancamentos: {
    ver: "Ver contas a pagar e a receber, faturas e o histórico",
    editar: "Lançar, pagar, estornar, transferir, ajustar e importar extrato",
  },
  pessoas: {
    ver: "Ver as pessoas e quanto devem",
    editar: "Cadastrar, editar e excluir pessoas",
  },
  orcamento: { ver: "Ver o orçamento do mês", editar: "Montar e mudar o orçamento" },
  metas: {
    ver: "Ver as metas",
    editar: "Criar metas, guardar e retirar nas caixinhas",
  },
  relatorios: { ver: "Ver relatórios, baixar PDF e exportar" },
  contas: { ver: "Ver as contas e os saldos", editar: "Cadastrar, editar e excluir contas" },
  formas_pagamento: {
    ver: "Ver as formas de pagamento e os cartões",
    editar: "Cadastrar, editar e excluir formas de pagamento",
  },
  categorias: {
    ver: "Ver categorias e subcategorias",
    editar: "Cadastrar, editar e excluir categorias",
  },
  instituicoes: {
    ver: "Ver as instituições",
    editar: "Cadastrar, editar e excluir instituições",
  },
  usuarios: { ver: "Ver os usuários", editar: "Cadastrar e editar usuários" },
  grupos: {
    ver: "Ver os grupos de permissões",
    editar: "Criar grupos e mexer nas permissões",
  },
};

/** "ver" só consulta; "editar" também cria, altera e exclui. Sem nível: sem acesso. */
export const NIVEIS = ["ver", "editar"] as const;
export type Nivel = (typeof NIVEIS)[number];
export type Permissoes = Partial<Record<Area, Nivel>>;

export const NOMES_NIVEL: Record<Nivel, string> = { ver: "Ver", editar: "Editar" };

/** Editar inclui ver. */
export function pode(permissoes: Permissoes, area: Area, nivel: Nivel = "ver"): boolean {
  const tem = permissoes[area];
  return nivel === "ver" ? !!tem : tem === "editar";
}

/** O grupo Administrador tem tudo e não muda. */
export const TODAS_AS_PERMISSOES: Permissoes = Object.fromEntries(
  AREAS.map((a) => [a, "editar"]),
) as Permissoes;

const nome = (max: number) => z.string().trim().min(1, "Informe o nome.").max(max);
const email = z.string().trim().toLowerCase().pipe(z.email("Informe um e-mail válido.").max(254));
const senha = z.string().min(1, "Informe a senha.").max(SENHA_TAMANHO_MAXIMO);

export const grupoSchema = z
  .object({
    nome: nome(60),
    permissoes: z.partialRecord(z.enum(AREAS), z.enum(NIVEIS)),
  })
  .strict();
export type GrupoInput = z.infer<typeof grupoSchema>;

/** Telefone com DDD, só números (10 ou 11); vazio vira null. */
const telefone = z
  .string()
  .transform((t) => t.replace(/\D/g, "") || null)
  .nullish()
  .transform((t) => t ?? null)
  .refine((t) => t === null || /^\d{10,11}$/.test(t), "Telefone com DDD: 10 ou 11 números.");

export const UFS = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
] as const;

/** Campo de texto opcional: vazio vira null. */
const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((t) => t || null);

/** Endereço (tudo opcional). Sem nada preenchido, fica null. */
export const enderecoSchema = z
  .object({
    cep: z
      .string()
      .transform((t) => t.replace(/\D/g, "") || null)
      .nullish()
      .transform((t) => t ?? null)
      .refine((t) => t === null || /^\d{8}$/.test(t), "CEP com 8 números."),
    logradouro: textoOpcional(150),
    numero: textoOpcional(20),
    complemento: textoOpcional(80),
    bairro: textoOpcional(80),
    cidade: textoOpcional(80),
    uf: z
      .enum(UFS, "Selecione o estado.")
      .nullish()
      .transform((u) => u ?? null),
  })
  .strict()
  .nullish()
  .transform((e) => (e && Object.values(e).some((v) => v !== null) ? e : null));
export type Endereco = NonNullable<z.output<typeof enderecoSchema>>;

/** O que a pessoa conta sobre si (cadastro e perfil): tudo opcional. */
const sobre = {
  endereco: enderecoSchema,
  /** Como gosta de ser chamada: aparece na saudação e no menu. */
  apelido: z
    .string()
    .trim()
    .max(40)
    .nullish()
    .transform((t) => t || null),
  telefone,
  nascimento: dataSchema.nullish().transform((d) => d ?? null),
};

export const usuarioSchema = z
  .object({
    nome: nome(100),
    ...sobre,
    email,
    /** Senha inicial; a pessoa troca depois em Configurações › Segurança. */
    senha,
    grupoId: z.uuid("Selecione o grupo de permissões."),
    ativo: z.boolean(),
  })
  .strict();
export type UsuarioInput = z.infer<typeof usuarioSchema>;

/** Na edição a senha é opcional: preenchida, redefine a senha da pessoa. */
export const usuarioEdicaoSchema = usuarioSchema
  .extend({ senha: senha.nullable().default(null) })
  .strict();
export type UsuarioEdicaoInput = z.input<typeof usuarioEdicaoSchema>;

/** O próprio usuário muda os seus dados; trocar o e-mail (o login) pede a senha atual. */
export const perfilSchema = z
  .object({
    nome: nome(100),
    ...sobre,
    email,
    senha: z.string().max(SENHA_TAMANHO_MAXIMO).nullish(),
  })
  .strict();
export type PerfilInput = z.input<typeof perfilSchema>;

export const trocarSenhaSchema = z
  .object({
    atual: senha,
    nova: z.string().min(1, "Informe a nova senha.").max(SENHA_TAMANHO_MAXIMO),
  })
  .strict();

export interface Grupo {
  id: string;
  nome: string;
  administrador: boolean;
  permissoes: Permissoes;
  usuarios: number;
}

export interface Usuario {
  id: string;
  nome: string;
  apelido: string | null;
  telefone: string | null;
  nascimento: string | null;
  endereco: Endereco | null;
  email: string;
  grupoId: string;
  ativo: boolean;
  doisFatores: boolean;
}

/** Para escolher com quem compartilhar: só nome, nunca e-mail. */
export interface UsuarioResumo {
  id: string;
  nome: string;
}
