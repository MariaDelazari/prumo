import { TODAS_AS_PERMISSOES } from "@prumo/shared";
import type { Express } from "express";
import request, { type Response } from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { dataSource } from "../../database/data-source.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { criarUsuario, redefinirSenha } from "./auth.service.ts";
import { Sessao } from "./sessao.entity.ts";
import { Usuario } from "./usuario.entity.ts";

usarBancoDeTeste();

const EMAIL = "maria@exemplo.com";
const SENHA = "Girassol-Azul-Montanha";
const DIA = 24 * 60 * 60 * 1000;

let app: Express;

beforeEach(async () => {
  app = criarApp();
  await criarUsuario(EMAIL, SENHA);
});

function entrar(dados: object = { email: EMAIL, senha: SENHA }) {
  return request(app).post("/api/auth/login").send(dados);
}

function cookieDe(res: Response): string {
  const cookies = res.headers["set-cookie"] as unknown as string[];
  return cookies[0]!.split(";")[0]!;
}

/** Simula a passagem do tempo alterando as datas das sessões do usuário. */
async function atualizarSessoes(dados: Partial<Pick<Sessao, "ultimoUsoEm" | "expiraEm">>) {
  const usuario = await dataSource.getRepository(Usuario).findOneByOrFail({ email: EMAIL });
  await dataSource.getRepository(Sessao).update({ usuarioId: usuario.id }, dados);
}

function consultarSessao(cookie?: string) {
  const req = request(app).get("/api/auth/sessao");
  return cookie ? req.set("Cookie", cookie) : req;
}

describe("login", () => {
  it("cria a sessão em um cookie HttpOnly e SameSite=Strict", async () => {
    const res = await entrar();

    expect(res.status).toBe(200);
    expect(res.body.usuario).toMatchObject({ id: expect.any(String), email: EMAIL, nome: "maria" });
    // O primeiro usuário é o administrador: tem todas as áreas.
    expect(res.body.usuario).toMatchObject({ administrador: true });
    expect(res.body.usuario.permissoes).toEqual(TODAS_AS_PERMISSOES);
    const cookie = (res.headers["set-cookie"] as unknown as string[])[0];
    expect(cookie).toMatch(/^prumo_sessao=/);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Strict");
    expect(cookie).toContain("Path=/");
  });

  it("aceita o e-mail com maiúsculas e espaços", async () => {
    expect((await entrar({ email: "  MARIA@exemplo.com ", senha: SENHA })).status).toBe(200);
  });

  it("responde igual para senha errada e para e-mail inexistente", async () => {
    const senhaErrada = await entrar({ email: EMAIL, senha: "senha-errada-qualquer" });
    const emailInexistente = await entrar({ email: "outra@exemplo.com", senha: SENHA });

    expect(senhaErrada.status).toBe(401);
    expect(emailInexistente.status).toBe(401);
    expect(senhaErrada.body.mensagem).toBe("E-mail ou senha inválidos.");
    expect(emailInexistente.body.mensagem).toBe(senhaErrada.body.mensagem);
    expect(senhaErrada.headers["set-cookie"]).toBeUndefined();
  });

  it("recusa usuário inativo com a mesma mensagem de credenciais inválidas", async () => {
    await dataSource.getRepository(Usuario).update({ email: EMAIL }, { ativo: false });
    const res = await entrar();
    expect(res.status).toBe(401);
    expect(res.body.mensagem).toBe("E-mail ou senha inválidos.");
  });

  it("valida o corpo da requisição e recusa campos desconhecidos", async () => {
    const invalido = await entrar({ email: "nao-e-email", senha: "" });
    expect(invalido.status).toBe(400);
    expect(invalido.body.erros.map((erro: { campo: string }) => erro.campo)).toEqual([
      "email",
      "senha",
    ]);

    expect((await entrar({ email: EMAIL, senha: SENHA, admin: true })).status).toBe(400);
  });

  it("recusa JSON malformado com mensagem clara", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send("{ email: ");
    expect(res.status).toBe(400);
    expect(res.body.mensagem).toBe("O corpo da requisição não é um JSON válido.");
  });
});

