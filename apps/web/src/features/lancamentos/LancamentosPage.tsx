import { type ParcelaLista, somarMeses } from "@prumo/shared";
import { Button, Grid } from "antd";
import { ArrowLeftRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { NomeTabela, normalizar, TabelaCadastro } from "../../components/TabelaCadastro.tsx";
import { formatarData, formatarReais, hoje } from "../../lib/formatos.ts";
import { useCategorias } from "../categorias/api.ts";
import { usePessoas } from "../pessoas/api.ts";
import { useParcelas } from "./api.ts";
import { type AlvoBaixa, JanelaBaixa } from "./JanelaBaixa.tsx";
import estilos from "./LancamentosPage.module.css";
import { acaoBaixa, EtiquetaSituacao, emAberto, situacaoNaTela } from "./situacao.tsx";

const FILTROS = [
  { chave: "todos", rotulo: "Todos", aceita: () => true },
  {
    chave: "pagar",
    rotulo: "A pagar",
    aceita: (p: ParcelaLista) => p.natureza === "despesa" && emAberto(p),
  },
  {
    chave: "receber",
    rotulo: "A receber",
    aceita: (p: ParcelaLista) => p.natureza === "receita" && emAberto(p),
  },
  { chave: "vencidos", rotulo: "Vencidos", aceita: () => true },
  { chave: "pagos", rotulo: "Pagos", aceita: (p: ParcelaLista) => p.situacao === "paga" },
] as const;

type ChaveFiltro = (typeof FILTROS)[number]["chave"];

const falta = (p: ParcelaLista) => p.valor - p.valorPago;

/** "2026-12" → "Dezembro de 2026". */
function nomeMes(mes: string): string {
  const [ano, numero] = mes.split("-").map(Number) as [number, number];
  const nome = new Date(ano, numero - 1, 1).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
  return nome.charAt(0).toUpperCase() + nome.slice(1);
}

/** Primeiro e último dia do mês, no formato da API. */
function periodo(mes: string) {
  const [ano, numero] = mes.split("-").map(Number) as [number, number];
  const ultimo = new Date(Date.UTC(ano, numero, 0)).getUTCDate();
  return { de: `${mes}-01`, ate: `${mes}-${ultimo}` };
}

/** Ontem, no fuso do navegador. */
function ontem(): string {
  const data = new Date();
  data.setDate(data.getDate() - 1);
  return data.toLocaleDateString("sv-SE");
}

export function LancamentosPage() {
  const navigate = useNavigate();
  const [parametros, setParametros] = useSearchParams();
  const [busca, setBusca] = useState("");
  const [alvo, setAlvo] = useState<AlvoBaixa | null>(null);
  const dia = hoje();
  // No celular a data vai para baixo da descrição, para a tabela caber sem rolar.
  const celular = !Grid.useBreakpoint().sm;

  // Mês e filtro ficam no endereço: ao voltar de um lançamento, a tela é a mesma.
  const mes = parametros.get("mes")?.match(/^\d{4}-\d{2}$/)?.[0] ?? dia.slice(0, 7);
  const filtro = FILTROS.find((f) => f.chave === parametros.get("filtro")) ?? FILTROS[0];
  const mudar = (novos: { mes?: string; filtro?: ChaveFiltro }) =>
    setParametros({ mes, filtro: filtro.chave, ...novos }, { replace: true });

  const { de, ate } = periodo(mes);
  const doMes = useParcelas({ de, ate });
  // Vencidos não dependem do mês: tudo o que ficou para trás e segue em aberto.
  const vencidos = useParcelas({ ate: ontem(), pendentes: "true" });
  const atual = filtro.chave === "vencidos" ? vencidos : doMes;

  const { data: categorias } = useCategorias();
  const { data: pessoas } = usePessoas();
  // Subcategoria aparece com a mãe: "Moradia › Aluguel".
  const nomeCategoria = (id: string) => {
    const categoria = categorias?.find((c) => c.id === id);
    const mae = categoria?.paiId && categorias?.find((c) => c.id === categoria.paiId);
    return mae ? `${mae.nome} › ${categoria.nome}` : (categoria?.nome ?? "");
  };
  const nomePessoa = (id: string | null) => (id && pessoas?.find((p) => p.id === id)?.nome) || "";

  const texto = normalizar(busca);
  const linhas = atual.data?.filter(
    (p) =>
      filtro.aceita(p) &&
      [p.descricao, nomeCategoria(p.categoriaId), nomePessoa(p.pessoaId)].some((t) =>
        normalizar(t).includes(texto),
      ),
  );
  const abertas = linhas?.filter(emAberto) ?? [];
  const total = (natureza: ParcelaLista["natureza"]) =>
    abertas.filter((p) => p.natureza === natureza).reduce((soma, p) => soma + falta(p), 0);

  return (
    <>
      <CabecalhoPagina
        icone={<ArrowLeftRight />}
        titulo="Lançamentos"
        descricao="Contas a pagar e a receber do mês, com o que já foi pago."
      />
      <TabelaCadastro<ParcelaLista>
        filtros={{
          atual: filtro.chave,
          aoMudar: (chave) => mudar({ filtro: chave as ChaveFiltro }),
          opcoes: FILTROS.map((f) => ({
            chave: f.chave,
            rotulo: f.rotulo,
            quantidade:
              f.chave === "vencidos"
                ? (vencidos.data?.length ?? 0)
                : (doMes.data?.filter(f.aceita).length ?? 0),
          })),
        }}
        extra={
          filtro.chave !== "vencidos" && (
            <div className={estilos.mes}>
              <Button
                type="text"
                icon={<ChevronLeft />}
                aria-label="Mês anterior"
                onClick={() => mudar({ mes: somarMeses(de, -1).slice(0, 7) })}
              />
              <button
                type="button"
                className={estilos.nomeMes}
                title="Voltar para o mês atual"
                onClick={() => mudar({ mes: dia.slice(0, 7) })}
              >
                {nomeMes(mes)}
              </button>
              <Button
                type="text"
                icon={<ChevronRight />}
                aria-label="Próximo mês"
                onClick={() => mudar({ mes: somarMeses(de, 1).slice(0, 7) })}
              />
            </div>
          )
        }
        busca={{
          valor: busca,
          aoMudar: setBusca,
          placeholder: "Buscar descrição, categoria ou pessoa",
        }}
        novo={{ rotulo: "Novo lançamento", aoClicar: () => navigate("/lancamentos/novo") }}
        dados={linhas}
        contagem={["parcela", "parcelas"]}
        erro={
          atual.isError
            ? { titulo: "Não foi possível carregar os lançamentos", aoTentarDeNovo: atual.refetch }
            : null
        }
        vazio={
          filtro.chave === "vencidos"
            ? "Nada vencido. Tudo em dia!"
            : `Nenhum lançamento em ${nomeMes(mes)}.`
        }
        aoAbrir={(p) => navigate(`/lancamentos/${p.lancamentoId}`)}
        rodape={
          abertas.length > 0 && (
            <div className={estilos.totais}>
              <span>
                A pagar <strong className={estilos.saida}>{formatarReais(total("despesa"))}</strong>
              </span>
              <span>
                A receber{" "}
                <strong className={estilos.entrada}>{formatarReais(total("receita"))}</strong>
              </span>
            </div>
          )
        }
        colunas={[
          {
            title: "Vencimento",
            key: "vencimento",
            responsive: ["sm"],
            render: (_, p) => (
              <NomeTabela
                nome={formatarData(p.vencimento)}
                detalhe={p.vencimento === dia && emAberto(p) ? "Vence hoje" : undefined}
              />
            ),
          },
          {
            title: "Descrição",
            key: "descricao",
            render: (_, p) => (
              <NomeTabela
                nome={p.descricao}
                detalhe={[
                  celular && formatarData(p.vencimento),
                  nomeCategoria(p.categoriaId),
                  p.totalParcelas > 1 && `Parcela ${p.numero} de ${p.totalParcelas}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              />
            ),
          },
          {
            title: "Pessoa",
            key: "pessoa",
            responsive: ["lg"],
            render: (_, p) => nomePessoa(p.pessoaId),
          },
          {
            title: "Situação",
            key: "situacao",
            responsive: ["sm"],
            render: (_, p) => (
              <EtiquetaSituacao situacao={situacaoNaTela(p, dia)} natureza={p.natureza} />
            ),
          },
          {
            title: "Valor",
            key: "valor",
            align: "right",
            render: (_, p) => (
              <div className={estilos.valor}>
                <strong className={p.natureza === "despesa" ? estilos.saida : estilos.entrada}>
                  {p.natureza === "despesa" ? "− " : "+ "}
                  {formatarReais(p.valor)}
                </strong>
                {p.situacao === "parcial" && <small>Falta {formatarReais(falta(p))}</small>}
              </div>
            ),
          },
          {
            title: "Ações",
            key: "acoes",
            responsive: ["sm"],
            align: "center",
            width: 120,
            render: (_, p) =>
              emAberto(p) && (
                <Button
                  onClick={(e) => {
                    e.stopPropagation();
                    setAlvo({
                      parcelaId: p.id,
                      natureza: p.natureza,
                      titulo:
                        p.totalParcelas > 1
                          ? `${p.descricao} (${p.numero}/${p.totalParcelas})`
                          : p.descricao,
                      falta: falta(p),
                    });
                  }}
                >
                  {acaoBaixa(p.natureza)}
                </Button>
              ),
          },
        ]}
      />
      <JanelaBaixa alvo={alvo} aoFechar={() => setAlvo(null)} />
    </>
  );
}
