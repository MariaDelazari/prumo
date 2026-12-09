import { type Instituicao, type InstituicaoInput, instituicaoSchema } from "@prumo/shared";
import { App, Form, Input, Modal, Switch } from "antd";
import { validarFormulario } from "../../lib/formulario.ts";
import { useSalvarInstituicao } from "./api.ts";

interface Props {
  /** Instituição em edição; null para cadastrar uma nova. */
  instituicao: Instituicao | null;
  onFechar: () => void;
}

export function InstituicaoModal({ instituicao, onFechar }: Props) {
  const [form] = Form.useForm<InstituicaoInput>();
  const salvar = useSalvarInstituicao();
  const { message } = App.useApp();

  function enviar(valores: InstituicaoInput) {
    const dados = validarFormulario(form, instituicaoSchema, valores);
    if (!dados) return;
    salvar.mutate(
      { id: instituicao?.id, dados },
      {
        onSuccess: () => {
          message.success(instituicao ? "Instituição atualizada." : "Instituição cadastrada.");
          onFechar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Modal
      open
      title={instituicao ? "Editar instituição" : "Nova instituição"}
      okText="Salvar"
      cancelText="Cancelar"
      confirmLoading={salvar.isPending}
      onOk={() => form.submit()}
      onCancel={onFechar}
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        style={{ marginTop: 20 }}
        initialValues={instituicao ?? { nome: "", ativa: true }}
        onFinish={enviar}
      >
        <Form.Item label="Nome" name="nome">
          <Input autoFocus maxLength={100} placeholder="Ex.: Nubank, Itaú, Caixa" />
        </Form.Item>
        <Form.Item
          label="Ativa"
          name="ativa"
          valuePropName="checked"
          extra="Instituições inativas continuam no histórico, mas não aparecem em novos cadastros."
        >
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
}
