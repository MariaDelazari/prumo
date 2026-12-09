import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import type { Instituicao } from "@prumo/shared";
import { App, Button, Flex, Popconfirm, Table, Tag, Typography } from "antd";
import { useState } from "react";
import { useExcluirInstituicao, useInstituicoes } from "./api.ts";
import { InstituicaoModal } from "./InstituicaoModal.tsx";

/** undefined: modal fechado; null: nova instituição; objeto: edição. */
type Edicao = Instituicao | null | undefined;

export function InstituicoesPage() {
  const { data: instituicoes, isPending, isError } = useInstituicoes();
  const excluir = useExcluirInstituicao();
  const { message } = App.useApp();
  const [edicao, setEdicao] = useState<Edicao>(undefined);

  function confirmarExclusao(id: string) {
    return excluir.mutateAsync(id).then(
      () => message.success("Instituição excluída."),
      (erro: Error) => message.error(erro.message),
    );
  }

  return (
    <>
      <Flex justify="space-between" align="center" gap={16} wrap>
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Instituições
          </Typography.Title>
          <Typography.Text type="secondary">
            Bancos e instituições onde ficam suas contas.
          </Typography.Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setEdicao(null)}>
          Nova instituição
        </Button>
      </Flex>

      <Table<Instituicao>
        rowKey="id"
        style={{ marginTop: 24 }}
        loading={isPending}
        dataSource={instituicoes}
        pagination={false}
        locale={{
          emptyText: isError
            ? "Não foi possível carregar as instituições."
            : "Nenhuma instituição cadastrada ainda.",
        }}
        columns={[
          { title: "Nome", dataIndex: "nome" },
          {
            title: "Situação",
            dataIndex: "ativa",
            width: 120,
            render: (ativa: boolean) =>
              ativa ? <Tag color="green">Ativa</Tag> : <Tag>Inativa</Tag>,
          },
          {
            key: "acoes",
            width: 100,
            align: "right",
            render: (_, instituicao) => (
              <Flex justify="end" gap={4}>
                <Button
                  type="text"
                  icon={<EditOutlined />}
                  aria-label={`Editar ${instituicao.nome}`}
                  onClick={() => setEdicao(instituicao)}
                />
                <Popconfirm
                  title="Excluir instituição?"
                  description="Se ela estiver em uso, desative em vez de excluir."
                  okText="Excluir"
                  cancelText="Cancelar"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => confirmarExclusao(instituicao.id)}
                >
                  <Button
                    type="text"
                    danger
                    icon={<DeleteOutlined />}
                    aria-label={`Excluir ${instituicao.nome}`}
                  />
                </Popconfirm>
              </Flex>
            ),
          },
        ]}
      />

      {edicao !== undefined && (
        <InstituicaoModal instituicao={edicao} onFechar={() => setEdicao(undefined)} />
      )}
    </>
  );
}
