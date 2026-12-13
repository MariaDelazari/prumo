import { randomUUID } from "node:crypto";
import { ACOES_DA_AREA, type Area, hojeNoBrasil } from "@prumo/shared";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";
import { gerarTodas } from "../recorrencias/recorrencias.service.ts";

usarBancoDeTeste();

type Cliente = Awaited<ReturnType<typeof entrar>>;

const SENHA_BIA = "Cachoeira-Verde-Estrela";
let app: ReturnType<typeof criarApp>;
let maria: Cliente;
let bia: Cliente;
let biaId: string;
let grupoFamiliaId: string;

/** Todas as ações das telas, como quando se marca a tela inteira. */
const tudo = (...areas: Area[]) =>
  areas.flatMap((area) => ACOES_DA_AREA[area].map(({ acao }) => `${area}.${acao}`));
// Família: lança e planeja, vê os cadastros, sem relatórios e sem usuários.
const FAMILIA = [...tudo("lancamentos", "orcamento", "metas"), "contas.ver", "categorias.ver"];

async function login(email: string, senha: string) {
  const agente = request.agent(app);
  await agente.post("/api/auth/login").send({ email, senha }).expect(200);
  return agente;
}

const novaConta = (api: Cliente, nome = "Carteira") =>
  api.post("/api/contas").send({
    nome,
    tipo: "carteira",
    instituicaoId: null,
    saldoInicial: 10000,
    dataSaldoInicial: "2026-12-01",
    ativa: true,
  });

/** A Bia já nasce com as categorias padrão; a Maria (criada pelo teste) não, então cria uma. */
async function categoriaDe(api: Cliente) {
  const existentes = (await api.get("/api/categorias")).body as {
    id: string;
    tipo: string;
    paiId: string | null;
  }[];
  const despesa = existentes.find((c) => c.tipo === "despesa" && !c.paiId);
  if (despesa) return despesa.id;
  const nova = await api.post("/api/categorias").send({
    nome: "Mercado",
    tipo: "despesa",
    paiId: null,
    icone: "refeicao",
    cor: "laranja",
    ativa: true,
  });
  return nova.body.id as string;
}

const despesa = (categoriaId: string) => ({
  natureza: "despesa",
  descricao: "Mercado",
  data: "2026-12-05",
  categoriaId,
  pessoaId: null,
  classificacao: "variavel",
  observacao: "",
  parcelas: [{ vencimento: "2026-12-10", valor: 3000 }],
  pagamento: null,
});

const enviar = (api: Cliente, caminho: string, corpo: object) =>
  api.post(caminho).set("Idempotency-Key", randomUUID()).send(corpo);

beforeEach(async () => {
  app = criarApp();
  maria = await entrar(app);
  const grupo = await maria
    .post("/api/usuarios/grupos")
    .send({ nome: "Família", permissoes: FAMILIA });
  expect(grupo.status).toBe(201);
  grupoFamiliaId = grupo.body.id;
  const criada = await maria.post("/api/usuarios").send({
    nome: "Bia",
    email: "bia@exemplo.com",
    senha: SENHA_BIA,
    grupoId: grupoFamiliaId,
    ativo: true,
  });
  expect(criada.status).toBe(201);
  biaId = criada.body.id;
  bia = await login("bia@exemplo.com", SENHA_BIA);
});

