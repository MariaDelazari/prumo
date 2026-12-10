import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { dataSource } from "../../database/data-source.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";

usarBancoDeTeste();

let api: Awaited<ReturnType<typeof entrar>>;
let corrente: string;
let carteira: string;

const conta = async (nome: string, saldoInicial: number) =>
  (
    await api.post("/api/contas").send({
      nome,
      tipo: "carteira",
      instituicaoId: null,
      saldoInicial,
      dataSaldoInicial: "2026-12-01",
      ativa: true,
    })
  ).body.id as string;

beforeEach(async () => {
  api = await entrar(criarApp());
  corrente = await conta("Corrente", 100000);
  carteira = await conta("Carteira", 0);
});

const enviar = (caminho: string, corpo: object, chave: string = randomUUID()) =>
  api.post(caminho).set("Idempotency-Key", chave).send(corpo);

const transferir = (dados: object = {}) =>
  enviar("/api/transferencias", {
    contaOrigemId: corrente,
    contaDestinoId: carteira,
    data: "2026-12-10",
    valor: 30000,
    descricao: "",
    ...dados,
  });

const saldos = async () =>
  Object.fromEntries(
    (await api.get("/api/contas")).body.map((c: { nome: string; saldoAtual: number }) => [
      c.nome,
      c.saldoAtual,
    ]),
  );

describe("transferências", () => {
  it("tira da origem e põe no destino, sem mexer no total", async () => {
    const res = await transferir();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ valor: 30000, descricao: null, anuladaEm: null });
    expect(await saldos()).toEqual({ Carteira: 30000, Corrente: 70000 });
  });

  it("recusa a mesma conta, conta inativa e data antes do saldo inicial", async () => {
    expect((await transferir({ contaDestinoId: corrente })).status).toBe(400);
    expect((await transferir({ data: "2026-11-30" })).status).toBe(422);
    await api.put(`/api/contas/${carteira}`).send({
      nome: "Carteira",
      tipo: "carteira",
      instituicaoId: null,
      saldoInicial: 0,
      dataSaldoInicial: "2026-12-01",
      ativa: false,
    });
    expect((await transferir()).status).toBe(422);
  });

  it("estorno devolve o dinheiro nas duas pontas e não estorna duas vezes", async () => {
    const { body } = await transferir();
    const estorno = await enviar(`/api/transferencias/${body.id}/estornar`, {
      motivo: "Conta errada",
    });
    expect(estorno.status).toBe(200);
    expect(estorno.body).toMatchObject({ motivoAnulacao: "Conta errada" });
    expect(await saldos()).toEqual({ Carteira: 0, Corrente: 100000 });

    const deNovo = await enviar(`/api/transferencias/${body.id}/estornar`, { motivo: "Outra vez" });
    expect(deNovo.status).toBe(422);
  });

  it("só a descrição pode ser editada", async () => {
    const { body } = await transferir();
    const editada = await api
      .put(`/api/transferencias/${body.id}`)
      .send({ descricao: "Reserva de emergência" });
    expect(editada.body).toMatchObject({ descricao: "Reserva de emergência", valor: 30000 });
    const comValor = await api
      .put(`/api/transferencias/${body.id}`)
      .send({ descricao: "x", valor: 1 });
    expect(comValor.status).toBe(400);
  });

  it("repetir a mesma chave não duplica", async () => {
    const chave = randomUUID();
    const corpo = {
      contaOrigemId: corrente,
      contaDestinoId: carteira,
      data: "2026-12-10",
      valor: 1000,
      descricao: null,
    };
    const primeira = await enviar("/api/transferencias", corpo, chave);
    const repetida = await enviar("/api/transferencias", corpo, chave);
    expect(repetida.body.id).toBe(primeira.body.id);
    expect((await api.get("/api/transferencias")).body).toHaveLength(1);
  });

  it("lista por período e registra no histórico", async () => {
    await transferir({ data: "2026-12-10" });
    await transferir({ data: "2027-01-05" });
    const dezembro = await api.get("/api/transferencias?de=2026-12-01&ate=2026-12-31");
    expect(dezembro.body).toHaveLength(1);

    const [{ total }] = await dataSource.query(
      "SELECT COUNT(*)::int AS total FROM auditoria WHERE entidade = $1",
      ["transferencia"],
    );
    expect(total).toBe(2);
  });

  it("o movimento de uma transferência não pode ser estornado como pagamento", async () => {
    await transferir();
    const [{ id }] = await dataSource.query(
      "SELECT id FROM movimentacoes WHERE origem = $1 LIMIT 1",
      ["transferencia"],
    );
    const res = await enviar(`/api/lancamentos/baixas/${id}/estornar`, { motivo: "Tentativa" });
    expect(res.status).toBe(422);
  });
});
