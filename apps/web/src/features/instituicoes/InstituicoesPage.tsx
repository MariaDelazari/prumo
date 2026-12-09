import { DeleteOutlined, EditOutlined, MoreOutlined, PlusOutlined } from "@ant-design/icons";
import type { Instituicao } from "@prumo/shared";
import { App, Button, Dropdown, Empty, Result, Skeleton } from "antd";
import { useState } from "react";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { Sigla } from "../../components/Sigla.tsx";
import { useExcluirInstituicao, useInstituicoes } from "./api.ts";
import { InstituicaoModal } from "./InstituicaoModal.tsx";
import estilos from "./InstituicoesPage.module.css";

/** undefined: modal fechado; null: nova instituição; objeto: edição. */
type Edicao = Instituicao | null | undefined;

/** Ex.: "5 instituições · 4 ativas". */
function resumo(instituicoes: Instituicao[] | undefined): string | null {
  if (!instituicoes?.length) return null;
  const total = instituicoes.length;
  const ativas = instituicoes.filter((i) => i.ativa).length;
  return `${total} ${total === 1 ? "instituição" : "instituições"} · ${ativas} ${ativas === 1 ? "ativa" : "ativas"}`;
}

export function InstituicoesPage() {
  const { data: instituicoes, isPending, isError, refetch } = useInstituicoes();
  const excluir = useExcluirInstituicao();
  const { message, modal } = App.useApp();
  const [edicao, setEdicao] = useState<Edicao>(undefined);

  function confirmarExclusao(instituicao: Instituicao) {
    modal.confirm({
      title: `Excluir ${instituicao.nome}?`,
      content: "Se ela já estiver em uso, desative em vez de excluir.",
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

  const botaoNova = (
    <Button type="primary" icon={<PlusOutlined />} onClick={() => setEdicao(null)}>
      Nova instituição
    </Button>
  );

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
        >
          {botaoNova}
        </Empty>
      );
    }
    return (
      <div className={estilos.grade}>
        {instituicoes.map((instituicao) => (
          <article
            key={instituicao.id}
            className={`${estilos.cartao} ${instituicao.ativa ? "" : estilos.inativa}`}
          >
            <div className={estilos.topo}>
              <Sigla nome={instituicao.nome} />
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
                  size="small"
                  icon={<MoreOutlined />}
                  aria-label={`Ações de ${instituicao.nome}`}
                />
              </Dropdown>
            </div>
            <strong className={estilos.nome}>{instituicao.nome}</strong>
            <span className={estilos.situacao}>
              <span className={estilos.ponto} />
              {instituicao.ativa ? "Ativa" : "Inativa"}
            </span>
          </article>
        ))}
      </div>
    );
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Instituições"
        descricao={resumo(instituicoes) ?? "Bancos e instituições onde ficam suas contas."}
        acoes={instituicoes?.length ? botaoNova : undefined}
      />
      {conteudo()}
      {edicao !== undefined && (
        <InstituicaoModal instituicao={edicao} onFechar={() => setEdicao(undefined)} />
      )}
    </>
  );
}
