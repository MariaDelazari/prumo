import { DeleteOutlined, EditOutlined, MoreOutlined, PlusOutlined } from "@ant-design/icons";
import {
  type FormaPagamento,
  NOMES_TIPO_FORMA_PAGAMENTO,
  TIPOS_FORMA_PAGAMENTO,
  type UsoFormaPagamento,
} from "@prumo/shared";
import { App, Button, Dropdown, Empty, Result, Skeleton } from "antd";
import { useState } from "react";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { GrupoLista, ItemLista } from "../../components/Lista.tsx";
import { Sigla } from "../../components/Sigla.tsx";
import { useContas } from "../contas/api.ts";
import { useExcluirFormaPagamento, useFormasPagamento } from "./api.ts";
import { FormaPagamentoModal } from "./FormaPagamentoModal.tsx";
import estilos from "./FormasPagamentoPage.module.css";
import { CORES_FORMA_PAGAMENTO, ICONES_FORMA_PAGAMENTO } from "./tipos.tsx";

/** Rótulo curto do uso, mostrado à direita da linha. */
const ROTULO_USO: Record<UsoFormaPagamento, string> = {
  pagamentos: "Pagar",
  recebimentos: "Receber",
  ambos: "Pagar e receber",
};

/** undefined: modal fechado; null: nova forma; objeto: edição. */
type Edicao = FormaPagamento | null | undefined;

export function FormasPagamentoPage() {
  const { data: formas, isPending, isError, refetch } = useFormasPagamento();
  const { data: contas = [] } = useContas();
  const excluir = useExcluirFormaPagamento();
  const { message, modal } = App.useApp();
  const [edicao, setEdicao] = useState<Edicao>(undefined);

  /** Tipo (se o nome não o repetir), conta e situação. */
  function descricao(forma: FormaPagamento): string {
    const tipo = NOMES_TIPO_FORMA_PAGAMENTO[forma.tipo];
    const conta = contas.find((c) => c.id === forma.contaId);
    const partes = [forma.nome === tipo ? null : tipo, conta?.nome, forma.ativa ? null : "Inativa"];
    return partes.filter(Boolean).join(" · ");
  }

  function confirmarExclusao(forma: FormaPagamento) {
    modal.confirm({
      title: `Excluir ${forma.nome}?`,
      content: "Se ela já tiver sido usada, desative em vez de excluir.",
      okText: "Excluir",
      okButtonProps: { danger: true },
      cancelText: "Cancelar",
      onOk: () =>
        excluir.mutateAsync(forma.id).then(
          () => message.success("Forma de pagamento excluída."),
          (erro: Error) => message.error(erro.message),
        ),
    });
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
          description="Cadastre como você paga e recebe, ligado à conta de cada banco: PIX Nubank, Boleto Sicredi, dinheiro da carteira..."
        >
          <Button
            type="primary"
            size="large"
            icon={<PlusOutlined />}
            onClick={() => setEdicao(null)}
          >
            Cadastrar a primeira
          </Button>
        </Empty>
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
            aoAbrir={() => setEdicao(forma)}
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
            acoes={
              <Dropdown
                trigger={["click"]}
                menu={{
                  items: [
                    { key: "editar", icon: <EditOutlined />, label: "Editar" },
                    { key: "excluir", icon: <DeleteOutlined />, label: "Excluir", danger: true },
                  ],
                  onClick: ({ key }) =>
                    key === "editar" ? setEdicao(forma) : confirmarExclusao(forma),
                }}
              >
                <Button type="text" icon={<MoreOutlined />} aria-label={`Ações de ${forma.nome}`} />
              </Dropdown>
            }
          />
        ))}
      </GrupoLista>
    );
  }

  return (
    <>
      <CabecalhoPagina
        voltar={{ para: "/contas", rotulo: "Contas" }}
        titulo="Formas de pagamento"
        descricao="Como o dinheiro sai e entra: PIX, cartão, boleto e dinheiro vivo."
        acoes={
          <Button
            type="primary"
            size="large"
            icon={<PlusOutlined />}
            onClick={() => setEdicao(null)}
          >
            Nova forma de pagamento
          </Button>
        }
      />
      {conteudo()}
      {edicao !== undefined && (
        <FormaPagamentoModal forma={edicao} onFechar={() => setEdicao(undefined)} />
      )}
    </>
  );
}
