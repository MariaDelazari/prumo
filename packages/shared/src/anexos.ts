/** Tipos aceitos: fotos e PDF. O servidor confere pelos primeiros bytes, não pela extensão. */
export const TIPOS_ANEXO = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
export type TipoAnexo = (typeof TIPOS_ANEXO)[number];

/** 10 MB. */
export const TAMANHO_MAXIMO_ANEXO = 10 * 1024 * 1024;

export interface Anexo {
  id: string;
  lancamentoId: string;
  nome: string;
  mime: TipoAnexo;
  tamanho: number;
  criadoEm: string;
}
