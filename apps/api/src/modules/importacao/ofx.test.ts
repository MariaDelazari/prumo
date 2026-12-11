import { describe, expect, it } from "vitest";
import { lerOfx } from "./ofx.ts";

const OFX = `OFXHEADER:100
DATA:OFXSGML
CHARSET:1252

<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261205120000[-3:BRT]
<TRNAMT>-45.90
<FITID>ABC123
<MEMO>COMPRA PADARIA SÃO JOÃO
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20261206
<TRNAMT>1500,00
<NAME>PIX RECEBIDO
</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;

describe("lerOfx", () => {
  it("lê saídas e entradas, com acentos em Windows-1252 e vírgula decimal", () => {
    const transacoes = lerOfx(Buffer.from(OFX, "latin1"));
    expect(transacoes).toEqual([
      {
        idExterno: "ABC123",
        data: "2026-12-05",
        valor: -4590,
        descricao: "COMPRA PADARIA SÃO JOÃO",
      },
      {
        idExterno: "2026-12-06|150000|PIX RECEBIDO",
        data: "2026-12-06",
        valor: 150000,
        descricao: "PIX RECEBIDO",
      },
    ]);
  });

  it("arquivo que não é OFX não traz nada", () => {
    expect(lerOfx(Buffer.from("isto não é um extrato"))).toEqual([]);
  });
});
