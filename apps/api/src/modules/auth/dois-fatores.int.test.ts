import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";
import { codigoDoPasso, deBase32, passoAtual } from "./totp.ts";

usarBancoDeTeste();

const EMAIL = "maria@exemplo.com";
const SENHA = "Girassol-Azul-Montanha";
let app: ReturnType<typeof criarApp>;
let api: Awaited<ReturnType<typeof entrar>>;

beforeEach(async () => {
  app = criarApp();
  api = await entrar(app);
});

/** Liga o 2FA e devolve o segredo e os códigos de recuperação. */
async function ligar() {
  const { body: inicio } = await api.post("/api/auth/2fa/iniciar");
  const segredo = deBase32(inicio.chave);
  const ativado = await api
    .post("/api/auth/2fa/ativar")
    .send({ codigo: codigoDoPasso(segredo, passoAtual()) });
  expect(ativado.status).toBe(200);
  return { segredo, codigos: ativado.body.codigosRecuperacao as string[] };
}

const login = (dados: object) =>
  request(app)
    .post("/api/auth/login")
    .set("Origin", "http://localhost:5173")
    .send({ email: EMAIL, senha: SENHA, ...dados });

describe("2FA", () => {
  it("ativa com o código do app e o login passa a pedir o código", async () => {
    const { body: inicio } = await api.post("/api/auth/2fa/iniciar");
    expect(inicio.endereco).toMatch(/^otpauth:\/\/totp\/Prumo%3A/);
    expect((await api.post("/api/auth/2fa/ativar").send({ codigo: "000000" })).status).toBe(422);

    const { segredo, codigos } = await ligar();
    expect(codigos).toHaveLength(8);
    expect((await api.get("/api/auth/2fa")).body).toEqual({ ativo: true, codigosRestantes: 8 });

    const semCodigo = await login({});
    expect(semCodigo.body).toEqual({ precisaCodigo: true });
    expect(semCodigo.headers["set-cookie"]).toBeUndefined();

    // O código da ativação já foi usado; vale o do próximo passo.
    const codigo = codigoDoPasso(segredo, passoAtual() + 1);
    expect((await login({ codigo })).body.usuario).toMatchObject({ email: EMAIL });
    expect((await login({ codigo })).status).toBe(401);
  });

  it("código de recuperação vale uma vez só", async () => {
    const { codigos } = await ligar();
    const codigo = (codigos[0] as string).toLowerCase().replace("-", " ");
    expect((await login({ codigo })).status).toBe(200);
    expect((await login({ codigo })).status).toBe(401);
    expect((await api.get("/api/auth/2fa")).body.codigosRestantes).toBe(7);
  });

  it("desativar pede senha e código", async () => {
    const { codigos } = await ligar();
    const errado = await api
      .post("/api/auth/2fa/desativar")
      .send({ senha: "outra-senha-qualquer", codigo: codigos[0] });
    expect(errado.status).toBe(422);
    const certo = await api
      .post("/api/auth/2fa/desativar")
      .send({ senha: SENHA, codigo: codigos[1] });
    expect(certo.status).toBe(204);
    expect((await login({})).body.usuario).toMatchObject({ email: EMAIL });
  });
});
