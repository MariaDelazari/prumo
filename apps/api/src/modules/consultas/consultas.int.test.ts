import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { criarApp } from "../../app.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";

usarBancoDeTeste();

let api: Awaited<ReturnType<typeof entrar>>;
beforeEach(async () => {
  api = await entrar(criarApp());
});
afterEach(() => {
  vi.restoreAllMocks();
});

/** Os serviços externos são simulados: o teste não depende da internet. */
const responder = (corpo: unknown, status = 200) =>
  vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(new Response(JSON.stringify(corpo), { status }));

describe("busca de CEP", () => {
  it("preenche rua, bairro, cidade e estado", async () => {
    const espia = responder({
      cep: "90010-000",
      logradouro: "Rua Siqueira Campos",
      bairro: "Centro Histórico",
      localidade: "Porto Alegre",
      uf: "RS",
    });
    const res = await api.get("/api/consultas/cep/90010-000");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      cep: "90010000",
      logradouro: "Rua Siqueira Campos",
      bairro: "Centro Histórico",
      cidade: "Porto Alegre",
      uf: "RS",
    });
    expect(String(espia.mock.calls[0]?.[0])).toBe("https://viacep.com.br/ws/90010000/json/");
  });

  it("CEP que não existe, CEP mal digitado e serviço fora do ar", async () => {
    responder({ erro: "true" });
    expect((await api.get("/api/consultas/cep/99999999")).status).toBe(404);
    expect((await api.get("/api/consultas/cep/123")).status).toBe(400);
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("sem rede"));
    const fora = await api.get("/api/consultas/cep/90010000");
    expect(fora.status).toBe(503);
    expect(fora.body.mensagem).toMatch(/preencha à mão/);
  });

  it("resposta que não é JSON (página de erro do serviço) vira fora do ar", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("<html>manutenção</html>", { status: 200 }),
    );
    const res = await api.get("/api/consultas/cep/90010000");
    expect(res.status).toBe(503);
    expect(res.body.mensagem).toMatch(/preencha à mão/);
  });
});

describe("busca de CNPJ (Minha Receita)", () => {
  it("traz razão social, situação, contato e endereço", async () => {
    responder({
      razao_social: "PADARIA BOM PAO LTDA",
      nome_fantasia: "BOM PAO",
      descricao_situacao_cadastral: "ATIVA",
      ddd_telefone_1: "5133334444",
      email: "Contato@BomPao.com.br",
      cep: "90010000",
      descricao_tipo_de_logradouro: "RUA",
      logradouro: "DA PRAIA",
      numero: "100",
      complemento: "",
      bairro: "CENTRO",
      municipio: "PORTO ALEGRE",
      uf: "RS",
    });
    const res = await api.get("/api/consultas/cnpj/11222333000181");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      cnpj: "11222333000181",
      razaoSocial: "PADARIA BOM PAO LTDA",
      nomeFantasia: "BOM PAO",
      situacao: "ATIVA",
      telefone: "5133334444",
      email: "contato@bompao.com.br",
      endereco: {
        cep: "90010000",
        logradouro: "RUA DA PRAIA",
        numero: "100",
        complemento: null,
        bairro: "CENTRO",
        cidade: "PORTO ALEGRE",
        uf: "RS",
      },
    });
  });

  it("CNPJ não encontrado e sem sessão", async () => {
    responder({ message: "não encontrado" }, 404);
    expect((await api.get("/api/consultas/cnpj/11222333000181")).status).toBe(404);
    const anonimo = await (
      await import("supertest")
    )
      .default(criarApp())
      .get("/api/consultas/cep/90010000");
    expect(anonimo.status).toBe(401);
  });
});
