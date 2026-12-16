import type { Avatar } from "./avatar.ts";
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
  "logs",
] as const;
export type Area = (typeof AREAS)[number];

/** Como as telas aparecem agrupadas no cadastro do grupo. */
export const GRUPOS_DE_AREAS: { nome: string; areas: Area[] }[] = [
  { nome: "Dia a dia", areas: ["lancamentos", "pessoas", "orcamento", "metas", "relatorios"] },
  { nome: "Cadastros", areas: ["contas", "formas_pagamento", "categorias", "instituicoes"] },
  { nome: "Administração", areas: ["usuarios", "grupos", "logs"] },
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
  logs: { nome: "Logs", descricao: "Quem fez o quê, quando e de onde." },
};

/** Cada coisa que se pode fazer numa tela; o grupo libera uma a uma. */
export const ACOES = [
  "ver",
  "criar",
  "editar",
  "excluir",
  "cancelar",
  "pagar",
  "estornar",
  "transferir",
  "ajustar",
  "importar",
  "recorrencias",
  "guardar",
  "compartilhar",
  "exportar",
] as const;
export type Acao = (typeof ACOES)[number];

/**
 * As ações de cada tela, escritas por extenso para as caixinhas do grupo. "Ver" sempre vem
 * primeiro: sem ele, a tela nem aparece (e marcar qualquer outra marca o ver junto).
 */
export const ACOES_DA_AREA: Record<Area, { acao: Acao; nome: string }[]> = {
  lancamentos: [
    { acao: "ver", nome: "Ver contas a pagar e a receber e as faturas" },
    { acao: "criar", nome: "Lançar contas" },
    { acao: "editar", nome: "Editar contas e anexos" },
    { acao: "cancelar", nome: "Cancelar e excluir contas (e dar empréstimo como perdido)" },
    { acao: "pagar", nome: "Pagar e receber (inclusive faturas)" },
    { acao: "estornar", nome: "Estornar pagamentos, transferências e ajustes" },
    { acao: "transferir", nome: "Transferir entre contas" },
    { acao: "ajustar", nome: "Ajustar saldo" },
    { acao: "recorrencias", nome: "Criar e editar contas recorrentes" },
    { acao: "importar", nome: "Importar extrato e criar regras" },
  ],
  pessoas: [
    { acao: "ver", nome: "Ver as pessoas" },
    { acao: "criar", nome: "Cadastrar pessoas" },
    { acao: "editar", nome: "Editar pessoas" },
    { acao: "excluir", nome: "Excluir pessoas" },
  ],
  orcamento: [
    { acao: "ver", nome: "Ver o orçamento do mês" },
    { acao: "editar", nome: "Montar e mudar o orçamento" },
  ],
  metas: [
    { acao: "ver", nome: "Ver as metas" },
    { acao: "criar", nome: "Criar metas" },
    { acao: "editar", nome: "Editar metas" },
    { acao: "excluir", nome: "Excluir metas" },
    { acao: "guardar", nome: "Guardar e retirar nas caixinhas" },
    { acao: "compartilhar", nome: "Compartilhar caixinhas" },
  ],
  relatorios: [
    { acao: "ver", nome: "Ver relatórios" },
    { acao: "exportar", nome: "Baixar PDF e exportar planilhas" },
  ],
  contas: [
    { acao: "ver", nome: "Ver as contas e os saldos" },
    { acao: "criar", nome: "Cadastrar contas" },
    { acao: "editar", nome: "Editar contas" },
    { acao: "excluir", nome: "Excluir contas" },
  ],
  formas_pagamento: [
    { acao: "ver", nome: "Ver as formas de pagamento e os cartões" },
    { acao: "criar", nome: "Cadastrar formas de pagamento" },
    { acao: "editar", nome: "Editar formas de pagamento" },
    { acao: "excluir", nome: "Excluir formas de pagamento" },
  ],
  categorias: [
    { acao: "ver", nome: "Ver categorias e subcategorias" },
    { acao: "criar", nome: "Cadastrar categorias" },
    { acao: "editar", nome: "Editar categorias" },
    { acao: "excluir", nome: "Excluir categorias" },
  ],
  instituicoes: [
    { acao: "ver", nome: "Ver as instituições" },
    { acao: "criar", nome: "Cadastrar instituições" },
    { acao: "editar", nome: "Editar instituições" },
    { acao: "excluir", nome: "Excluir instituições" },
  ],
  usuarios: [
    { acao: "ver", nome: "Ver os usuários" },
    { acao: "criar", nome: "Cadastrar usuários" },
    { acao: "editar", nome: "Editar e desativar usuários" },
    { acao: "excluir", nome: "Excluir usuários (sem movimentação)" },
  ],
  grupos: [
    { acao: "ver", nome: "Ver os grupos de permissões" },
    { acao: "criar", nome: "Criar grupos" },
    { acao: "editar", nome: "Mudar as permissões dos grupos" },
    { acao: "excluir", nome: "Excluir grupos" },
  ],
  logs: [{ acao: "ver", nome: "Ver os logs (quem fez o quê)" }],
};

/** Uma permissão é "tela.ação", ex.: "lancamentos.pagar". */
export type Permissao = `${Area}.${Acao}`;
export type Permissoes = Permissao[];

export const TODAS_AS_PERMISSOES: Permissoes = AREAS.flatMap((area) =>
  ACOES_DA_AREA[area].map(({ acao }) => `${area}.${acao}` as Permissao),
);

/** A tela libera essa ação? */
export function pode(permissoes: readonly string[], area: Area, acao: Acao = "ver"): boolean {
  return permissoes.includes(`${area}.${acao}`);
}

const nome = (max: number) => z.string().trim().min(1, "Informe o nome.").max(max);
const email = z.string().trim().toLowerCase().pipe(z.email("Informe um e-mail válido.").max(254));
const senha = z.string().min(1, "Informe a senha.").max(SENHA_TAMANHO_MAXIMO);

export const grupoSchema = z
  .object({
    nome: nome(60),
    // Só as permissões que existem, sem repetir; qualquer ação de uma tela libera o "ver" dela.
    permissoes: z
      .array(z.enum(TODAS_AS_PERMISSOES as [Permissao, ...Permissao[]]))
      .max(TODAS_AS_PERMISSOES.length)
      .transform((lista) => {
        const comVer = lista.flatMap((p) => [p, `${p.split(".")[0]}.ver` as Permissao]);
        return TODAS_AS_PERMISSOES.filter((p) => comVer.includes(p));
      }),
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
  avatar: Avatar | null;
}

/** Para escolher com quem compartilhar: só nome, nunca e-mail. */
export interface UsuarioResumo {
  id: string;
  nome: string;
}
