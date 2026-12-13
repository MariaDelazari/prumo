import type { ResultadoImportacao, TransacaoExtrato } from "@prumo/shared";
import { useQueryClient } from "@tanstack/react-query";
import { App, Button, Select, Table, Upload } from "antd";
import { ArrowLeft, FileUp, Wand2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { formatarData, formatarReais } from "../../lib/formatos.ts";
import { api, ApiError } from "../../lib/http.ts";
import { useCategorias } from "../categorias/api.ts";
import { SeletorConta } from "../contas/SeletorConta.tsx";
import { BotaoIcone } from "../../components/TabelaCadastro.tsx";
import { RegrasImportacao } from "./regras.tsx";
import estilos from "./ImportarExtratoPage.module.css";

type Acao = "criar" | "vincular" | "baixar" | "ignorar";
interface Escolha {
  acao: Acao;
  categoriaId?: string;
}

async function lerExtrato(contaId: string, arquivo: File): Promise<TransacaoExtrato[]> {
  const resposta = await fetch(`/api/importacao/ofx?contaId=${contaId}`, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: arquivo,
  }).catch(() => {
    throw new ApiError(0, "Sem conexão com o servidor. Verifique sua internet.");
  });
  const dados = (await resposta.json().catch(() => null)) as unknown;
  if (!resposta.ok) {
    const erro = dados as { mensagem?: string } | null;
    throw new ApiError(resposta.status, erro?.mensagem ?? "Não foi possível ler o extrato.");
  }
  return dados as TransacaoExtrato[];
}

/** Sugestão do sistema vira a escolha inicial; sem sugestão, criar um lançamento. */
const escolhaInicial = (t: TransacaoExtrato): Escolha => ({
  acao: t.jaImportada ? "ignorar" : (t.sugestao?.tipo ?? "criar"),
  // Uma regra pode já ter escolhido a categoria.
  categoriaId: t.categoriaSugerida ?? undefined,
});

