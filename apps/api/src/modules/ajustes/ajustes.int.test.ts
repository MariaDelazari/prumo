import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { dataSource } from "../../database/data-source.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";

usarBancoDeTeste();

let api: Awaited<ReturnType<typeof entrar>>;
let contaId: string;

beforeEach(async () => {
  api = await entrar(criarApp());
  const conta = await api.post("/api/contas").send({
    nome: "Carteira",
    tipo: "carteira",
    instituicaoId: null,
    saldoInicial: 10000,
    dataSaldoInicial: "2026-12-01",
    ativa: true,
  });
  contaId = conta.body.id;
});

const enviar = (caminho: string, corpo: object, chave: string = randomUUID()) =>
  api.post(caminho).set("Idempotency-Key", chave).send(corpo);

const ajustar = (dados: object = {}) =>
  enviar("/api/ajustes", {
    contaId,
    data: "2026-12-10",
    saldoReal: 8770,
    justificativa: "Tarifa que não lancei",
    ...dados,
  });

const saldo = async () => (await api.get("/api/contas")).body[0].saldoAtual;
const saldoEm = async (data: string) =>
  (await api.get(`/api/contas/${contaId}/saldo?data=${data}`)).body.saldo;

describe("ajustes", () => {
  it("lança a diferença para baixo como saída", async () => {
    const res = await ajustar();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ direcao: "saida", valor: 1230 });
    expect(await saldo()).toBe(8770);
  });

  it("lança a diferença para cima como entrada, mesmo com saldo negativo", async () => {
    expect((await ajustar({ saldoReal: 15000 })).body).toMatchObject({
      direcao: "entrada",
      valor: 5000,
    });
    expect((await ajustar({ saldoReal: -2000, data: "2026-12-11" })).body).toMatchObject({
      direcao: "saida",
      valor: 17000,
    });
    expect(await saldo()).toBe(-2000);
  });

  it("calcula pelo saldo na data, não pelo de hoje", async () => {
    await ajustar({ data: "2026-12-20", saldoReal: 9000 });
    expect(await saldoEm("2026-12-05")).toBe(10000);
    expect(await saldoEm("2026-12-20")).toBe(9000);

    // Ajuste no dia 05 compara com o saldo daquele dia (10.000), não com o de hoje.
    expect((await ajustar({ data: "2026-12-05", saldoReal: 10500 })).body).toMatchObject({
      direcao: "entrada",
      valor: 500,
    });
  });

  it("recusa saldo já certo, justificativa curta e data antes do saldo inicial", async () => {
    expect((await ajustar({ saldoReal: 10000 })).status).toBe(422);
    expect((await ajustar({ justificativa: "x" })).status).toBe(400);
    expect((await ajustar({ data: "2026-11-30" })).status).toBe(422);
  });

  it("estorno devolve o saldo e não estorna duas vezes", async () => {
    const { body } = await ajustar();
    const estorno = await enviar(`/api/ajustes/${body.id}/estornar`, { motivo: "Achei o erro" });
    expect(estorno.body).toMatchObject({ motivoAnulacao: "Achei o erro" });
    expect(await saldo()).toBe(10000);
    expect((await enviar(`/api/ajustes/${body.id}/estornar`, { motivo: "De novo" })).status).toBe(
      422,
    );
  });

  it("só a justificativa pode ser editada", async () => {
    const { body } = await ajustar();
    const editado = await api
      .put(`/api/ajustes/${body.id}`)
      .send({ justificativa: "Tarifa do mês" });
    expect(editado.body).toMatchObject({ justificativa: "Tarifa do mês", valor: 1230 });
    expect(
      (await api.put(`/api/ajustes/${body.id}`).send({ justificativa: "x", valor: 1 })).status,
    ).toBe(400);
  });

  it("dois ajustes ao mesmo tempo não corrigem a mesma diferença duas vezes", async () => {
    await Promise.all([ajustar(), ajustar()]);
    expect(await saldo()).toBe(8770);
  });

  it("não aparece como transferência nem como pagamento, e fica no histórico", async () => {
    const { body } = await ajustar();
    expect((await api.get("/api/transferencias")).body).toHaveLength(0);
    expect(
      (await enviar(`/api/lancamentos/baixas/${body.id}/estornar`, { motivo: "Tentativa" })).status,
    ).toBe(422);
    expect((await api.get("/api/ajustes?de=2026-12-01&ate=2026-12-31")).body).toHaveLength(1);
    const [{ total }] = await dataSource.query(
      "SELECT COUNT(*)::int AS total FROM auditoria WHERE entidade = $1",
      ["ajuste"],
    );
    expect(total).toBe(1);
  });
});
