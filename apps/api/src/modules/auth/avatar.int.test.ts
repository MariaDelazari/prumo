import type { Express } from "express";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";

usarBancoDeTeste();

let app: Express;
let api: Awaited<ReturnType<typeof entrar>>;

beforeEach(async () => {
  app = criarApp();
  api = await entrar(app);
});

/** Começo de um PNG de verdade (a assinatura é o que conta). */
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64, 1),
]);

const enviarFoto = (dados: Buffer) =>
  api.put("/api/auth/foto").set("Content-Type", "application/octet-stream").send(dados);

describe("foto e avatar do perfil", () => {
  it("guarda a foto, mostra pelo endereço próprio e troca por um ícone", async () => {
    const res = await enviarFoto(PNG);
    expect(res.status).toBe(200);
    expect(res.body.usuario.avatar).toEqual({ tipo: "foto", versao: expect.any(Number) });

    const foto = await api.get(`/api/auth/fotos/${res.body.usuario.id}`);
    expect(foto.status).toBe(200);
    expect(foto.headers["content-type"]).toBe("image/png");
    expect(Buffer.from(foto.body).equals(PNG)).toBe(true);

    const icone = await api
      .put("/api/auth/avatar")
      .send({ tipo: "icone", icone: "gato", cor: "violeta" });
    expect(icone.body.usuario.avatar).toEqual({ tipo: "icone", icone: "gato", cor: "violeta" });
    // Trocar para ícone apaga a foto.
    expect((await api.get(`/api/auth/fotos/${res.body.usuario.id}`)).status).toBe(404);
    expect((await api.get("/api/auth/sessao")).body.usuario.avatar.icone).toBe("gato");
  });

  it("recusa o que não é foto, foto grande demais e ícone inventado", async () => {
    expect((await enviarFoto(Buffer.from("%PDF-1.7 qualquer coisa"))).status).toBe(422);
    expect((await enviarFoto(Buffer.from("texto"))).status).toBe(422);
    const grande = Buffer.concat([PNG, Buffer.alloc(400 * 1024)]);
    expect((await enviarFoto(grande)).status).toBe(413);
    const res = await api.put("/api/auth/avatar").send({ tipo: "icone", icone: "x", cor: "azul" });
    expect(res.status).toBe(400);
  });
});

describe("capa do perfil", () => {
  const enviarCapa = (dados: Buffer) =>
    api.put("/api/auth/capa/imagem").set("Content-Type", "application/octet-stream").send(dados);

  it("guarda a imagem, mostra pelo endereço próprio e troca por um fundo pronto", async () => {
    const res = await enviarCapa(PNG);
    expect(res.status).toBe(200);
    expect(res.body.usuario.capa).toEqual({ tipo: "imagem", versao: expect.any(Number) });
    const id = res.body.usuario.id as string;
    const imagem = await api.get(`/api/auth/capas/${id}`);
    expect(imagem.headers["content-type"]).toBe("image/png");

    const fundo = await api.put("/api/auth/capa").send({ tipo: "fundo", fundo: "oceano" });
    expect(fundo.body.usuario.capa).toEqual({ tipo: "fundo", fundo: "oceano" });
    expect((await api.get(`/api/auth/capas/${id}`)).status).toBe(404);
  });

  it("recusa o que não é imagem, imagem grande demais e fundo inventado", async () => {
    expect((await enviarCapa(Buffer.from("texto"))).status).toBe(422);
    expect((await enviarCapa(Buffer.concat([PNG, Buffer.alloc(1024 * 1024)]))).status).toBe(413);
    expect((await api.put("/api/auth/capa").send({ tipo: "fundo", fundo: "neon" })).status).toBe(
      400,
    );
  });
});
