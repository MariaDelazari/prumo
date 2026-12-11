import {
  type Ajuste,
  type EmprestimoFeito,
  type Fatura,
  faltaNaFatura,
  situacaoFatura,
  ehEmprestimo,
  NOMES_NATUREZA_LANCAMENTO,
  pagamentoSai,
  type ParcelaLista,
  type Recorrencia,
  somarMeses,
  type Transferencia,
} from "@prumo/shared";
import { Button, Dropdown, Grid } from "antd";
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileUp,
  Repeat,
  Scale,
} from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { NomeTabela, normalizar, TabelaCadastro } from "../../components/TabelaCadastro.tsx";
import {
  formatarData,
  formatarReais,
  hoje,
  nomeMes,
  periodoDoMes,
  somarDias,
} from "../../lib/formatos.ts";
import { useCartoes, useFaturas } from "../cartoes/api.ts";
import { type AlvoFatura, JanelaPagarFatura } from "../cartoes/JanelaPagarFatura.tsx";
import { EtiquetaFatura, tituloFatura } from "../cartoes/situacao.tsx";
import { useCategorias } from "../categorias/api.ts";
import { useContas } from "../contas/api.ts";
import { usePessoas } from "../pessoas/api.ts";
import { useAjustes } from "../ajustes/api.ts";
import { useRecorrencias } from "../recorrencias/api.ts";
import { quandoRepete, situacaoRecorrencia } from "../recorrencias/descricao.ts";
import { useTransferencias } from "../transferencias/api.ts";
import { useEmprestimosFeitos, useParcelas } from "./api.ts";
import { type AlvoBaixa, JanelaBaixa } from "./JanelaBaixa.tsx";
import estilos from "./LancamentosPage.module.css";
import {
  acaoBaixa,
  EtiquetaSituacao,
  EtiquetaMovimento,
  emAberto,
  situacaoNaTela,
} from "./situacao.tsx";

/**
 * Uma linha da lista: a parcela de um lançamento, uma transferência entre contas, um ajuste
 * de saldo ou (no filtro Recorrentes) a regra de uma conta recorrente.
 * `ativa` apaga a linha (cancelada, estornada, recorrência desativada).
 */
type Linha =
  | (ParcelaLista & { tipo: "parcela"; ativa: boolean })
  | (Transferencia & { tipo: "transferencia"; ativa: boolean })
  | (Ajuste & { tipo: "ajuste"; ativa: boolean })
  | (EmprestimoFeito & { tipo: "emprestimo"; ativa: boolean })
  | (Recorrencia & { tipo: "recorrencia" })
  | (Fatura & { tipo: "fatura"; ativa: boolean });

const ehParcela = (l: Linha): l is Extract<Linha, { tipo: "parcela" }> => l.tipo === "parcela";
const dataDa = (l: Linha) =>
  l.tipo === "parcela" || l.tipo === "fatura"
    ? l.vencimento
    : l.tipo === "recorrencia"
      ? (l.proxima ?? "")
      : l.data;

/** Fatura com valor ainda a pagar. */
const faturaEmAberto = (l: Linha) => l.tipo === "fatura" && faltaNaFatura(l) > 0;

const FILTROS = [
  { chave: "todos", rotulo: "Todos", aceita: () => true },
  {
    chave: "pagar",
    rotulo: "A pagar",
    aceita: (l: Linha) =>
      (ehParcela(l) && pagamentoSai(l.natureza) && emAberto(l)) || faturaEmAberto(l),
  },
  {
    chave: "receber",
    rotulo: "A receber",
    aceita: (l: Linha) => ehParcela(l) && !pagamentoSai(l.natureza) && emAberto(l),
  },
  { chave: "vencidos", rotulo: "Vencidos", aceita: () => true },
  {
    chave: "pagos",
    rotulo: "Pagos",
    aceita: (l: Linha) =>
      (ehParcela(l) && l.situacao === "paga") || (l.tipo === "fatura" && l.pago >= l.total),
  },
  { chave: "faturas", rotulo: "Faturas", aceita: (l: Linha) => l.tipo === "fatura" },
  {
    chave: "transferencias",
    rotulo: "Transferências",
    aceita: (l: Linha) => l.tipo === "transferencia",
  },
  { chave: "ajustes", rotulo: "Ajustes", aceita: (l: Linha) => l.tipo === "ajuste" },
  {
    chave: "emprestimos",
    rotulo: "Empréstimos",
    aceita: (l: Linha) => l.tipo === "emprestimo" || (ehParcela(l) && ehEmprestimo(l.natureza)),
  },
  { chave: "recorrentes", rotulo: "Recorrentes", aceita: () => true },
] as const;

