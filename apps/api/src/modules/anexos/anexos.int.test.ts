import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../../app.ts";
import { usarBancoDeTeste } from "../../test/banco.ts";
import { entrar } from "../../test/sessao.ts";

usarBancoDeTeste();

let api: Awaited<ReturnType<typeof entrar>>;
let lancamentoId: string;

const PDF = Buffer.from("%PDF-1.4\n%teste\n");
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

beforeEach(async () => {
  api = await entrar(criarApp());
  const categoriaId = (
    await api.post("/api/categorias").send({
      nome: "Mercado",
      tipo: "despesa",
      paiId: null,
      icone: "outros",
      cor: "azul",
      ativa: true,
    })
  ).body.id;
  lancamentoId = (
    await api
      .post("/api/lancamentos")
      .set("Idempotency-Key", randomUUID())
      .send({
        natureza: "despesa",
        descricao: "Mercado",
        data: "2026-12-05",
        categoriaId,
        pessoaId: null,
        classificacao: "variavel",
        observacao: null,
        parcelas: [{ vencimento: "2026-12-05", valor: 1000 }],
        pagamento: null,
      })
  ).body.id;
});

const enviar = (dados: Buffer, nome: string, tipo = "application/octet-stream") =>
  api
    .post(`/api/lancamentos/${lancamentoId}/anexos`)
    .set("Content-Type", tipo)
    .set("X-Nome-Arquivo", encodeURIComponent(nome))
    .send(dados);

describe("anexos", () => {
  it("guarda PDF e foto, lista, abre e exclui", async () => {
    const pdf = await enviar(PDF, "boleto dezembro.pdf", "application/pdf");
    expect(pdf.status).toBe(201);
    expect(pdf.body).toMatchObject({
      nome: "boleto dezembro.pdf",
      mime: "application/pdf",
      tamanho: PDF.length,
    });
    // O tipo vem do conteúdo, mesmo se o navegador disser outra coisa.
    expect((await enviar(PNG, "recibo.jpg", "image/jpeg")).body.mime).toBe("image/png");

    expect((await api.get(`/api/lancamentos/${lancamentoId}/anexos`)).body).toHaveLength(2);
    const aberto = await api.get(`/api/anexos/${pdf.body.id}`).buffer(true);
    expect(aberto.headers["content-type"]).toContain("application/pdf");
    expect(Buffer.from(aberto.body).equals(PDF)).toBe(true);

    expect((await api.delete(`/api/anexos/${pdf.body.id}`)).status).toBe(204);
    expect((await api.get(`/api/anexos/${pdf.body.id}`)).status).toBe(404);
  });

  it("recusa o que não é foto nem PDF, e nome com caminho não vira pasta", async () => {
    const html = await enviar(
      Buffer.from("<script>alert(1)</script>"),
      "pagina.pdf",
      "application/pdf",
    );
    expect(html.status).toBe(422);
    const caminho = await enviar(PDF, "../../etc/passwd.pdf");
    expect(caminho.body.nome).toBe("....etcpasswd.pdf");
  });

  it("nome mal codificado no cabeçalho não derruba o envio", async () => {
    const res = await api
      .post(`/api/lancamentos/${lancamentoId}/anexos`)
      .set("Content-Type", "application/pdf")
      .set("X-Nome-Arquivo", "%E0%A4%A")
      .send(PDF);
    expect(res.status).toBe(201);
    expect(res.body.nome).toBe("anexo");
  });

  it("lançamento inexistente dá 404", async () => {
    const res = await api
      .post(`/api/lancamentos/${randomUUID()}/anexos`)
      .set("Content-Type", "application/pdf")
      .send(PDF);
    expect(res.status).toBe(404);
  });
});
