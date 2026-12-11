import {
  type FormaPagamento,
  NOMES_TIPO_FORMA_PAGAMENTO,
  TIPOS_FORMA_PAGAMENTO,
  type UsoFormaPagamento,
} from "@prumo/shared";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  colunasSituacao,
  EtiquetaTabela,
  NomeTabela,
  normalizar,
  TabelaCadastro,
  useAvisosSituacao,
} from "../../components/TabelaCadastro.tsx";
import { useContas } from "../contas/api.ts";
import { useExcluirFormaPagamento, useFormasPagamento, useSalvarFormaPagamento } from "./api.ts";
import estilos from "./FormasPagamentoLista.module.css";
import { ICONES_FORMA_PAGAMENTO } from "./tipos.tsx";

const LISTA = "/configuracoes/formas-pagamento";

const ROTULO_USO: Record<UsoFormaPagamento, string> = {
  pagamentos: "Pagar",
  recebimentos: "Receber",
  ambos: "Pagar e receber",
};

/** Filtros pelo uso; "Pagar e receber" aparece nos dois. */
const FILTROS = [
  { chave: "todas", rotulo: "Todas", usos: null },
  { chave: "pagar", rotulo: "Para pagar", usos: ["pagamentos", "ambos"] },
  { chave: "receber", rotulo: "Para receber", usos: ["recebimentos", "ambos"] },
] as const;

type Filtro = (typeof FILTROS)[number];

const doFiltro = (forma: FormaPagamento, filtro: Filtro) =>
  !filtro.usos || (filtro.usos as readonly string[]).includes(forma.uso);

export function FormasPagamentoLista() {
  const { data: formas, isError, refetch } = useFormasPagamento();
  const { data: contas = [] } = useContas();
  const salvar = useSalvarFormaPagamento();
  const excluir = useExcluirFormaPagamento();
  const avisos = useAvisosSituacao();
  const navigate = useNavigate();
  const [busca, setBusca] = useState("");
  const [parametros, setParametros] = useSearchParams();
  const filtro = FILTROS.find((f) => f.chave === parametros.get("uso")) ?? FILTROS[0];

  // Na ordem dos tipos (Dinheiro, PIX, Débito...) e, dentro de cada um, por nome.
  const filtradas = formas
    ?.filter((f) => doFiltro(f, filtro) && normalizar(f.nome).includes(normalizar(busca)))
    .toSorted(
      (a, b) =>
        TIPOS_FORMA_PAGAMENTO.indexOf(a.tipo) - TIPOS_FORMA_PAGAMENTO.indexOf(b.tipo) ||
        a.nome.localeCompare(b.nome, "pt-BR"),
    );

  return (
    <TabelaCadastro
      filtros={{
        atual: filtro.chave,
        aoMudar: (chave) =>
          setParametros(chave === "todas" ? {} : { uso: chave }, { replace: true }),
        opcoes: FILTROS.map((f) => ({
          chave: f.chave,
          rotulo: f.rotulo,
          quantidade: formas?.filter((forma) => doFiltro(forma, f)).length ?? 0,
        })),
      }}
      busca={{ valor: busca, aoMudar: setBusca, placeholder: "Buscar forma de pagamento" }}
      novo={{ rotulo: "Nova forma", aoClicar: () => navigate(`${LISTA}/nova`) }}
      dados={filtradas}
      erro={
        isError
          ? { titulo: "Não foi possível carregar as formas de pagamento", aoTentarDeNovo: refetch }
          : null
      }
      vazio="Nenhuma forma de pagamento cadastrada ainda."
      aoAbrir={(forma) => navigate(`${LISTA}/${forma.id}`)}
      colunas={[
        {
          title: "Nome",
          key: "nome",
          render: (_, forma) => <NomeTabela nome={forma.nome} />,
        },
        {
          title: "Tipo",
          key: "tipo",
          responsive: ["sm"],
          render: (_, forma) => (
            <span className={estilos.tipo}>
              {ICONES_FORMA_PAGAMENTO[forma.tipo]}
              {NOMES_TIPO_FORMA_PAGAMENTO[forma.tipo]}
            </span>
          ),
        },
        {
          title: "Uso",
          key: "uso",
          responsive: ["md"],
          render: (_, forma) => <EtiquetaTabela>{ROTULO_USO[forma.uso]}</EtiquetaTabela>,
        },
        {
          title: "Conta",
          key: "conta",
          responsive: ["lg"],
          render: (_, forma) => contas.find((c) => c.id === forma.contaId)?.nome,
        },
        ...colunasSituacao<FormaPagamento>({
          exclusao: {
            nome: (forma) => forma.nome,
            excluir: (forma) => excluir.mutateAsync(forma.id),
          },
          aoEditar: (forma) => navigate(`${LISTA}/${forma.id}`),
          aoAlternarAtiva: ({ id, ...dados }, ativa) =>
            salvar.mutate({ id, dados: { ...dados, ativa } }, avisos(ativa)),
        }),
      ]}
    />
  );
}
