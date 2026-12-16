import { randomUUID } from "node:crypto";
import { hojeNoBrasil, somarMeses } from "@prumo/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { dataSource } from "../../database/data-source.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";
import { gerarTodas } from "./recorrencias.service.ts";

usarBancoDeTeste();

let api: Awaited<ReturnType<typeof entrar>>;
let categoriaId: string;
let contaId: string;
// O "hoje" do sistema é o dia no Brasil, não o do fuso da máquina (o CI roda em UTC).
const hoje = hojeNoBrasil();
const mesAtual = hoje.slice(0, 7);

beforeEach(async () => {
  api = await entrar(criarApp());
  categoriaId = (
    await api.post("/api/categorias").send({
      nome: "Internet",
      tipo: "despesa",
      paiId: null,
      icone: "casa",
      cor: "azul",
      ativa: true,
    })
  ).body.id;
  contaId = (
    await api.post("/api/contas").send({
      nome: "Carteira",
      tipo: "carteira",
      instituicaoId: null,
      saldoInicial: 0,
      dataSaldoInicial: somarMeses(hoje, -13),
      ativa: true,
    })
  ).body.id;
});

const enviar = (caminho: string, corpo: object, chave: string = randomUUID()) =>
  api.post(caminho).set("Idempotency-Key", chave).send(corpo);

const regra = (dados: object = {}) => ({
  natureza: "despesa",
  descricao: "Internet",
  categoriaId,
  pessoaId: null,
  classificacao: "fixa",
  observacao: null,
  valor: 9990,
  fim: null,
  frequencia: "mensal",
  dia: 28,
  mes: null,
  inicio: `${mesAtual}-01`,
  ...dados,
});

const criar = (dados: object = {}) => enviar("/api/recorrencias", regra(dados));

/** Edição: só os campos que podem mudar depois de criada. */
function editar(id: string, dados: object) {
  const { natureza: _n, frequencia: _f, dia: _d, mes: _m, inicio: _i, ...editaveis } = regra();
  return api.put(`/api/recorrencias/${id}`).send({ ...editaveis, ativa: true, ...dados });
}

async function ocorrencias(recorrenciaId: string) {
  const parcelas = (await api.get("/api/lancamentos/parcelas")).body as {
    recorrenciaId: string;
    vencimento: string;
    valor: number;
    situacao: string;
    lancamentoId: string;
    id: string;
  }[];
  return parcelas.filter((p) => p.recorrenciaId === recorrenciaId);
}

describe("recorrências", () => {
  it("ao criar, gera este mês e os próximos 2", async () => {
    const res = await criar();
    expect(res.status).toBe(201);
    const datas = (await ocorrencias(res.body.id)).map((p) => p.vencimento);
    expect(datas).toEqual(
      [0, 1, 2].map((n) => `${somarMeses(`${mesAtual}-01`, n).slice(0, 7)}-28`),
    );
    expect(res.body.proxima).toBe(datas[0]);
  });

  it("gerar de novo não duplica", async () => {
    const { body } = await criar();
    await gerarTodas();
    await gerarTodas();
    expect(await ocorrencias(body.id)).toHaveLength(3);
  });

  it("um mês cancelado à mão não volta", async () => {
    const { body } = await criar();
    const [primeira] = await ocorrencias(body.id);
    await enviar(`/api/lancamentos/${primeira?.lancamentoId}/cancelar`, {
      motivo: "Pulei este mês",
      versao: 1,
    });
    await gerarTodas();
    const situacoes = (await ocorrencias(body.id)).map((p) => p.situacao);
    expect(situacoes).toEqual(["cancelada", "pendente", "pendente"]);
  });

  it("editar leva o valor às próximas não alteradas e não mexe nas pagas", async () => {
    const { body } = await criar({ inicio: somarMeses(`${mesAtual}-01`, -1) });
    const antes = await ocorrencias(body.id);
    const passada = antes[0];
    const ultima = antes.at(-1);
    await enviar(`/api/lancamentos/parcelas/${passada?.id}/baixas`, {
      contaId,
      formaPagamentoId: null,
      data: passada?.vencimento,
      valor: 9990,
    });

    const editada = await editar(body.id, { valor: 12000 });
    expect(editada.status).toBe(200);

    const depois = await ocorrencias(body.id);
    expect(depois.find((p) => p.id === passada?.id)?.valor).toBe(9990);
    expect(depois.find((p) => p.id === ultima?.id)?.valor).toBe(12000);
  });

  it("encerrar cancela as próximas não pagas", async () => {
    const { body } = await criar();
    await editar(body.id, { fim: `${mesAtual}-28` });
    const situacoes = (await ocorrencias(body.id)).map((p) => p.situacao);
    expect(situacoes).toEqual(["pendente", "cancelada", "cancelada"]);
  });

  it("semanal gera toda semana no dia escolhido", async () => {
    const { body } = await criar({ frequencia: "semanal", dia: 5, intervalo: 1 });
    const datas = (await ocorrencias(body.id)).map((p) => p.vencimento);
    expect(datas.length).toBeGreaterThan(4);
    // Todas na sexta-feira (dia 5), uma semana depois da outra.
    for (const data of datas) expect(new Date(`${data}T12:00:00Z`).getUTCDay()).toBe(5);
  });

  it("anual gera no mês e dia escolhidos", async () => {
    const mesQueVem = Number(somarMeses(`${mesAtual}-01`, 1).slice(5, 7));
    const { body } = await criar({ frequencia: "anual", dia: 10, mes: mesQueVem });
    const datas = (await ocorrencias(body.id)).map((p) => p.vencimento);
    expect(datas).toEqual([`${somarMeses(`${mesAtual}-01`, 1).slice(0, 7)}-10`]);
  });

  it("recusa categoria de receita e início com mais de 1 ano", async () => {
    expect((await criar({ natureza: "receita" })).status).toBe(422);
    expect((await criar({ inicio: somarMeses(hoje, -13) })).status).toBe(422);
  });

  it("desativada para de gerar; reativada, completa o que falta", async () => {
    const { body } = await criar();
    await editar(body.id, { ativa: false });
    // Simula a passagem do tempo: a última ocorrência ainda não tinha sido criada
    // (some a ocorrência e a marca de até onde a regra já gerou volta para a anterior).
    const lista = await ocorrencias(body.id);
    const ultima = lista.at(-1);
    await dataSource.query("DELETE FROM parcelas WHERE id = $1", [ultima?.id]);
    await dataSource.query("DELETE FROM lancamentos WHERE id = $1", [ultima?.lancamentoId]);
    await dataSource.query("UPDATE recorrencias SET gerada_ate = $1 WHERE id = $2", [
      lista.at(-2)?.vencimento,
      body.id,
    ]);

    await gerarTodas();
    expect(await ocorrencias(body.id)).toHaveLength(2);

    await editar(body.id, { ativa: true });
    expect(await ocorrencias(body.id)).toHaveLength(3);
  });
});
