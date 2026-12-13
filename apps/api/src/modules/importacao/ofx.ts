import { centavosSchema, dataSchema } from "@prumo/shared";

/** Uma transação lida do extrato. Valor em centavos: negativo é saída, positivo é entrada. */
export interface TransacaoOfx {
  idExterno: string;
  data: string;
  valor: number;
  descricao: string;
}

/**
 * Lê as transações de um arquivo OFX (o formato que os bancos exportam). O OFX antigo é
 * SGML, com tags que nem sempre fecham, então a leitura é por bloco <STMTTRN> e por tag.
 * Os bancos brasileiros costumam mandar em Windows-1252 (latin1): o cabeçalho diz qual.
 */
export function lerOfx(bytes: Buffer): TransacaoOfx[] {
  const cabecalho = bytes.subarray(0, 400).toString("latin1");
  const latin1 =
    /CHARSET:\s*(1252|ISO-?8859-1)/i.test(cabecalho) || /ENCODING:\s*USASCII/i.test(cabecalho);
  const texto = bytes.toString(latin1 ? "latin1" : "utf8");

  const tag = (bloco: string, nome: string) =>
    bloco.match(new RegExp(`<${nome}>([^<\\r\\n]*)`, "i"))?.[1]?.trim() ?? "";

  const transacoes: TransacaoOfx[] = [];
  for (const [, bloco = ""] of texto.matchAll(
    /<STMTTRN>([\s\S]*?)(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>)/gi,
  )) {
    const data = tag(bloco, "DTPOSTED").slice(0, 8);
    const valor = Math.round(Number.parseFloat(tag(bloco, "TRNAMT").replace(",", ".")) * 100);
    const iso = `${data.slice(0, 4)}-${data.slice(4, 6)}-${data.slice(6, 8)}`;
    // Data que não existe (ex.: mês 13) ou valor fora do que o Prumo guarda: a linha é ignorada.
    const valida =
      /^\d{8}$/.test(data) &&
      dataSchema.safeParse(iso).success &&
      valor !== 0 &&
      centavosSchema.safeParse(Math.abs(valor)).success;
    if (!valida) continue;
    const descricao = (tag(bloco, "MEMO") || tag(bloco, "NAME") || "Sem descrição").replace(
      /\s+/g,
      " ",
    );
    // Sem FITID (alguns bancos omitem), a identidade vem da data, do valor e da descrição.
    const idExterno = (tag(bloco, "FITID") || `${iso}|${valor}|${descricao}`).slice(0, 255);
    transacoes.push({ idExterno, data: iso, valor, descricao: descricao.slice(0, 150) });
  }
  return transacoes;
}