describe("cada usuário só vê os próprios dados", () => {
  it("listas, detalhes e vínculos com dados de outro usuário", async () => {
    const conta = await novaConta(maria);
    const categoriaMaria = await categoriaDe(maria);
    const lancamento = await enviar(maria, "/api/lancamentos", despesa(categoriaMaria));
    expect(lancamento.status).toBe(201);

    // A Bia começa com as próprias categorias padrão e nada mais.
    expect((await bia.get("/api/contas")).body).toEqual([]);
    expect((await bia.get("/api/categorias")).body.length).toBeGreaterThan(0);
    expect((await bia.get("/api/categorias")).body.map((c: { id: string }) => c.id)).not.toContain(
      categoriaMaria,
    );
    expect((await bia.get("/api/lancamentos/parcelas")).body).toEqual([]);
    expect((await bia.get(`/api/lancamentos/${lancamento.body.id}`)).status).toBe(404);
    expect((await bia.get(`/api/contas`)).body).toEqual([]);

    // Não dá para usar a categoria de outra pessoa.
    const comCategoriaAlheia = await enviar(bia, "/api/lancamentos", despesa(categoriaMaria));
    expect(comCategoriaAlheia.status).toBe(422);

    // Nem pagar ou cancelar o que é dela.
    const parcelaId = lancamento.body.parcelas[0].id;
    const baixa = await enviar(bia, `/api/lancamentos/parcelas/${parcelaId}/baixas`, {
      contaId: conta.body.id,
      formaPagamentoId: null,
      data: "2026-12-10",
      valor: 3000,
    });
    expect(baixa.status).toBe(404);

    // O lançamento da Bia fica só com ela; o relatório da Maria não muda.
    const daBia = await enviar(bia, "/api/lancamentos", despesa(await categoriaDe(bia)));
    expect(daBia.status).toBe(201);
    expect((await maria.get("/api/lancamentos/parcelas")).body).toHaveLength(1);
    const resumo = await maria.get("/api/relatorios/mensal?de=2026-12-01&ate=2026-12-31");
    expect(resumo.body).toEqual([{ mes: "2026-12", receitas: 0, despesas: 3000 }]);
  });

  it("nomes iguais em usuários diferentes não conflitam", async () => {
    expect((await novaConta(maria, "Nubank")).status).toBe(201);
    // A Bia só vê cadastros; a Maria dá permissão de editar para o teste.
    await maria.put(`/api/usuarios/grupos/${grupoFamiliaId}`).send({
      nome: "Família",
      permissoes: tudo("lancamentos", "contas"),
    });
    expect((await novaConta(bia, "Nubank")).status).toBe(201);
  });

  it("recorrências geram os lançamentos de cada dono", async () => {
    const regra = (categoriaId: string) => ({
      natureza: "despesa",
      descricao: "Academia",
      categoriaId,
      pessoaId: null,
      classificacao: "fixa",
      observacao: null,
      valor: 9900,
      frequencia: "mensal",
      dia: 28,
      mes: null,
      inicio: `${hojeNoBrasil().slice(0, 7)}-01`,
      fim: null,
    });
    expect((await enviar(maria, "/api/recorrencias", regra(await categoriaDe(maria)))).status).toBe(
      201,
    );
    expect((await enviar(bia, "/api/recorrencias", regra(await categoriaDe(bia)))).status).toBe(
      201,
    );
    await gerarTodas();
    const daMaria = (await maria.get("/api/lancamentos/parcelas")).body;
    const daBia = (await bia.get("/api/lancamentos/parcelas")).body;
    expect(daMaria.length).toBeGreaterThan(0);
    expect(daMaria.length).toBe(daBia.length);
    expect((await bia.get("/api/recorrencias")).body).toHaveLength(1);
  });
});