type ChaveFiltro = (typeof FILTROS)[number]["chave"];

/**
 * O botão de cadastrar acompanha o filtro: em "A pagar" já abre uma conta a pagar
 * (despesa, ainda não paga); em "Transferências", uma transferência. Dá para mudar no formulário.
 */
function novoDoFiltro(chave: ChaveFiltro): { rotulo: string; para: string } {
  const lancamento = (parametros: string, rotulo: string) => ({
    rotulo,
    para: `/lancamentos/novo?${parametros}&filtro=${chave}`,
  });
  switch (chave) {
    case "pagar":
      return lancamento("natureza=despesa&pago=nao", "Nova conta a pagar");
    case "receber":
      return lancamento("natureza=receita&pago=nao", "Nova conta a receber");
    case "emprestimos":
      return lancamento("natureza=emprestimo_concedido", "Novo empréstimo");
    case "transferencias":
      return { rotulo: "Nova transferência", para: "/lancamentos/transferencias/nova" };
    case "ajustes":
      return { rotulo: "Novo ajuste", para: "/lancamentos/ajustes/novo" };
    case "recorrentes":
      return { rotulo: "Nova conta recorrente", para: "/lancamentos/recorrencias/nova" };
    default:
      return lancamento("natureza=despesa", "Novo lançamento");
  }
}

const falta = (p: ParcelaLista) => p.valor - p.valorPago;

/** Compras no cartão não aparecem uma a uma: estão dentro das faturas. */
const deParcelas = (parcelas: ParcelaLista[] | undefined): Linha[] | undefined =>
  parcelas
    ?.filter((p) => !p.cartaoId)
    .map((p) => ({ ...p, tipo: "parcela", ativa: p.situacao !== "cancelada" }));

/** Faturas sem nenhum gasto não aparecem. */
const deFaturas = (faturas: Fatura[] | undefined): Linha[] =>
  (faturas ?? [])
    .filter((f) => f.total > 0)
    .map((f) => ({ ...f, tipo: "fatura" as const, ativa: true }));

