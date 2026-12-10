import { PlusOutlined } from "@ant-design/icons";
import {
  type FormaPagamento,
  NOMES_TIPO_FORMA_PAGAMENTO,
  TIPOS_FORMA_PAGAMENTO,
  type UsoFormaPagamento,
} from "@prumo/shared";
import { Button, Empty, Result, Skeleton } from "antd";
import { useNavigate } from "react-router";
import { BarraLista } from "../../components/BarraLista.tsx";
import { GrupoLista, ItemLista } from "../../components/Lista.tsx";
import { Sigla } from "../../components/Sigla.tsx";
import { useContas } from "../contas/api.ts";
import { useFormasPagamento } from "./api.ts";
import estilos from "./FormasPagamentoLista.module.css";
import { CORES_FORMA_PAGAMENTO, ICONES_FORMA_PAGAMENTO } from "./tipos.tsx";

const LISTA = "/configuracoes/formas-pagamento";

/** Rótulo curto do uso, mostrado à direita da linha. */
const ROTULO_USO: Record<UsoFormaPagamento, string> = {
  pagamentos: "Pagar",
  recebimentos: "Receber",
  ambos: "Pagar e receber",
};

export function FormasPagamentoLista() {
  const { data: formas, isPending, isError, refetch } = useFormasPagamento();
  const { data: contas = [] } = useContas();
  const navigate = useNavigate();

  /** Tipo (se o nome não o repetir), conta e situação. */
  function descricao(forma: FormaPagamento): string {
    const tipo = NOMES_TIPO_FORMA_PAGAMENTO[forma.tipo];
    const conta = contas.find((c) => c.id === forma.contaId);
    const partes = [forma.nome === tipo ? null : tipo, conta?.nome, forma.ativa ? null : "Inativa"];
    return partes.filter(Boolean).join(" · ");
  }

  function conteudo() {
    if (isPending) return <Skeleton active />;
    if (isError) {
      return (
        <Result
          status="warning"
          title="Não foi possível carregar as formas de pagamento"
          extra={<Button onClick={() => refetch()}>Tentar novamente</Button>}
        />
      );
    }
    if (formas.length === 0) {
      return (
        <Empty
          className={estilos.vazio}
          description="Nenhuma forma de pagamento cadastrada ainda."
        />
      );
    }
    // Na ordem dos tipos (Dinheiro, PIX, Débito...) e, dentro de cada um, por nome.
    const ordenadas = formas.toSorted(
      (a, b) =>
        TIPOS_FORMA_PAGAMENTO.indexOf(a.tipo) - TIPOS_FORMA_PAGAMENTO.indexOf(b.tipo) ||
        a.nome.localeCompare(b.nome, "pt-BR"),
    );
    return (
      <GrupoLista titulo={`${formas.length} cadastradas`}>
        {ordenadas.map((forma) => (
          <ItemLista
            key={forma.id}
            inativo={!forma.ativa}
            aoAbrir={() => navigate(`${LISTA}/${forma.id}`)}
            sigla={
              <Sigla
                nome={forma.nome}
                icone={ICONES_FORMA_PAGAMENTO[forma.tipo]}
                cores={CORES_FORMA_PAGAMENTO[forma.tipo]}
              />
            }
            titulo={forma.nome}
            subtitulo={descricao(forma)}
            valor={<span className={estilos.uso}>{ROTULO_USO[forma.uso]}</span>}
          />
        ))}
      </GrupoLista>
    );
  }

  return (
    <>
      <BarraLista
        descricao="Como o dinheiro sai e entra: PIX, boleto, cartão, dinheiro. Cada forma é ligada à conta do banco e pronta para integrações futuras."
        acao={
          <Button
            type="primary"
            size="large"
            icon={<PlusOutlined />}
            onClick={() => navigate(`${LISTA}/nova`)}
          >
            Nova forma de pagamento
          </Button>
        }
      />
      {conteudo()}
    </>
  );
}
