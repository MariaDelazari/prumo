import { z } from "./zod.ts";

/** Cores do avatar (ícone ou iniciais); a tela transforma cada uma num degradê. */
export const CORES_AVATAR = [
  "esmeralda",
  "azul",
  "violeta",
  "rosa",
  "laranja",
  "ambar",
  "ciano",
  "grafite",
] as const;

/** Ícones que a pessoa pode usar no lugar da foto. */
export const ICONES_AVATAR = [
  "sorriso",
  "coracao",
  "estrela",
  "sol",
  "lua",
  "folha",
  "flor",
  "cafe",
  "musica",
  "aviao",
  "foguete",
  "gato",
  "cachorro",
  "joia",
  "coroa",
  "livro",
] as const;

/** Foto enviada: até 400 KB (a tela reduz para 320×320 antes de mandar). */
export const TAMANHO_MAXIMO_FOTO = 400 * 1024;

/** Escolher ícone ou iniciais (a foto vai por outro caminho, como arquivo). */
export const avatarSchema = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("iniciais"), cor: z.enum(CORES_AVATAR) }).strict(),
  z
    .object({ tipo: z.literal("icone"), icone: z.enum(ICONES_AVATAR), cor: z.enum(CORES_AVATAR) })
    .strict(),
]);

export type AvatarInput = z.infer<typeof avatarSchema>;

/** Como a pessoa aparece: sem nada, as iniciais na cor padrão. `versao` muda a cada foto nova. */
export type Avatar = AvatarInput | { tipo: "foto"; versao: number };

/** Fundos prontos da capa do perfil; a tela transforma cada um num degradê. */
export const FUNDOS_CAPA = [
  "esmeralda",
  "oceano",
  "aurora",
  "por_do_sol",
  "lavanda",
  "floresta",
  "areia",
  "noite",
] as const;

/** Imagem da capa: até 1 MB (a tela reduz para 1500×500 antes de mandar). */
export const TAMANHO_MAXIMO_CAPA = 1024 * 1024;

export const capaSchema = z
  .object({ tipo: z.literal("fundo"), fundo: z.enum(FUNDOS_CAPA) })
  .strict();

export type CapaInput = z.infer<typeof capaSchema>;

/** A capa atrás da foto: um fundo pronto ou uma imagem (`versao` muda a cada imagem nova). */
export type Capa = z.infer<typeof capaSchema> | { tipo: "imagem"; versao: number };