export function LancamentosPage() {
  const navigate = useNavigate();
  const [parametros, setParametros] = useSearchParams();
  const [busca, setBusca] = useState("");
  const [alvo, setAlvo] = useState<AlvoBaixa | null>(null);
  const [alvoFatura, setAlvoFatura] = useState<AlvoFatura | null>(null);
  const dia = hoje();
  // No celular a data vai para baixo da descrição, para a tabela caber sem rolar.
  const celular = !Grid.useBreakpoint().sm;

  // Mês e filtro ficam no endereço: ao voltar de um lançamento, a tela é a mesma.
  const mes = parametros.get("mes")?.match(/^\d{4}-\d{2}$/)?.[0] ?? dia.slice(0, 7);
  const filtro = FILTROS.find((f) => f.chave === parametros.get("filtro")) ?? FILTROS[0];
  const mudar = (novos: { mes?: string; filtro?: ChaveFiltro }) =>
    setParametros({ mes, filtro: filtro.chave, ...novos }, { replace: true });

  const { de, ate } = periodoDoMes(mes);
  const parcelasDoMes = useParcelas({ de, ate });
  const transferencias = useTransferencias({ de, ate });
  const ajustes = useAjustes({ de, ate });
  const emprestimos = useEmprestimosFeitos({ de, ate });
  // Vencidos não dependem do mês: tudo o que ficou para trás e segue em aberto.
  const vencidos = useParcelas({ ate: somarDias(dia, -1), pendentes: "true" });
  const faturasDoMes = useFaturas({ de, ate });
  const faturasVencidas = useFaturas({ ate: somarDias(dia, -1), pendentes: "true" });
  const { data: cartoes } = useCartoes();

  // Recorrentes também não dependem do mês: são as regras, não os lançamentos.
  const recorrencias = useRecorrencias();

  const doMes: Linha[] | undefined =
    parcelasDoMes.data &&
    transferencias.data &&
    ajustes.data &&
    faturasDoMes.data &&
    emprestimos.data
      ? [
          ...(deParcelas(parcelasDoMes.data) ?? []),
          ...deFaturas(faturasDoMes.data),
          ...transferencias.data.map((t) => ({
            ...t,
            tipo: "transferencia" as const,
            ativa: !t.anuladaEm,
          })),
          ...ajustes.data.map((a) => ({ ...a, tipo: "ajuste" as const, ativa: !a.anuladaEm })),
          ...emprestimos.data.map((e) => ({
            ...e,
            tipo: "emprestimo" as const,
            ativa: !e.anuladaEm,
          })),
        ].sort((a, b) => dataDa(a).localeCompare(dataDa(b)))
      : undefined;
  const novo = novoDoFiltro(filtro.chave);
  const emVencidos = filtro.chave === "vencidos";
  const emRecorrentes = filtro.chave === "recorrentes";
  const semMes = emVencidos || emRecorrentes;
  const atual: Linha[] | undefined = emVencidos
    ? vencidos.data &&
      faturasVencidas.data && [
        ...(deParcelas(vencidos.data) ?? []),
        ...deFaturas(faturasVencidas.data),
      ]
    : emRecorrentes
      ? recorrencias.data?.map((r) => ({ ...r, tipo: "recorrencia" as const }))
      : doMes;
  const consultas = emVencidos
    ? [vencidos, faturasVencidas]
    : emRecorrentes
      ? [recorrencias]
      : [parcelasDoMes, transferencias, ajustes, faturasDoMes, emprestimos];
  const comErro = consultas.some((c) => c.isError);
  const tentarDeNovo = () => consultas.forEach((c) => c.refetch());

  const { data: categorias } = useCategorias();
  const { data: pessoas } = usePessoas();
  const { data: contas } = useContas();
  // Subcategoria aparece com a mãe: "Moradia › Aluguel".
  const nomeCategoria = (id: string | null) => {
    const categoria = categorias?.find((c) => c.id === id);
    const mae = categoria?.paiId && categorias?.find((c) => c.id === categoria.paiId);
    return mae ? `${mae.nome} › ${categoria.nome}` : (categoria?.nome ?? "");
  };
  const nomePessoa = (id: string | null) => (id && pessoas?.find((p) => p.id === id)?.nome) || "";
  const nomeConta = (id: string) => contas?.find((c) => c.id === id)?.nome ?? "";
  const cartaoDe = (id: string) => cartoes?.find((c) => c.id === id);
  const titulo = (l: Linha) =>
    l.tipo === "transferencia"
      ? (l.descricao ?? "Transferência")
      : l.tipo === "ajuste"
        ? "Ajuste de saldo"
        : l.tipo === "fatura"
          ? tituloFatura(cartaoDe(l.cartaoId)?.nome ?? "do cartão", l.competencia)
          : l.descricao;
  const detalhe = (l: Linha) => {
    switch (l.tipo) {
      case "parcela":
        return [
          // Empréstimo não tem categoria: mostra o tipo ("Emprestei").
          ehEmprestimo(l.natureza)
            ? NOMES_NATUREZA_LANCAMENTO[l.natureza]
            : nomeCategoria(l.categoriaId),
          l.totalParcelas > 1 && `Parcela ${l.numero} de ${l.totalParcelas}`,
          l.recorrenciaId && "Recorrente",
        ];
      case "transferencia":
        return [`${nomeConta(l.contaOrigemId)} → ${nomeConta(l.contaDestinoId)}`];
      case "ajuste":
        return [nomeConta(l.contaId), l.justificativa];
      case "emprestimo":
        return [
          l.natureza === "emprestimo_concedido"
            ? `Saiu de ${nomeConta(l.contaId)}`
            : `Entrou em ${nomeConta(l.contaId)}`,
        ];
      case "recorrencia":
        return [quandoRepete(l), nomeCategoria(l.categoriaId)];
      case "fatura": {
        const final = cartaoDe(l.cartaoId)?.final;
        return [final && `Final ${final}`, `Fecha em ${formatarData(l.fechamento)}`];
      }
    }
  };
  const pessoaDa = (l: Linha) =>
    l.tipo === "parcela" || l.tipo === "recorrencia" || l.tipo === "emprestimo"
      ? nomePessoa(l.pessoaId)
      : "";

  const texto = normalizar(busca);
  const linhas = atual?.filter(
    (l) =>
      filtro.aceita(l) &&
      [titulo(l), ...detalhe(l), pessoaDa(l)].some(
        (t) => typeof t === "string" && normalizar(t).includes(texto),
      ),
  );
  const abertas = linhas?.filter(ehParcela).filter(emAberto) ?? [];
  /** Em aberto que sai (a pagar) ou que entra (a receber). */
  const total = (sai: boolean) =>
    abertas
      .filter((p) => pagamentoSai(p.natureza) === sai)
      .reduce((soma, p) => soma + falta(p), 0) +
    // Faturas são sempre a pagar.
    (sai
      ? (linhas ?? []).reduce((soma, l) => soma + (l.tipo === "fatura" ? faltaNaFatura(l) : 0), 0)
      : 0);

  return (
    <>
      <CabecalhoPagina
        icone={<ArrowLeftRight />}
        titulo="Lançamentos"
        descricao="Contas a pagar e a receber do mês, com o que já foi pago, transferências e ajustes."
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
                ? (deParcelas(vencidos.data)?.length ?? 0) + deFaturas(faturasVencidas.data).length
                : f.chave === "recorrentes"
                  ? (recorrencias.data?.filter((r) => r.ativa).length ?? 0)
                  : (doMes?.filter(f.aceita).length ?? 0),
          })),
        }}
        extra={
          !semMes && (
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
          <Dropdown
            trigger={["click"]}
            menu={{
              items: [
                {
                  key: "/lancamentos/transferencias/nova",
                  label: "Transferência entre contas",
                  icon: <ArrowLeftRight className={estilos.iconeBotao} aria-hidden />,
                },
                {
                  key: "/lancamentos/ajustes/novo",
                  label: "Ajuste de saldo",
                  icon: <Scale className={estilos.iconeBotao} aria-hidden />,
                },
                {
                  key: "/lancamentos/recorrencias/nova",
                  label: "Conta recorrente",
                  icon: <Repeat className={estilos.iconeBotao} aria-hidden />,
                },
                {
                  key: "/lancamentos/importar",
                  label: "Importar extrato (OFX)",
                  icon: <FileUp className={estilos.iconeBotao} aria-hidden />,
                },
              ],
              onClick: ({ key }) => navigate(key),
            }}
          >
            <Button>
              Mais <ChevronDown className={estilos.iconeBotao} aria-hidden />
            </Button>
          </Dropdown>
        }
        novo={{ rotulo: novo.rotulo, aoClicar: () => navigate(novo.para) }}
        dados={linhas}
        contagem={["item", "itens"]}
        erro={
          comErro
            ? { titulo: "Não foi possível carregar os lançamentos", aoTentarDeNovo: tentarDeNovo }
            : null
        }
        vazio={
          emVencidos
            ? "Nada vencido. Tudo em dia!"
            : emRecorrentes
              ? "Nenhuma conta recorrente. Crie pelo botão Mais."
              : `Nada lançado em ${nomeMes(mes)}.`
        }
        aoAbrir={(l) =>
          navigate(
            l.tipo === "parcela" || l.tipo === "emprestimo"
              ? `/lancamentos/${l.lancamentoId}`
              : l.tipo === "transferencia"
                ? `/lancamentos/transferencias/${l.id}`
                : l.tipo === "ajuste"
                  ? `/lancamentos/ajustes/${l.id}`
                  : l.tipo === "fatura"
                    ? `/lancamentos/faturas/${l.id}`
                    : `/lancamentos/recorrencias/${l.id}`,
          )
        }
        rodape={
          abertas.length > 0 && (
            <div className={estilos.totais}>
              <span>
                A pagar <strong className={estilos.saida}>{formatarReais(total(true))}</strong>
              </span>
              <span>
                A receber <strong className={estilos.entrada}>{formatarReais(total(false))}</strong>
              </span>
            </div>
          )
        }
        colunas={[
          {
            // Nas recorrentes, a próxima data em aberto.
            title: emRecorrentes ? "Próxima" : "Data",
            key: "data",
            responsive: ["sm"],
            render: (_, l) =>
              dataDa(l) && (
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
                detalhe={[celular && dataDa(l) && formatarData(dataDa(l)), ...detalhe(l)]
                  .filter(Boolean)
                  .join(" · ")}
              />
            ),
          },
          {
            title: "Pessoa",
            key: "pessoa",
            responsive: ["lg"],
            render: (_, l) => pessoaDa(l),
          },
          {
            title: "Situação",
            key: "situacao",
            responsive: ["sm"],
            render: (_, l) =>
              ehParcela(l) ? (
                <EtiquetaSituacao situacao={situacaoNaTela(l, dia)} natureza={l.natureza} />
              ) : l.tipo === "fatura" ? (
                <EtiquetaFatura situacao={situacaoFatura(l, dia)} />
              ) : l.tipo === "recorrencia" ? (
                <EtiquetaMovimento
                  estornado={situacaoRecorrencia(l, dia) !== "Ativa"}
                  rotulo={situacaoRecorrencia(l, dia)}
                />
              ) : l.tipo === "emprestimo" ? (
                <EtiquetaMovimento
                  estornado={!!l.anuladaEm}
                  rotulo={l.anuladaEm ? "Cancelado" : NOMES_NATUREZA_LANCAMENTO[l.natureza]}
                />
              ) : (
                <EtiquetaMovimento
                  estornado={!!l.anuladaEm}
                  rotulo={
                    l.tipo === "transferencia"
                      ? l.anuladaEm
                        ? "Estornada"
                        : "Transferência"
                      : l.anuladaEm
                        ? "Estornado"
                        : "Ajuste"
                  }
                />
              ),
          },
          {
            title: "Valor",
            key: "valor",
            align: "right",
            render: (_, l) =>
              l.tipo === "parcela" || l.tipo === "recorrencia" ? (
                <div className={estilos.valor}>
                  <strong className={pagamentoSai(l.natureza) ? estilos.saida : estilos.entrada}>
                    {pagamentoSai(l.natureza) ? "− " : "+ "}
                    {formatarReais(l.valor)}
                  </strong>
                  {ehParcela(l) && l.situacao === "parcial" && (
                    <small>Falta {formatarReais(falta(l))}</small>
                  )}
                  {/* No celular a coluna Situação some: a etiqueta vem embaixo do valor. */}
                  {celular && ehParcela(l) && (
                    <EtiquetaSituacao situacao={situacaoNaTela(l, dia)} natureza={l.natureza} />
                  )}
                </div>
              ) : l.tipo === "fatura" ? (
                <div className={estilos.valor}>
                  <strong className={estilos.saida}>− {formatarReais(l.total)}</strong>
                  {l.pago > 0 && faltaNaFatura(l) > 0 && (
                    <small>Falta {formatarReais(faltaNaFatura(l))}</small>
                  )}
                  {celular && <EtiquetaFatura situacao={situacaoFatura(l, dia)} />}
                </div>
              ) : l.tipo === "emprestimo" ? (
                // O emprestado só sai e volta: não é despesa nem receita, valor sem cor.
                <div className={estilos.valor}>
                  <strong>
                    {l.natureza === "emprestimo_concedido" ? "− " : "+ "}
                    {formatarReais(l.valor)}
                  </strong>
                </div>
              ) : (
                // Transferência e ajuste não são receita nem despesa: valor sem cor.
                <div className={estilos.valor}>
                  <strong>
                    {l.tipo === "ajuste" && (l.direcao === "entrada" ? "+ " : "− ")}
                    {formatarReais(l.valor)}
                  </strong>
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
              l.tipo === "fatura"
                ? faltaNaFatura(l) > 0 && (
                    <Button
                      onClick={(e) => {
                        e.stopPropagation();
                        setAlvoFatura({
                          faturaId: l.id,
                          titulo: titulo(l),
                          falta: faltaNaFatura(l),
                          contaId: cartaoDe(l.cartaoId)?.contaId ?? null,
                        });
                      }}
                    >
                      Pagar
                    </Button>
                  )
                : ehParcela(l) &&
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
      <JanelaPagarFatura alvo={alvoFatura} aoFechar={() => setAlvoFatura(null)} />
    </>
  );
}
