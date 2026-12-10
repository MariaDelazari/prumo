import { DeleteOutlined, EditOutlined, MoreOutlined, PlusOutlined } from "@ant-design/icons";
import type { Instituicao } from "@prumo/shared";
import { App, Button, Dropdown, Empty, Result, Skeleton } from "antd";
import { useState } from "react";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { GrupoLista, ItemLista } from "../../components/Lista.tsx";
import { Sigla } from "../../components/Sigla.tsx";
import { useContas } from "../contas/api.ts";
import { useExcluirInstituicao, useInstituicoes } from "./api.ts";
import { InstituicaoModal } from "./InstituicaoModal.tsx";
import estilos from "./InstituicoesPage.module.css";

/** undefined: modal fechado; null: nova instituição; objeto: edição. */
type Edicao = Instituicao | null | undefined;

export function InstituicoesPage() {
  const { data: instituicoes, isPending, isError, refetch } = useInstituicoes();
  const { data: contas = [] } = useContas();
  const excluir = useExcluirInstituicao();
  const { message, modal } = App.useApp();
  const [edicao, setEdicao] = useState<Edicao>(undefined);

  function descricao(instituicao: Instituicao): string {
    const quantidade = contas.filter((c) => c.instituicaoId === instituicao.id).length;
    const texto = quantidade === 1 ? "1 conta" : `${quantidade || "Nenhuma"} contas`;
    return instituicao.ativa ? texto : `${texto} · Inativa`;
  }

  function confirmarExclusao(instituicao: Instituicao) {
    modal.confirm({
      title: `Excluir ${instituicao.nome}?`,
      content: "Se ela já tiver contas, desative em vez de excluir.",
      okText: "Excluir",
      okButtonProps: { danger: true },
      cancelText: "Cancelar",
      onOk: () =>
        excluir.mutateAsync(instituicao.id).then(
          () => message.success("Instituição excluída."),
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
          title="Não foi possível carregar as instituições"
          extra={<Button onClick={() => refetch()}>Tentar novamente</Button>}
        />
      );
    }
    if (instituicoes.length === 0) {
      return (
        <Empty
          className={estilos.vazio}
          description="Cadastre os bancos e instituições onde você tem contas."
        />
      );
    }
    return (
      <GrupoLista titulo={`${instituicoes.length} cadastradas`}>
        {instituicoes.map((instituicao) => (
          <ItemLista
            key={instituicao.id}
            inativo={!instituicao.ativa}
            aoAbrir={() => setEdicao(instituicao)}
            sigla={<Sigla nome={instituicao.nome} ispb={instituicao.ispb} />}
            titulo={instituicao.nome}
            subtitulo={descricao(instituicao)}
            acoes={
              <Dropdown
                trigger={["click"]}
                menu={{
                  items: [
                    { key: "editar", icon: <EditOutlined />, label: "Editar" },
                    { key: "excluir", icon: <DeleteOutlined />, label: "Excluir", danger: true },
                  ],
                  onClick: ({ key }) =>
                    key === "editar" ? setEdicao(instituicao) : confirmarExclusao(instituicao),
                }}
              >
                <Button
                  type="text"
                  icon={<MoreOutlined />}
                  aria-label={`Ações de ${instituicao.nome}`}
                />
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
        titulo="Instituições"
        descricao="Bancos e instituições onde ficam suas contas."
        acoes={
          <Button
            type="primary"
            size="large"
            icon={<PlusOutlined />}
            onClick={() => setEdicao(null)}
          >
            Nova instituição
          </Button>
        }
      />
      {conteudo()}
      {edicao !== undefined && (
        <InstituicaoModal instituicao={edicao} onFechar={() => setEdicao(undefined)} />
      )}
    </>
  );
}
