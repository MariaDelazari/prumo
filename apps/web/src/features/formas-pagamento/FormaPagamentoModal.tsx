import {
  type FormaPagamento,
  type FormaPagamentoInput,
  formaPagamentoSchema,
  NOMES_TIPO_FORMA_PAGAMENTO,
} from "@prumo/shared";
import { App, Form, Input, Modal, Select, Switch } from "antd";
import { validarFormulario } from "../../lib/formulario.ts";
import { useContas } from "../contas/api.ts";
import { useSalvarFormaPagamento } from "./api.ts";
import { SeletorTipoFormaPagamento } from "./tipos.tsx";

interface Props {
  /** Forma em edição; null para cadastrar uma nova. */
  forma: FormaPagamento | null;
  onFechar: () => void;
}

const NOVA: FormaPagamentoInput = { nome: "", tipo: "pix", contaId: null, ativa: true };

export function FormaPagamentoModal({ forma, onFechar }: Props) {
  const [form] = Form.useForm<FormaPagamentoInput>();
  const tipo = Form.useWatch("tipo", form);
  const salvar = useSalvarFormaPagamento();
  const { data: contas = [] } = useContas();
  const { message } = App.useApp();

  // Só contas ativas, mais a atual da forma (que pode ter sido desativada depois).
  const opcoesConta = contas
    .filter((c) => c.ativa || c.id === forma?.contaId)
    .map((c) => ({ value: c.id, label: c.nome }));

  function enviar(valores: FormaPagamentoInput) {
    // Campo limpo ou escondido (crédito) chega como undefined; a API espera null.
    const dados = validarFormulario(form, formaPagamentoSchema, {
      ...valores,
      contaId: valores.contaId ?? null,
      ativa: valores.ativa ?? true,
    });
    if (!dados) return;
    salvar.mutate(
      { id: forma?.id, dados },
      {
        onSuccess: () => {
          message.success(
            forma ? "Forma de pagamento atualizada." : "Forma de pagamento cadastrada.",
          );
          onFechar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Modal
      open
      title={forma ? "Editar forma de pagamento" : "Nova forma de pagamento"}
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
        style={{ marginTop: 20 }}
        initialValues={forma ?? NOVA}
        onFinish={enviar}
        onValuesChange={(mudou: Partial<FormaPagamentoInput>) => {
          if (!mudou.tipo) return;
          // Crédito vai para a fatura do cartão, não sai de uma conta.
          if (mudou.tipo === "credito") form.setFieldValue("contaId", null);
          // Sem nome ainda, sugere o do tipo escolhido.
          if (!form.getFieldValue("nome")) {
            form.setFieldValue("nome", NOMES_TIPO_FORMA_PAGAMENTO[mudou.tipo]);
          }
        }}
      >
        <Form.Item label="Tipo" name="tipo">
          <SeletorTipoFormaPagamento />
        </Form.Item>

        <Form.Item label="Nome" name="nome">
          <Input maxLength={60} placeholder="Ex.: PIX Nubank, Débito Itaú" />
        </Form.Item>

        {tipo !== "credito" && (
          <Form.Item
            label="Conta padrão"
            name="contaId"
            extra="Já vem escolhida ao lançar; dá para trocar em cada lançamento."
          >
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Nenhuma"
              options={opcoesConta}
              notFoundContent="Nenhuma conta cadastrada."
            />
          </Form.Item>
        )}

        {/* Toda forma nova nasce ativa; desativar só faz sentido depois. */}
        {forma && (
          <Form.Item
            name="ativa"
            valuePropName="checked"
            label="Forma de pagamento ativa"
            extra="Formas inativas não aparecem ao lançar, mas continuam no histórico."
          >
            <Switch />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}
