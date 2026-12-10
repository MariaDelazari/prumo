import { PlusOutlined } from "@ant-design/icons";
import { type Conta, type ContaInput, contaSchema } from "@prumo/shared";
import { App, Button, Divider, Form, Input, Modal, Select, Switch } from "antd";
import { useState } from "react";
import { CampoDinheiro } from "../../components/CampoDinheiro.tsx";
import { Sigla } from "../../components/Sigla.tsx";
import { hoje } from "../../lib/formatos.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { useInstituicoes } from "../instituicoes/api.ts";
import { InstituicaoModal } from "../instituicoes/InstituicaoModal.tsx";
import { useSalvarConta } from "./api.ts";
import estilos from "./ContaModal.module.css";
import { SeletorTipoConta } from "./tipos.tsx";

interface Props {
  /** Conta em edição; null para cadastrar uma nova. */
  conta: Conta | null;
  onFechar: () => void;
}

const NOVA: ContaInput = {
  nome: "",
  tipo: "corrente",
  instituicaoId: null,
  saldoInicial: 0,
  dataSaldoInicial: hoje(),
  ativa: true,
};

export function ContaModal({ conta, onFechar }: Props) {
  const [form] = Form.useForm<ContaInput>();
  const tipo = Form.useWatch("tipo", form);
  const salvar = useSalvarConta();
  const { data: instituicoes = [] } = useInstituicoes();
  const { message } = App.useApp();
  const [cadastrandoInstituicao, setCadastrandoInstituicao] = useState(false);

  // Só instituições ativas, mais a atual da conta (que pode ter sido desativada depois).
  const opcoesInstituicao = instituicoes
    .filter((i) => i.ativa || i.id === conta?.instituicaoId)
    .map((i) => ({ value: i.id, label: i.nome, ispb: i.ispb }));

  function enviar(valores: ContaInput) {
    // Campo limpo ou escondido (carteira) chega como undefined; a API espera null.
    const dados = validarFormulario(form, contaSchema, {
      ...valores,
      instituicaoId: valores.instituicaoId ?? null,
      ativa: valores.ativa ?? true,
    });
    if (!dados) return;
    salvar.mutate(
      { id: conta?.id, dados },
      {
        onSuccess: () => {
          message.success(conta ? "Conta atualizada." : "Conta cadastrada.");
          onFechar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <>
      <Modal
        open
        title={conta ? "Editar conta" : "Nova conta"}
        okText="Salvar"
        cancelText="Cancelar"
        width={560}
        confirmLoading={salvar.isPending}
        onOk={() => form.submit()}
        onCancel={onFechar}
      >
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          className={estilos.formulario}
          initialValues={conta ?? NOVA}
          onFinish={enviar}
          // Carteira não pertence a banco: ao escolher esse tipo, a instituição é limpa.
          onValuesChange={(mudou: Partial<ContaInput>) => {
            if (mudou.tipo === "carteira") form.setFieldValue("instituicaoId", null);
          }}
        >
          <Form.Item label="Tipo" name="tipo">
            <SeletorTipoConta />
          </Form.Item>

          <Form.Item label="Nome" name="nome">
            <Input maxLength={100} placeholder="Ex.: Nubank, Poupança Caixa, Carteira" />
          </Form.Item>

          {tipo !== "carteira" && (
            <Form.Item label="Instituição" name="instituicaoId">
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Selecione o banco"
                options={opcoesInstituicao}
                optionRender={({ data }) => (
                  <span className={estilos.opcao}>
                    <Sigla nome={data.label} ispb={data.ispb} />
                    {data.label}
                  </span>
                )}
                notFoundContent="Nenhuma instituição cadastrada."
                popupRender={(lista) => (
                  <>
                    {lista}
                    <Divider className={estilos.divisor} />
                    <Button
                      type="text"
                      block
                      icon={<PlusOutlined />}
                      className={estilos.novaInstituicao}
                      onClick={() => setCadastrandoInstituicao(true)}
                    >
                      Nova instituição
                    </Button>
                  </>
                )}
              />
            </Form.Item>
          )}

          <div className={estilos.linha}>
            <Form.Item label="Saldo inicial" name="saldoInicial" extra="Pode ser negativo.">
              <CampoDinheiro />
            </Form.Item>
            <Form.Item label="Em qual data" name="dataSaldoInicial">
              <Input type="date" />
            </Form.Item>
          </div>

          {/* Toda conta nova nasce ativa; desativar só faz sentido depois. */}
          {conta && (
            <Form.Item
              name="ativa"
              valuePropName="checked"
              label="Conta ativa"
              extra="Contas inativas saem do saldo total, mas continuam no histórico."
            >
              <Switch />
            </Form.Item>
          )}
        </Form>
      </Modal>

      {cadastrandoInstituicao && (
        <InstituicaoModal
          instituicao={null}
          onFechar={() => setCadastrandoInstituicao(false)}
          aoSalvar={(nova) => form.setFieldValue("instituicaoId", nova.id)}
        />
      )}
    </>
  );
}