describe("permissões por área", () => {
  it("ver não deixa alterar; sem a área, nem ver", async () => {
    expect((await bia.get("/api/contas")).status).toBe(200);
    expect((await novaConta(bia)).status).toBe(403);
    expect((await bia.get("/api/relatorios/mensal?de=2026-12-01&ate=2026-12-31")).status).toBe(403);
    expect((await bia.get("/api/usuarios")).status).toBe(403);
    // Grupos e suas permissões: só para quem gerencia usuários ou grupos.
    expect((await bia.get("/api/usuarios/grupos")).status).toBe(403);
    expect(
      (await bia.post("/api/usuarios/grupos").send({ nome: "X", permissoes: [] })).status,
    ).toBe(403);
    // Listas usadas pelas outras telas ficam livres para ler (só os dados dela).
    expect((await bia.get("/api/pessoas")).status).toBe(200);
  });

  it("cada tela tem a sua permissão: metas sem orçamento, usuários sem grupos", async () => {
    await maria
      .put(`/api/usuarios/grupos/${grupoFamiliaId}`)
      .send({ nome: "Família", permissoes: tudo("metas", "usuarios") })
      .expect(200);
    expect((await bia.get("/api/metas")).status).toBe(200);
    expect((await bia.get("/api/orcamentos/2026-12")).status).toBe(403);
    expect((await bia.get("/api/usuarios")).status).toBe(200);
    const grupo = await bia.post("/api/usuarios/grupos").send({ nome: "Outro", permissoes: [] });
    expect(grupo.status).toBe(403);
  });

  it("a sessão traz as permissões do grupo", async () => {
    const { body } = await bia.get("/api/auth/sessao");
    expect(body.usuario).toMatchObject({ nome: "Bia", administrador: false });
    expect([...body.usuario.permissoes].sort()).toEqual([...FAMILIA].sort());
  });

  it("mudar o grupo vale na hora", async () => {
    await maria
      .put(`/api/usuarios/grupos/${grupoFamiliaId}`)
      .send({ nome: "Família", permissoes: ["relatorios.ver"] })
      .expect(200);
    expect((await bia.get("/api/lancamentos/parcelas")).status).toBe(403);
    expect((await bia.get("/api/relatorios/mensal?de=2026-12-01&ate=2026-12-31")).status).toBe(200);
  });

  it("cada ação precisa ser liberada: cadastrar não deixa excluir, lançar não deixa pagar", async () => {
    await maria
      .put(`/api/usuarios/grupos/${grupoFamiliaId}`)
      .send({
        nome: "Família",
        permissoes: ["contas.criar", "lancamentos.criar", "categorias.ver", "relatorios.ver"],
      })
      .expect(200);
    // Marcar uma ação já libera ver a tela.
    const { body } = await bia.get("/api/auth/sessao");
    expect(body.usuario.permissoes).toEqual(
      expect.arrayContaining(["contas.ver", "lancamentos.ver"]),
    );

    const conta = await novaConta(bia);
    expect(conta.status).toBe(201);
    expect((await bia.put(`/api/contas/${conta.body.id}`).send({})).status).toBe(403);
    const excluir = await bia.delete(`/api/contas/${conta.body.id}`);
    expect(excluir.status).toBe(403);
    expect(excluir.body.mensagem).toContain("excluir contas");

    const lancamento = await enviar(bia, "/api/lancamentos", despesa(await categoriaDe(bia)));
    expect(lancamento.status).toBe(201);
    const pagar = await enviar(
      bia,
      `/api/lancamentos/parcelas/${lancamento.body.parcelas[0].id}/baixas`,
      { contaId: conta.body.id, formaPagamentoId: null, data: "2026-12-10", valor: 3000 },
    );
    expect(pagar.status).toBe(403);
    expect(pagar.body.mensagem).toContain("pagar e receber");
    expect((await bia.post(`/api/lancamentos/${lancamento.body.id}/cancelar`)).status).toBe(403);
    expect((await bia.get("/api/exportacao/parcelas.csv")).status).toBe(403);
  });
});

