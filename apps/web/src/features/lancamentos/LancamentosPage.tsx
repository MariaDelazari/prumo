import { type ParcelaLista, somarMeses, type Transferencia } from "@prumo/shared";
import { Button, Grid } from "antd";
import { ArrowLeftRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { NomeTabela, normalizar, TabelaCadastro } from "../../components/TabelaCadastro.tsx";
import { formatarData, formatarReais, hoje } from "../../lib/formatos.ts";
import { useCategorias } from "../categorias/api.ts";
import { useContas } from "../contas/api.ts";
import { usePessoas } from "../pessoas/api.ts";
import { useTransferencias } from "../transferencias/api.ts";
import { useParcelas } from "./api.ts";
import { type AlvoBaixa, JanelaBaixa } from "./JanelaBaixa.tsx";
import estilos from "./LancamentosPage.module.css";
import {
  acaoBaixa,
  EtiquetaSituacao,
  EtiquetaTransferencia,
  emAberto,
  situacaoNaTela,
} from "./situacao.tsx";

/**
 * Uma linha da lista: a parcela de um lançamento ou uma transferência entre contas.
 * `ativa` apaga a linha (parcela cancelada, transferência estornada).
 */
type Linha =
  | (ParcelaLista & { tipo: "parcela"; ativa: boolean })
  | (Transferencia & { tipo: "transferencia"; ativa: boolean });

const ehParcela = (l: Linha): l is Extract<Linha, { tipo: "parcela" }> => l.tipo === "parcela";
const dataDa = (l: Linha) => (ehParcela(l) ? l.vencimento : l.data);

const FILTROS = [
  { chave: "todos", rotulo: "Todos", aceita: () => true },
  {
    chave: "pagar",
    rotulo: "A pagar",
    aceita: (l: Linha) => ehParcela(l) && l.natureza === "despesa" && emAberto(l),
  },
  {
    chave: "receber",
    rotulo: "A receber",
    aceita: (l: Linha) => ehParcela(l) && l.natureza === "receita" && emAberto(l),
  },
  { chave: "vencidos", rotulo: "Vencidos", aceita: () => true },
  { chave: "pagos", rotulo: "Pagos", aceita: (l: Linha) => ehParcela(l) && l.situacao === "paga" },
  { chave: "transferencias", rotulo: "Transferências", aceita: (l: Linha) => !ehParcela(l) },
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

const deParcelas = (parcelas: ParcelaLista[] | undefined): Linha[] | undefined =>
  parcelas?.map((p) => ({ ...p, tipo: "parcela", ativa: p.situacao !== "cancelada" }));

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
  const parcelasDoMes = useParcelas({ de, ate });
  const transferencias = useTransferencias({ de, ate });
  // Vencidos não dependem do mês: tudo o que ficou para trás e segue em aberto.
  const vencidos = useParcelas({ ate: ontem(), pendentes: "true" });

  const doMes: Linha[] | undefined =
    parcelasDoMes.data && transferencias.data
      ? [
          ...(deParcelas(parcelasDoMes.data) ?? []),
          ...transferencias.data.map((t) => ({
            ...t,
            tipo: "transferencia" as const,
            ativa: !t.anuladaEm,
          })),
        ].sort((a, b) => dataDa(a).localeCompare(dataDa(b)))
      : undefined;
  const emVencidos = filtro.chave === "vencidos";
  const atual = emVencidos ? deParcelas(vencidos.data) : doMes;
  const comErro = emVencidos ? vencidos.isError : parcelasDoMes.isError || transferencias.isError;
  const tentarDeNovo = () =>
    emVencidos ? vencidos.refetch() : (parcelasDoMes.refetch(), transferencias.refetch());

  const { data: categorias } = useCategorias();
  const { data: pessoas } = usePessoas();
  const { data: contas } = useContas();
  // Subcategoria aparece com a mãe: "Moradia › Aluguel".
  const nomeCategoria = (id: string) => {
    const categoria = categorias?.find((c) => c.id === id);
    const mae = categoria?.paiId && categorias?.find((c) => c.id === categoria.paiId);
    return mae ? `${mae.nome} › ${categoria.nome}` : (categoria?.nome ?? "");
  };
  const nomePessoa = (id: string | null) => (id && pessoas?.find((p) => p.id === id)?.nome) || "";
  const nomeConta = (id: string) => contas?.find((c) => c.id === id)?.nome ?? "";
  const titulo = (l: Linha) => (ehParcela(l) ? l.descricao : (l.descricao ?? "Transferência"));
  const detalhe = (l: Linha) =>
    ehParcela(l)
      ? [
          nomeCategoria(l.categoriaId),
          l.totalParcelas > 1 && `Parcela ${l.numero} de ${l.totalParcelas}`,
        ]
      : [`${nomeConta(l.contaOrigemId)} → ${nomeConta(l.contaDestinoId)}`];

  const texto = normalizar(busca);
  const linhas = atual?.filter(
    (l) =>
      filtro.aceita(l) &&
      [titulo(l), ...detalhe(l), ehParcela(l) ? nomePessoa(l.pessoaId) : ""].some(
        (t) => typeof t === "string" && normalizar(t).includes(texto),
      ),
  );
  const abertas = linhas?.filter(ehParcela).filter(emAberto) ?? [];
  const total = (natureza: ParcelaLista["natureza"]) =>
    abertas.filter((p) => p.natureza === natureza).reduce((soma, p) => soma + falta(p), 0);

  return (
    <>
      <CabecalhoPagina
        icone={<ArrowLeftRight />}
        titulo="Lançamentos"
        descricao="Contas a pagar e a receber do mês, com o que já foi pago e as transferências."
      />
      <TabelaCadastro<Linha>
        filtros={{
          atual: filtro.chave,
          aoMudar: (chave) => mudar({ filtro: chave as ChaveFiltro }),
          opcoes: FILTROS.map((f) => ({
            chave: f.chave,
            rotulo: f.rotulo,
            quantidade:
              f.chave === "vencidos"
                ? (vencidos.data?.length ?? 0)
                : (doMes?.filter(f.aceita).length ?? 0),
          })),
        }}
        extra={
          !emVencidos && (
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
          placeholder: "Buscar descrição, categoria, pessoa ou conta",
        }}
        acoes={
          <Button
            icon={<ArrowLeftRight className={estilos.iconeBotao} aria-hidden />}
            onClick={() => navigate("/lancamentos/transferencias/nova")}
          >
            Transferência
          </Button>
        }
        novo={{ rotulo: "Novo lançamento", aoClicar: () => navigate("/lancamentos/novo") }}
        dados={linhas}
        contagem={["item", "itens"]}
        erro={
          comErro
            ? { titulo: "Não foi possível carregar os lançamentos", aoTentarDeNovo: tentarDeNovo }
            : null
        }
        vazio={emVencidos ? "Nada vencido. Tudo em dia!" : `Nada lançado em ${nomeMes(mes)}.`}
        aoAbrir={(l) =>
          navigate(
            ehParcela(l) ? `/lancamentos/${l.lancamentoId}` : `/lancamentos/transferencias/${l.id}`,
          )
        }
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
            title: "Data",
            key: "data",
            responsive: ["sm"],
            render: (_, l) => (
              <NomeTabela
                nome={formatarData(dataDa(l))}
                detalhe={
                  ehParcela(l) && l.vencimento === dia && emAberto(l) ? "Vence hoje" : undefined
                }
              />
            ),
          },
          {
            title: "Descrição",
            key: "descricao",
            render: (_, l) => (
              <NomeTabela
                nome={titulo(l)}
                detalhe={[celular && formatarData(dataDa(l)), ...detalhe(l)]
                  .filter(Boolean)
                  .join(" · ")}
              />
            ),
          },
          {
            title: "Pessoa",
            key: "pessoa",
            responsive: ["lg"],
            render: (_, l) => ehParcela(l) && nomePessoa(l.pessoaId),
          },
          {
            title: "Situação",
            key: "situacao",
            responsive: ["sm"],
            render: (_, l) =>
              ehParcela(l) ? (
                <EtiquetaSituacao situacao={situacaoNaTela(l, dia)} natureza={l.natureza} />
              ) : (
                <EtiquetaTransferencia estornada={!!l.anuladaEm} />
              ),
          },
          {
            title: "Valor",
            key: "valor",
            align: "right",
            render: (_, l) =>
              ehParcela(l) ? (
                <div className={estilos.valor}>
                  <strong className={l.natureza === "despesa" ? estilos.saida : estilos.entrada}>
                    {l.natureza === "despesa" ? "− " : "+ "}
                    {formatarReais(l.valor)}
                  </strong>
                  {l.situacao === "parcial" && <small>Falta {formatarReais(falta(l))}</small>}
                </div>
              ) : (
                // Transferência não muda o total: valor sem sinal e sem cor.
                <div className={estilos.valor}>
                  <strong>{formatarReais(l.valor)}</strong>
                </div>
              ),
          },
          {
            title: "Ações",
            key: "acoes",
            responsive: ["sm"],
            align: "center",
            width: 120,
            render: (_, l) =>
              ehParcela(l) &&
              emAberto(l) && (
                <Button
                  onClick={(e) => {
                    e.stopPropagation();
                    setAlvo({
                      parcelaId: l.id,
                      natureza: l.natureza,
                      titulo:
                        l.totalParcelas > 1
                          ? `${l.descricao} (${l.numero}/${l.totalParcelas})`
                          : l.descricao,
                      falta: falta(l),
                    });
                  }}
                >
                  {acaoBaixa(l.natureza)}
                </Button>
              ),
          },
        ]}
      />
      <JanelaBaixa alvo={alvo} aoFechar={() => setAlvo(null)} />
    </>
  );
}
