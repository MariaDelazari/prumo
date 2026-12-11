import type { Express } from "express";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { dataSource } from "../../database/data-source.ts";
import { caixaDeTeste } from "../../shared/email.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { criarUsuario } from "./auth.service.ts";
import { Usuario } from "./usuario.entity.ts";

usarBancoDeTeste();

const EMAIL = "maria@exemplo.com";
const SENHA = "Girassol-Azul-Montanha";
const NOVA = "Castanha-Verde-Rio";

let app: Express;

beforeEach(async () => {
  app = criarApp();
  caixaDeTeste.length = 0;
  await criarUsuario(EMAIL, SENHA);
});

const pedir = (email = EMAIL) => request(app).post("/api/auth/esqueci-senha").send({ email });
const recuperar = (token: string, senha = NOVA) =>
  request(app).post("/api/auth/recuperar-senha").send({ token, senha });
const entrar = (senha: string) =>
  request(app).post("/api/auth/login").send({ email: EMAIL, senha });
const tokenDoEmail = () => caixaDeTeste.at(-1)!.texto.match(/#([\w-]+)/)![1]!;

describe("recuperação de senha", () => {
  it("manda o link, troca a senha, derruba as sessões e o link não vale de novo", async () => {
    const sessao = (await entrar(SENHA)).headers["set-cookie"] as unknown as string[];
    expect((await pedir()).status).toBe(204);
    expect(caixaDeTeste).toHaveLength(1);
    expect(caixaDeTeste[0]!.para).toBe(EMAIL);
    const token = tokenDoEmail();

    expect((await recuperar(token)).status).toBe(204);
    expect((await entrar(SENHA)).status).toBe(401);
    expect((await entrar(NOVA)).status).toBe(200);
    const antiga = sessao[0]!.split(";")[0]!;
    expect((await request(app).get("/api/auth/sessao").set("Cookie", antiga)).status).toBe(401);

    expect((await recuperar(token, "Outra-Senha-Forte-9")).status).toBe(400);
  });

  it("e-mail que não existe: mesma resposta, nenhum e-mail", async () => {
    expect((await pedir("ninguem@exemplo.com")).status).toBe(204);
    expect(caixaDeTeste).toHaveLength(0);
  });

  it("não manda dois e-mails seguidos", async () => {
    await pedir();
    await pedir();
    expect(caixaDeTeste).toHaveLength(1);
  });

  it("link vencido ou senha fraca não trocam a senha", async () => {
    await pedir();
    const token = tokenDoEmail();
    expect((await recuperar(token, "123")).status).toBe(400);

    await dataSource
      .getRepository(Usuario)
      .update({ email: EMAIL }, { recuperacaoExpiraEm: new Date(Date.now() - 1000) });
    expect((await recuperar(token)).status).toBe(400);
    expect((await entrar(SENHA)).status).toBe(200);
  });
});