describe("gestão de usuários", () => {
  const dadosBia = (extra: object = {}) => ({
    nome: "Bia",
    email: "bia@exemplo.com",
    senha: null,
    grupoId: grupoFamiliaId,
    ativo: true,
    ...extra,
  });

  it("desativar derruba as sessões e impede o login", async () => {
    await maria
      .put(`/api/usuarios/${biaId}`)
      .send(dadosBia({ ativo: false }))
      .expect(200);
    expect((await bia.get("/api/auth/sessao")).status).toBe(401);
    const tentativa = await request(app)
      .post("/api/auth/login")
      .send({ email: "bia@exemplo.com", senha: SENHA_BIA });
    expect(tentativa.status).toBe(401);
  });

  it("e-mail repetido é recusado", async () => {
    const res = await maria.post("/api/usuarios").send({
      nome: "Outra",
      email: "BIA@exemplo.com",
      senha: "Outra-Palmeira-Ventania",
      grupoId: grupoFamiliaId,
      ativo: true,
    });
    expect(res.status).toBe(409);
  });

  it("o administrador não se desativa nem perde o acesso total sozinho", async () => {
    const eu = (await maria.get("/api/auth/sessao")).body.usuario;
    const grupos = (await maria.get("/api/usuarios/grupos")).body as {
      id: string;
      administrador: boolean;
    }[];
    const admin = grupos.find((g) => g.administrador)!;
    const meus = { nome: "Maria", email: eu.email, senha: null, grupoId: admin.id };
    expect((await maria.put(`/api/usuarios/${eu.id}`).send({ ...meus, ativo: false })).status).toBe(
      422,
    );
    expect(
      (
        await maria
          .put(`/api/usuarios/${eu.id}`)
          .send({ ...meus, grupoId: grupoFamiliaId, ativo: true })
      ).status,
    ).toBe(422);
  });

  it("o grupo Administrador não muda, e grupo com gente não sai", async () => {
    const grupos = (await maria.get("/api/usuarios/grupos")).body as {
      id: string;
      administrador: boolean;
      usuarios: number;
    }[];
    const admin = grupos.find((g) => g.administrador)!;
    expect(admin.usuarios).toBe(1);
    const editar = await maria
      .put(`/api/usuarios/grupos/${admin.id}`)
      .send({ nome: "Administrador", permissoes: [] });
    expect(editar.status).toBe(422);
    expect((await maria.delete(`/api/usuarios/grupos/${grupoFamiliaId}`)).status).toBe(422);
  });

  it("excluir grupo com gente leva todos para o grupo escolhido", async () => {
    const outro = await maria
      .post("/api/usuarios/grupos")
      .send({ nome: "Visitas", permissoes: ["metas.ver"] });
    const sem = await maria.delete(
      `/api/usuarios/grupos/${grupoFamiliaId}?moverPara=${grupoFamiliaId}`,
    );
    expect(sem.status).toBe(422);
    await maria
      .delete(`/api/usuarios/grupos/${grupoFamiliaId}?moverPara=${outro.body.id}`)
      .expect(204);
    const sessao = (await bia.get("/api/auth/sessao")).body.usuario;
    expect(sessao.permissoes).toEqual(["metas.ver"]);
  });

  it("exclui usuário sem movimentação; os logs dele ficam sem autor", async () => {
    await maria.delete(`/api/usuarios/${biaId}`).expect(204);
    expect((await bia.get("/api/auth/sessao")).status).toBe(401);
    const lista = (await maria.get("/api/usuarios")).body as { id: string }[];
    expect(lista.some((u) => u.id === biaId)).toBe(false);
    const logs = (await maria.get("/api/logs")).body.itens as {
      quem: { nome: string };
      acao: string;
      entidade: string;
    }[];
    expect(logs.some((l) => l.quem.nome === "Usuário excluído" && l.entidade === "sessao")).toBe(
      true,
    );
    expect(logs.some((l) => l.acao === "excluir" && l.entidade === "usuario")).toBe(true);
  });

  it("usuário com lançamentos não é excluído; ninguém exclui a si mesmo", async () => {
    await enviar(bia, "/api/lancamentos", despesa(await categoriaDe(bia))).expect(201);
    expect((await maria.delete(`/api/usuarios/${biaId}`)).status).toBe(422);
    const eu = (await maria.get("/api/auth/sessao")).body.usuario;
    expect((await maria.delete(`/api/usuarios/${eu.id}`)).status).toBe(422);
  });

  it("exclui quem tem cadastros e está numa caixinha alheia; a caixinha fica", async () => {
    await maria
      .put(`/api/usuarios/grupos/${grupoFamiliaId}`)
      .send({ nome: "Família", permissoes: [...FAMILIA, ...tudo("contas", "pessoas")] })
      .expect(200);
    await novaConta(bia).expect(201);
    await bia
      .post("/api/pessoas")
      .send({
        tipo: "fisica",
        nome: "João",
        documento: null,
        telefone: null,
        email: null,
        observacao: null,
        ativa: true,
      })
      .expect(201);
    const meta = await maria
      .post("/api/metas")
      .send({ nome: "Viagem", valorAlvo: 100000, prazo: null, ativa: true });
    await maria
      .put(`/api/metas/${meta.body.id}/participantes`)
      .send({ usuarioIds: [biaId] })
      .expect(200);

    await maria.delete(`/api/usuarios/${biaId}`).expect(204);
    const metas = (await maria.get("/api/metas")).body as { id: string; participantes: [] }[];
    expect(metas.find((m) => m.id === meta.body.id)?.participantes).toEqual([]);
  });

  it("quem já guardou em caixinha alheia não é excluído", async () => {
    const meta = await maria
      .post("/api/metas")
      .send({ nome: "Viagem", valorAlvo: 100000, prazo: null, ativa: true });
    await maria.put(`/api/metas/${meta.body.id}/participantes`).send({ usuarioIds: [biaId] });
    await enviar(bia, `/api/metas/${meta.body.id}/movimentos`, {
      tipo: "aporte",
      valor: 1000,
      data: "2026-12-05",
      observacao: null,
    }).expect(201);
    expect((await maria.delete(`/api/usuarios/${biaId}`)).status).toBe(422);
  });

  it("quem gerencia usuários sem ser administrador não dá acesso total", async () => {
    await maria
      .put(`/api/usuarios/grupos/${grupoFamiliaId}`)
      .send({ nome: "Família", permissoes: tudo("usuarios") })
      .expect(200);
    const grupos = (await bia.get("/api/usuarios/grupos")).body as {
      id: string;
      administrador: boolean;
    }[];
    const admin = grupos.find((g) => g.administrador)!;
    const res = await bia.post("/api/usuarios").send({
      nome: "Carla",
      email: "carla@exemplo.com",
      senha: "Mangue-Palmeira-Ventania",
      grupoId: admin.id,
      ativo: true,
    });
    expect(res.status).toBe(403);
  });

  it("quem gerencia usuários e grupos não sobe de poder nem entra na conta de outra pessoa", async () => {
    // Bia passa a gerenciar usuários e grupos (sem ser administradora, sem as finanças).
    const gestao = tudo("usuarios", "grupos");
    await maria
      .put(`/api/usuarios/grupos/${grupoFamiliaId}`)
      .send({ nome: "Família", permissoes: gestao })
      .expect(200);
    const comFinancas = await maria
      .post("/api/usuarios/grupos")
      .send({ nome: "Finanças", permissoes: FAMILIA });
    const carla = await maria.post("/api/usuarios").send({
      nome: "Carla",
      email: "carla@exemplo.com",
      senha: "Mangue-Palmeira-Ventania",
      grupoId: comFinancas.body.id,
      ativo: true,
    });

    // Dar a si mesma (ou a um grupo novo) permissões que não tem: recusado.
    const proprio = await bia
      .put(`/api/usuarios/grupos/${grupoFamiliaId}`)
      .send({ nome: "Família", permissoes: [...gestao, "logs.ver"] });
    expect(proprio.status).toBe(403);
    const novo = await bia.post("/api/usuarios/grupos").send({ nome: "X", permissoes: FAMILIA });
    expect(novo.status).toBe(403);
    // Nem mexer num grupo com mais poder que o dela.
    const outro = await bia
      .put(`/api/usuarios/grupos/${comFinancas.body.id}`)
      .send({ nome: "Finanças 2", permissoes: FAMILIA });
    expect(outro.status).toBe(403);

    // Trocar a senha ou o e-mail de outra pessoa (para entrar como ela): só o administrador.
    const dadosCarla = {
      nome: "Carla",
      grupoId: comFinancas.body.id,
      ativo: true,
    };
    const senha = await bia.put(`/api/usuarios/${carla.body.id}`).send({
      ...dadosCarla,
      email: "carla@exemplo.com",
      senha: "Girafa-Laranja-Trovao-88",
    });
    expect(senha.status).toBe(403);
    const email = await bia
      .put(`/api/usuarios/${carla.body.id}`)
      .send({ ...dadosCarla, email: "bia.atacante@exemplo.com", senha: null });
    expect(email.status).toBe(403);
    // A Carla continua entrando com a senha dela.
    await login("carla@exemplo.com", "Mangue-Palmeira-Ventania");

    // Editar o resto (ex.: o nome) continua possível.
    const nome = await bia
      .put(`/api/usuarios/${carla.body.id}`)
      .send({ ...dadosCarla, nome: "Carla Souza", email: "carla@exemplo.com", senha: null });
    expect(nome.status).toBe(200);
  });
});