export function ImportarExtratoPage() {
  const [contaId, setContaId] = useState<string>();
  const [transacoes, setTransacoes] = useState<TransacaoExtrato[] | null>(null);
  const [escolhas, setEscolhas] = useState<Record<string, Escolha>>({});
  const [lendo, setLendo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [chave, setChave] = useState(() => crypto.randomUUID());
  // Arquivo lido por último: ao criar uma regra, o extrato é lido de novo para ela valer.
  const [ultimoArquivo, setUltimoArquivo] = useState<File | null>(null);
  const [pedidoRegra, setPedidoRegra] = useState<{ texto: string; categoriaId?: string } | null>(
    null,
  );
  const { data: categorias } = useCategorias();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const opcoesCategoria = (saida: boolean) =>
    categorias
      ?.filter((c) => c.ativa && c.tipo === (saida ? "despesa" : "receita"))
      .map((c) => {
        const mae = c.paiId && categorias.find((m) => m.id === c.paiId);
        return { value: c.id, label: mae ? `${mae.nome} › ${c.nome}` : c.nome };
      })
      .sort((a, b) => a.label.localeCompare(b.label));

  async function ler(arquivo: File) {
    if (!contaId) {
      message.warning("Escolha a conta do extrato antes.");
      return;
    }
    setLendo(true);
    try {
      const lidas = await lerExtrato(contaId, arquivo);
      setUltimoArquivo(arquivo);
      setTransacoes(lidas);
      // O que já foi escolhido à mão continua; o resto segue as sugestões (e as regras).
      setEscolhas((antes) =>
        Object.fromEntries(
          lidas.map((t) => {
            const nova = escolhaInicial(t);
            const anterior = antes[t.idExterno];
            return [
              t.idExterno,
              anterior
                ? { ...anterior, categoriaId: anterior.categoriaId ?? nova.categoriaId }
                : nova,
            ];
          }),
        ),
      );
      setChave(crypto.randomUUID());
    } catch (erro) {
      message.error((erro as Error).message);
    } finally {
      setLendo(false);
    }
  }

  async function confirmar() {
    if (!contaId || !transacoes) return;
    const itens = transacoes
      .filter((t) => !t.jaImportada)
      .map((t) => {
        const escolha = escolhas[t.idExterno] ?? escolhaInicial(t);
        return {
          idExterno: t.idExterno,
          data: t.data,
          valor: t.valor,
          descricao: t.descricao,
          acao: escolha.acao,
          categoriaId: escolha.acao === "criar" ? (escolha.categoriaId ?? null) : null,
          movimentacaoId: t.sugestao?.tipo === "vincular" ? t.sugestao.movimentacaoId : null,
          parcelaId: t.sugestao?.tipo === "baixar" ? t.sugestao.parcelaId : null,
        };
      });
    if (!itens.length) {
      message.info("Tudo deste extrato já foi importado.");
      return;
    }
    setSalvando(true);
    try {
      const r = await api<ResultadoImportacao>("/importacao/confirmar", {
        method: "POST",
        corpo: { contaId, itens },
        chave,
      });
      await Promise.all(
        ["lancamentos", "contas", "faturas"].map((k) =>
          queryClient.invalidateQueries({ queryKey: [k] }),
        ),
      );
      message.success(
        `Importado: ${r.criados} criados, ${r.baixados} pagos, ${r.vinculados} ligados, ${r.ignorados} ignorados.`,
      );
      navigate("/lancamentos");
    } catch (erro) {
      message.error((erro as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
      <Link to="/lancamentos" className={estilos.voltar}>
        <ArrowLeft aria-hidden /> Lançamentos
      </Link>
      <CabecalhoPagina
        icone={<FileUp />}
        titulo="Importar extrato"
        descricao="Envie o arquivo OFX que o banco exporta. Você confere tudo antes de gravar."
      />

      <section className={estilos.cartao}>
        <div className={estilos.passo}>
          <div className={estilos.conta}>
            <span>Conta do extrato</span>
            <SeletorConta aria-label="Conta do extrato" value={contaId} onChange={setContaId} />
          </div>
          <Upload
            accept=".ofx,.OFX"
            showUploadList={false}
            beforeUpload={(arquivo) => {
              void ler(arquivo);
              return false;
            }}
          >
            <Button
              icon={<FileUp className={estilos.icone} aria-hidden />}
              loading={lendo}
              disabled={!contaId}
            >
              Escolher arquivo OFX
            </Button>
          </Upload>
        </div>

        <RegrasImportacao
          pedido={pedidoRegra}
          aoMudar={() => {
            if (ultimoArquivo) void ler(ultimoArquivo);
          }}
        />

        {transacoes && (
          <>
            <Table<TransacaoExtrato>
              rowKey="idExterno"
              size="middle"
              pagination={false}
              scroll={{ x: "max-content" }}
              dataSource={transacoes}
              rowClassName={(t) => (t.jaImportada ? (estilos.importada ?? "") : "")}
              columns={[
                { title: "Data", key: "data", render: (_, t) => formatarData(t.data) },
                { title: "Descrição", key: "descricao", render: (_, t) => t.descricao },
                {
                  title: "Valor",
                  key: "valor",
                  align: "right",
                  render: (_, t) => (
                    <strong className={t.valor < 0 ? estilos.saida : estilos.entrada}>
                      {t.valor < 0 ? "− " : "+ "}
                      {formatarReais(Math.abs(t.valor))}
                    </strong>
                  ),
                },
                {
                  title: "O que fazer",
                  key: "acao",
                  render: (_, t) => {
                    if (t.jaImportada) return <span className={estilos.nota}>Já importada</span>;
                    const escolha = escolhas[t.idExterno] ?? escolhaInicial(t);
                    const mudar = (nova: Partial<Escolha>) =>
                      setEscolhas({ ...escolhas, [t.idExterno]: { ...escolha, ...nova } });
                    return (
                      <div className={estilos.acao}>
                        <Select<Acao>
                          aria-label={`O que fazer com: ${t.descricao}`}
                          value={escolha.acao}
                          onChange={(acao) => mudar({ acao })}
                          popupMatchSelectWidth={false}
                          options={[
                            ...(t.sugestao
                              ? [{ value: t.sugestao.tipo, label: t.sugestao.descricao }]
                              : []),
                            { value: "criar", label: "Criar lançamento" },
                            { value: "ignorar", label: "Ignorar" },
                          ]}
                        />
                        {escolha.acao === "criar" && (
                          <>
                            <Select
                              aria-label={`Categoria de: ${t.descricao}`}
                              showSearch
                              optionFilterProp="label"
                              placeholder="Categoria"
                              value={escolha.categoriaId}
                              onChange={(categoriaId: string) => mudar({ categoriaId })}
                              options={opcoesCategoria(t.valor < 0)}
                              className={estilos.categoria}
                            />
                            {t.categoriaSugerida && escolha.categoriaId === t.categoriaSugerida ? (
                              <span className={estilos.pelaRegra}>pela regra</span>
                            ) : (
                              <BotaoIcone
                                dica="Criar regra com esta descrição"
                                icone={<Wand2 aria-hidden />}
                                onClick={() =>
                                  setPedidoRegra({
                                    texto: t.descricao.slice(0, 60),
                                    categoriaId: escolha.categoriaId,
                                  })
                                }
                              />
                            )}
                          </>
                        )}
                      </div>
                    );
                  },
                },
              ]}
            />
            <div className={estilos.rodape}>
              <Button type="primary" size="large" loading={salvando} onClick={confirmar}>
                Importar
              </Button>
            </div>
          </>
        )}
      </section>
    </>
  );
}
