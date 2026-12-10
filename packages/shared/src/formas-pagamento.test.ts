import { describe, expect, it } from "vitest";
import { detalhesVazios, formaPagamentoSchema } from "./formas-pagamento.ts";

const CONTA = "0190f3c4-0000-7000-8000-000000000000";

function campos(dados: { tipo: string; [campo: string]: unknown }) {
  const r = formaPagamentoSchema.safeParse({
    nome: "Forma",
    uso: "ambos",
    contaId: CONTA,
    observacao: null,
    ativa: true,
    detalhes: detalhesVazios(dados.tipo as never),
    ...dados,
  });
  return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
}

describe("formaPagamentoSchema", () => {
  it("exige conta; no cartão de crédito, é a conta que paga a fatura", () => {
    expect(campos({ tipo: "dinheiro" })).toEqual([]);
    expect(campos({ tipo: "dinheiro", contaId: null })).toEqual(["contaId"]);
    const credito = {
      tipo: "credito",
      uso: "pagamentos",
      detalhes: { final: "1234", limite: 300000, diaFechamento: 3, diaVencimento: 10 },
    };
    expect(campos(credito)).toEqual([]);
    expect(campos({ ...credito, uso: "ambos" })).toEqual(["uso"]);
  });

  it("valida a chave PIX conforme o tipo", () => {
    const pix = (tipoChave: string | null, chave: string) =>
      campos({ tipo: "pix", detalhes: { tipoChave, chave } });
    expect(pix("cpf", "12345678901")).toEqual([]);
    expect(pix("email", "eu@exemplo.com")).toEqual([]);
    expect(pix("telefone", "+5551999998888")).toEqual([]);
    expect(pix("cpf", "123")).toEqual(["detalhes.chave"]);
    expect(pix(null, "eu@exemplo.com")).toEqual(["detalhes.tipoChave"]);
  });

  it("valida os dados e padrões do boleto", () => {
    const boleto = (extra: object) =>
      campos({ tipo: "boleto", detalhes: { ...detalhesVazios("boleto"), ...extra } });
    expect(
      boleto({ agencia: "0100", posto: "02", codigoBeneficiario: "12345", juros: 100, multa: 200 }),
    ).toEqual([]);
    expect(boleto({ agencia: "01a" })).toEqual(["detalhes.agencia"]);
    expect(boleto({ multa: 2.5 })).toEqual(["detalhes.multa"]);
  });

  it("não aceita detalhes de outro tipo", () => {
    expect(campos({ tipo: "dinheiro", detalhes: { chave: "x" } })).not.toEqual([]);
  });
});
