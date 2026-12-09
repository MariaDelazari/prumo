import {
  type Conta,
  type ContaInput,
  contaSchema,
  NOMES_TIPO_CONTA,
  TIPOS_CONTA,
} from "@prumo/shared";
import { App, Form, Input, Modal, Select, Switch } from "antd";
import { CampoDinheiro } from "../../components/CampoDinheiro.tsx";
import { hoje } from "../../lib/formatos.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { useInstituicoes } from "../instituicoes/api.ts";
import { useSalvarConta } from "./api.ts";

interface Props {
  /** Conta em edição; null para cadastrar uma nova. */
  conta: Conta | null;
  onFechar: () => void;
}

const OPCOES_TIPO = TIPOS_CONTA.map((tipo) => ({ value: tipo, label: NOMES_TIPO_CONTA[tipo] }));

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

  // Só instituições ativas, mais a atual da conta (que pode ter sido desativada depois).
  const opcoesInstituicao = instituicoes
    .filter((i) => i.ativa || i.id === conta?.instituicaoId)
    .map((i) => ({ value: i.id, label: i.nome }));

  function enviar(valores: ContaInput) {
    // Campo limpo ou escondido (carteira) chega como undefined; a API espera null.
    const dados = validarFormulario(form, contaSchema, {
      ...valores,
      instituicaoId: valores.instituicaoId ?? null,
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
    <Modal
      open
      title={conta ? "Editar conta" : "Nova conta"}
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
        initialValues={conta ?? NOVA}
        onFinish={enviar}
        // Carteira não pertence a banco: ao escolher esse tipo, a instituição é limpa.
        onValuesChange={(mudou: Partial<ContaInput>) => {
          if (mudou.tipo === "carteira") form.setFieldValue("instituicaoId", null);
        }}
      >
        <Form.Item label="Nome" name="nome">
          <Input autoFocus maxLength={100} placeholder="Ex.: Nubank, Carteira, Poupança Caixa" />
        </Form.Item>
        <Form.Item label="Tipo" name="tipo">
          <Select options={OPCOES_TIPO} />
        </Form.Item>
        {tipo !== "carteira" && (
          <Form.Item label="Instituição" name="instituicaoId">
            <Select
              allowClear
              options={opcoesInstituicao}
              placeholder="Selecione"
              notFoundContent="Cadastre a instituição antes, na tela Instituições."
            />
          </Form.Item>
        )}
        <Form.Item
          label="Saldo inicial"
          name="saldoInicial"
          extra="Quanto havia na conta na data abaixo. Pode ser negativo (cheque especial)."
        >
          <CampoDinheiro />
        </Form.Item>
        <Form.Item label="Data do saldo inicial" name="dataSaldoInicial">
          <Input type="date" />
        </Form.Item>
        <Form.Item label="Ativa" name="ativa" valuePropName="checked">
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
}
