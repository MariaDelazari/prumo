import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";

usarBancoDeTeste();

let api: Awaited<ReturnType<typeof entrar>>;

beforeEach(async () => {
  api = await entrar(criarApp());
});

const meta = { nome: "Viagem", valorAlvo: 500000, prazo: "2027-07-01", ativa: true };
const movimento = (tipo: string, valor: number) => ({
  tipo,
  valor,
  data: "2026-12-10",
  observacao: "",
});

describe("metas", () => {
  it("guarda e retira, sem passar do que está guardado", async () => {
    const { body } = await api.post("/api/metas").send(meta);
    await api.post(`/api/metas/${body.id}/movimentos`).send(movimento("aporte", 100000));
    const retirada = await api
      .post(`/api/metas/${body.id}/movimentos`)
      .send(movimento("retirada", 30000));
    expect(retirada.body).toMatchObject({ guardado: 70000 });
    expect(retirada.body.movimentos).toHaveLength(2);

    const demais = await api
      .post(`/api/metas/${body.id}/movimentos`)
      .send(movimento("retirada", 70001));
    expect(demais.status).toBe(422);

    const apagado = await api.delete(`/api/metas/movimentos/${retirada.body.movimentos[0].id}`);
    expect(apagado.body.guardado).toBeGreaterThan(0);
  });

  it("edita e exclui com os movimentos", async () => {
    const { body } = await api.post("/api/metas").send(meta);
    await api.post(`/api/metas/${body.id}/movimentos`).send(movimento("aporte", 1000));
    const editada = await api.put(`/api/metas/${body.id}`).send({ ...meta, nome: "Viagem Chile" });
    expect(editada.body).toMatchObject({ nome: "Viagem Chile", guardado: 1000 });
    expect((await api.delete(`/api/metas/${body.id}`)).status).toBe(204);
    expect((await api.get("/api/metas")).body).toEqual([]);
  });
});
