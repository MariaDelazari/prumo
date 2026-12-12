/** Tipos de arquivo aceitos, pelo conteúdo (assinatura dos primeiros bytes), nunca pelo nome. */
export type TipoArquivo = "application/pdf" | "image/jpeg" | "image/png" | "image/webp";

export function tipoPeloConteudo(dados: Buffer): TipoArquivo | null {
  const inicio = dados.subarray(0, 12);
  if (inicio.subarray(0, 4).toString("latin1") === "%PDF") return "application/pdf";
  if (inicio[0] === 0xff && inicio[1] === 0xd8 && inicio[2] === 0xff) return "image/jpeg";
  if (inicio.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  if (
    inicio.subarray(0, 4).toString("latin1") === "RIFF" &&
    inicio.subarray(8, 12).toString("latin1") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}