describe("bloqueio por tentativas", () => {
  it("bloqueia a conta após 5 falhas, mesmo com a senha certa depois", async () => {
    for (let i = 0; i < 5; i++) await entrar({ email: EMAIL, senha: "senha-errada-qualquer" });

    const res = await entrar();
    expect(res.status).toBe(429);
  });

  it("libera a conta quando o bloqueio expira e zera as falhas no login", async () => {
    for (let i = 0; i < 5; i++) await entrar({ email: EMAIL, senha: "senha-errada-qualquer" });
    const usuarios = dataSource.getRepository(Usuario);
    await usuarios.update({ email: EMAIL }, { bloqueadoAte: new Date(Date.now() - 1000) });

    // App novo: o limite por e-mail (15 min, na memória) não esconde o desbloqueio da conta.
    app = criarApp();
    expect((await entrar()).status).toBe(200);
    expect(await usuarios.findOneByOrFail({ email: EMAIL })).toMatchObject({
      tentativasFalhas: 0,
      bloqueadoAte: null,
    });
  });

  it("limita tentativas por IP, mesmo variando o e-mail", async () => {
    for (let i = 0; i < 10; i++) {
      expect((await entrar({ email: `x${i}@exemplo.com`, senha: SENHA })).status).toBe(401);
    }
    expect((await entrar({ email: "x10@exemplo.com", senha: SENHA })).status).toBe(429);
  });

  it("e-mail cadastrado e inventado respondem igual: o bloqueio não denuncia quem existe", async () => {
    const respostas = async (email: string) => {
      app = criarApp();
      const lista: string[] = [];
      for (let i = 0; i < 6; i++) {
        const res = await entrar({ email, senha: "senha-errada-qualquer" });
        lista.push(`${res.status} ${res.body.mensagem}`);
      }
      return lista;
    };
    const cadastrado = await respostas(EMAIL);
    expect(cadastrado.at(-1)).toMatch(/^429/);
    expect(await respostas("ninguem@exemplo.com")).toEqual(cadastrado);
  });
});

describe("sessão", () => {
  it("exige sessão nas rotas protegidas", async () => {
    expect((await consultarSessao()).status).toBe(401);
    expect((await consultarSessao("prumo_sessao=token-inventado")).status).toBe(401);
  });

  it("identifica o usuário pela sessão", async () => {
    const res = await consultarSessao(cookieDe(await entrar()));
    expect(res.status).toBe(200);
    expect(res.body.usuario.email).toBe(EMAIL);
  });

  it("guarda apenas o hash do token no banco", async () => {
    const token = cookieDe(await entrar()).split("=")[1]!;
    const sessao = await dataSource.getRepository(Sessao).findOneByOrFail({});
    expect(sessao.tokenHash).toHaveLength(64);
    expect(sessao.tokenHash).not.toContain(token);
  });

  it("expira após 7 dias sem uso", async () => {
    const cookie = cookieDe(await entrar());
    await atualizarSessoes({ ultimoUsoEm: new Date(Date.now() - 7 * DIA - 1000) });

    expect((await consultarSessao(cookie)).status).toBe(401);
    expect(await dataSource.getRepository(Sessao).count()).toBe(0);
  });

  it("expira no limite absoluto, mesmo com uso recente", async () => {
    const cookie = cookieDe(await entrar());
    await atualizarSessoes({ expiraEm: new Date(Date.now() - 1000) });

    expect((await consultarSessao(cookie)).status).toBe(401);
  });
});

describe("logout", () => {
  it("encerra a sessão atual", async () => {
    const cookie = cookieDe(await entrar());

    const res = await request(app).post("/api/auth/logout").set("Cookie", cookie);
    expect(res.status).toBe(204);
    expect((await consultarSessao(cookie)).status).toBe(401);
  });

  it("encerra todas as sessões do usuário", async () => {
    const notebook = cookieDe(await entrar());
    const celular = cookieDe(await entrar());

    await request(app).post("/api/auth/logout-todos").set("Cookie", notebook).expect(204);
    expect((await consultarSessao(celular)).status).toBe(401);
  });

  it("redefinir a senha encerra as sessões e só a nova senha funciona", async () => {
    const cookie = cookieDe(await entrar());
    await redefinirSenha(EMAIL, "Outra-Frase-Bem-Longa");

    expect((await consultarSessao(cookie)).status).toBe(401);
    expect((await entrar()).status).toBe(401);
    expect((await entrar({ email: EMAIL, senha: "Outra-Frase-Bem-Longa" })).status).toBe(200);
  });
});

describe("usuário único", () => {
  it("não permite criar um segundo usuário", async () => {
    await expect(criarUsuario("outra@exemplo.com", "Girassol-Verde-Cerrado")).rejects.toMatchObject(
      {
        status: 409,
      },
    );
  });
});

describe("proteções HTTP", () => {
  it("recusa requisições que alteram dados vindas de outro site", async () => {
    const outraOrigem = await entrar().set("Origin", "https://site-malicioso.com");
    const crossSite = await request(app)
      .post("/api/auth/login")
      .set("Sec-Fetch-Site", "cross-site")
      .send({ email: EMAIL, senha: SENHA });

    expect(outraOrigem.status).toBe(403);
    expect(crossSite.status).toBe(403);
  });

  it("aceita requisições da origem do próprio Prumo", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("Origin", "http://localhost:5173")
      .set("Sec-Fetch-Site", "same-origin")
      .send({ email: EMAIL, senha: SENHA });
    expect(res.status).toBe(200);
  });

  it("envia headers de segurança e proíbe cache", async () => {
    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.headers["content-security-policy"]).toContain("default-src 'none'");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  it("responde 404 em JSON para rota inexistente de usuário autenticado", async () => {
    const res = await request(app)
      .get("/api/nao-existe")
      .set("Cookie", cookieDe(await entrar()));
    expect(res.status).toBe(404);
    expect(res.body.mensagem).toBe("Recurso não encontrado.");
  });
});