describe("trocar a senha", () => {
  it("exige a senha atual, mantém esta sessão e derruba as outras", async () => {
    const outroAparelho = await login("bia@exemplo.com", SENHA_BIA);
    const errada = await bia
      .post("/api/auth/senha")
      .send({ atual: "errada", nova: "Rio-Doce-Lua-Cheia-77" });
    expect(errada.status).toBe(400);

    await bia
      .post("/api/auth/senha")
      .send({ atual: SENHA_BIA, nova: "Rio-Doce-Lua-Cheia-77" })
      .expect(204);
    expect((await bia.get("/api/auth/sessao")).status).toBe(200);
    expect((await outroAparelho.get("/api/auth/sessao")).status).toBe(401);
    await login("bia@exemplo.com", "Rio-Doce-Lua-Cheia-77");
  });
});

describe("histórico de um registro", () => {
  it("mostra o que foi feito no lançamento, só da própria pessoa", async () => {
    const lancamento = await enviar(maria, "/api/lancamentos", despesa(await categoriaDe(maria)));
    const caminho = `/api/historico?entidade=lancamento&entidadeId=${lancamento.body.id}`;
    const { itens } = (await maria.get(caminho)).body;
    expect(itens).toHaveLength(1);
    expect(itens[0]).toMatchObject({ acao: "criar", link: `/lancamentos/${lancamento.body.id}` });
    // O formato de moeda usa espaço não separável depois do "R$".
    expect(itens[0].resumo.replace(/\s/g, " ")).toBe("Mercado · R$ 30,00");
    expect((await bia.get(caminho)).body.itens).toEqual([]);
    expect((await maria.get("/api/historico")).status).toBe(400);
  });
});

describe("backup", () => {
  /** Baixa o backup como arquivo (o corpo vem como texto JSON). */
  const baixar = async (api: Cliente) => {
    const res = await api
      .get("/api/backup")
      .buffer(true)
      .parse((r, cb) => {
        let dados = "";
        r.on("data", (parte: Buffer) => (dados += parte.toString()));
        r.on("end", () => cb(null, dados));
      });
    expect(res.headers["content-disposition"]).toMatch(/attachment; filename="prumo-backup-/);
    return res.body as string;
  };
  const restaurar = (api: Cliente, conteudo: string) =>
    api
      .post("/api/backup/restaurar")
      .set("Content-Type", "application/octet-stream")
      .send(conteudo);

  it("baixa tudo e restaura numa conta vazia, com ids novos", async () => {
    await novaConta(maria, "Nubank");
    const categoria = await categoriaDe(maria);
    await enviar(maria, "/api/lancamentos", despesa(categoria)).expect(201);
    const meta = await maria
      .post("/api/metas")
      .send({ nome: "Viagem", valorAlvo: 100000, prazo: null, ativa: true });
    await maria
      .post(`/api/metas/${meta.body.id}/movimentos`)
      .send({ tipo: "aporte", valor: 5000, data: "2026-12-01", observacao: null })
      .expect(201);

    const arquivo = await baixar(maria);
    const restaurado = await restaurar(bia, arquivo);
    expect(restaurado.status).toBe(200);
    expect(restaurado.body).toMatchObject({ contas: 1, lancamentos: 1, parcelas: 1, metas: 1 });

    // A Bia agora tem os mesmos dados, com ids dela; os da Maria continuam lá.
    const contasBia = (await bia.get("/api/contas")).body;
    const contasMaria = (await maria.get("/api/contas")).body;
    expect(contasBia.map((c: { nome: string }) => c.nome)).toEqual(["Nubank"]);
    expect(contasBia[0].id).not.toBe(contasMaria[0].id);
    expect((await bia.get("/api/lancamentos/parcelas")).body).toHaveLength(1);
    expect((await bia.get("/api/metas")).body[0]).toMatchObject({ nome: "Viagem", guardado: 5000 });
    expect((await maria.get("/api/lancamentos/parcelas")).body).toHaveLength(1);

    // De novo, não: a conta já não está vazia.
    expect((await restaurar(bia, arquivo)).status).toBe(422);
  });

  it("recusa arquivo que não é backup ou que aponta para fora dele", async () => {
    expect((await restaurar(bia, "isto não é json")).status).toBe(422);
    const alterado = JSON.stringify({
      versao: 1,
      tabelas: { contas: [{ id: "a", nome: "X", tipo: "carteira", instituicaoId: randomUUID() }] },
    });
    const res = await restaurar(bia, alterado);
    expect(res.status).toBe(422);
    expect(res.body.mensagem).toMatch(/ligação/);
    expect((await bia.get("/api/contas")).body).toEqual([]);
  });
});

describe("aparelhos conectados", () => {
  it("lista os aparelhos e encerra outro, mas não o atual nem o de outra pessoa", async () => {
    const celular = await login("bia@exemplo.com", SENHA_BIA);
    const lista = (await bia.get("/api/auth/aparelhos")).body as { id: string; atual: boolean }[];
    expect(lista).toHaveLength(2);
    const atual = lista.find((a) => a.atual)!;
    const outro = lista.find((a) => !a.atual)!;

    expect((await bia.delete(`/api/auth/aparelhos/${atual.id}`)).status).toBe(422);
    expect((await maria.delete(`/api/auth/aparelhos/${outro.id}`)).status).toBe(404);
    expect((await bia.delete(`/api/auth/aparelhos/${outro.id}`)).status).toBe(204);
    expect((await celular.get("/api/auth/sessao")).status).toBe(401);
    expect((await bia.get("/api/auth/sessao")).status).toBe(200);
  });
});

describe("perfil", () => {
  it("muda o nome; trocar o e-mail pede a senha e não pode repetir", async () => {
    const nome = await bia
      .put("/api/auth/perfil")
      .send({ nome: "Beatriz", email: "bia@exemplo.com" });
    expect(nome.status).toBe(200);
    expect(nome.body.usuario).toMatchObject({ nome: "Beatriz", grupo: "Família" });

    const semSenha = await bia
      .put("/api/auth/perfil")
      .send({ nome: "Beatriz", email: "beatriz@exemplo.com" });
    expect(semSenha.status).toBe(400);
    const repetido = await bia
      .put("/api/auth/perfil")
      .send({ nome: "Beatriz", email: "maria@exemplo.com", senha: SENHA_BIA });
    expect(repetido.status).toBe(409);
    const certo = await bia
      .put("/api/auth/perfil")
      .send({ nome: "Beatriz", email: "beatriz@exemplo.com", senha: SENHA_BIA });
    expect(certo.status).toBe(200);
    await login("beatriz@exemplo.com", SENHA_BIA);
  });

  it("guarda apelido, telefone e nascimento; telefone sem DDD é recusado", async () => {
    const certo = await bia.put("/api/auth/perfil").send({
      nome: "Bia",
      email: "bia@exemplo.com",
      apelido: "Bibi",
      telefone: "(51) 99999-8888",
      nascimento: "1998-04-12",
      endereco: {
        cep: "90010-000",
        logradouro: "Rua da Praia",
        numero: "100",
        cidade: "Porto Alegre",
        uf: "RS",
      },
    });
    expect(certo.status).toBe(200);
    expect(certo.body.usuario.endereco).toEqual({
      cep: "90010000",
      logradouro: "Rua da Praia",
      numero: "100",
      complemento: null,
      bairro: null,
      cidade: "Porto Alegre",
      uf: "RS",
    });
    expect(certo.body.usuario.membroDesde).toEqual(expect.any(String));
    // Tudo vazio: o endereço vira null.
    const vazio = await bia.put("/api/auth/perfil").send({
      nome: "Bia",
      apelido: "Bibi",
      email: "bia@exemplo.com",
      endereco: { cep: "", logradouro: "" },
    });
    expect(vazio.body.usuario.endereco).toBeNull();
    expect(certo.body.usuario).toMatchObject({
      apelido: "Bibi",
      telefone: "51999998888",
      nascimento: "1998-04-12",
    });
    const errado = await bia
      .put("/api/auth/perfil")
      .send({ nome: "Bia", email: "bia@exemplo.com", telefone: "9999" });
    expect(errado.status).toBe(400);
    // A administradora vê o que a Bia preencheu.
    const lista = (await maria.get("/api/usuarios")).body as { id: string; apelido: string }[];
    expect(lista.find((u) => u.id === biaId)?.apelido).toBe("Bibi");
  });
});

describe("caixinha compartilhada", () => {
  const novaMeta = () =>
    maria.post("/api/metas").send({ nome: "Viagem", valorAlvo: 100000, prazo: null, ativa: true });
  const guardar = (api: Cliente, id: string, valor: number) =>
    api
      .post(`/api/metas/${id}/movimentos`)
      .send({ tipo: "aporte", valor, data: "2026-12-05", observacao: null });

  it("sem compartilhar, a outra pessoa não vê", async () => {
    const meta = await novaMeta();
    expect((await bia.get("/api/metas")).body).toEqual([]);
    expect((await guardar(bia, meta.body.id, 100)).status).toBe(404);
  });

  it("quem participa vê e guarda, mas não edita; cada um aparece como autor", async () => {
    const meta = await novaMeta();
    const pessoas = (await maria.get("/api/metas/usuarios")).body;
    expect(pessoas).toEqual([{ id: biaId, nome: "Bia" }]);
    await maria
      .put(`/api/metas/${meta.body.id}/participantes`)
      .send({ usuarioIds: [biaId] })
      .expect(200);

    await guardar(maria, meta.body.id, 3000).expect(201);
    const guardou = await guardar(bia, meta.body.id, 2000);
    expect(guardou.status).toBe(201);
    expect(guardou.body).toMatchObject({ guardado: 5000, souDono: false, dono: { nome: "maria" } });
    expect(
      guardou.body.movimentos.map((m: { autor: { nome: string } }) => m.autor.nome).sort(),
    ).toEqual(["Bia", "maria"]);

    const editar = await bia
      .put(`/api/metas/${meta.body.id}`)
      .send({ nome: "Minha", valorAlvo: 1, prazo: null, ativa: true });
    expect(editar.status).toBe(403);
    expect((await bia.delete(`/api/metas/${meta.body.id}`)).status).toBe(403);

    // Ela desfaz o que guardou, mas não o que a Maria guardou.
    const daMaria = guardou.body.movimentos.find(
      (m: { autor: { id: string } }) => m.autor.id !== biaId,
    );
    expect((await bia.delete(`/api/metas/movimentos/${daMaria.id}`)).status).toBe(403);

    // Parar de compartilhar tira o acesso.
    await maria
      .put(`/api/metas/${meta.body.id}/participantes`)
      .send({ usuarioIds: [] })
      .expect(200);
    expect((await bia.get("/api/metas")).body).toEqual([]);
  });

  it("cada um pode ter a sua meta; o alvo da caixinha vira a soma", async () => {
    const meta = await novaMeta();
    const id = meta.body.id;
    await maria
      .put(`/api/metas/${id}/participantes`)
      .send({ usuarioIds: [biaId] })
      .expect(200);

    await maria.put(`/api/metas/${id}/minha-parte`).send({ valorAlvo: 300000 }).expect(200);
    const comBia = await bia.put(`/api/metas/${id}/minha-parte`).send({ valorAlvo: 200000 });
    expect(comBia.status).toBe(200);
    expect(comBia.body.valorAlvo).toBe(500000);
    expect(comBia.body.partes.map((p: { valorAlvo: number }) => p.valorAlvo)).toEqual([
      300000, 200000,
    ]);

    // Com partes, editar a meta não muda o alvo à mão.
    const editada = await maria
      .put(`/api/metas/${id}`)
      .send({ nome: "Viagem juntas", valorAlvo: 1, prazo: null, ativa: true });
    expect(editada.body).toMatchObject({ nome: "Viagem juntas", valorAlvo: 500000 });

    // Quem sai da caixinha leva a parte junto.
    const semBia = await maria.put(`/api/metas/${id}/participantes`).send({ usuarioIds: [] });
    expect(semBia.body.valorAlvo).toBe(300000);
    expect(semBia.body.partes).toHaveLength(1);
  });

  it("quem não está na caixinha não define parte", async () => {
    const meta = await novaMeta();
    const res = await bia.put(`/api/metas/${meta.body.id}/minha-parte`).send({ valorAlvo: 1000 });
    expect(res.status).toBe(404);
  });

  it("só compartilha com usuários ativos de verdade", async () => {
    const meta = await novaMeta();
    const res = await maria
      .put(`/api/metas/${meta.body.id}/participantes`)
      .send({ usuarioIds: [randomUUID()] });
    expect(res.status).toBe(422);
  });
});
