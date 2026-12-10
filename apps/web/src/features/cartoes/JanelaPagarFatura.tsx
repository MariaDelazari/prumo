import { type PagamentoFaturaInput, pagamentoFaturaSchema } from "@prumo/shared";
import { App, Button, Form, Input, Modal } from "antd";
import { useState } from "react";
import { CampoDinheiro } from "../../components/CampoDinheiro.tsx";
import { formatarReais, hoje } from "../../lib/formatos.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { SeletorConta } from "../contas/SeletorConta.tsx";
import estilos from "../lancamentos/formulario.module.css";
import { usePagarFatura } from "./api.ts";

export interface AlvoFatura {
  faturaId: string;
  titulo: string;
  /** Quanto falta pagar, em centavos. */
  falta: number;
  /** Conta que costuma pagar este cartão. */
  contaId: string | null;
}

/** Pagar a fatura toda ou uma parte; o resto continua nela (e, depois, passa para a próxima). */
export function JanelaPagarFatura({
  alvo,
  aoFechar,
}: {
  alvo: AlvoFatura | null;
  aoFechar: () => void;
}) {
  return (
    <Modal
      open={!!alvo}
      destroyOnHidden
      title={alvo && `Pagar ${alvo.titulo}`}
      onCancel={aoFechar}
      footer={[
        <Button key="cancelar" onClick={aoFechar}>
          Cancelar
        </Button>,
        <Button key="pagar" type="primary" htmlType="submit" form="form-pagar-fatura">
          Pagar
        </Button>,
      ]}
    >
      {/* Montado a cada abertura: a chave anti-duplicação é nova para cada pagamento. */}
      {alvo && <Formulario key={alvo.faturaId} alvo={alvo} aoSalvar={aoFechar} />}
    </Modal>
  );
}

function Formulario({ alvo, aoSalvar }: { alvo: AlvoFatura; aoSalvar: () => void }) {
  const [form] = Form.useForm<PagamentoFaturaInput>();
  const [chave] = useState(() => crypto.randomUUID());
  const pagar = usePagarFatura();
  const { message } = App.useApp();

  function enviar(valores: PagamentoFaturaInput) {
    const dados = validarFormulario(form, pagamentoFaturaSchema, valores);
    if (!dados) return;
    pagar.mutate(
      { chave, faturaId: alvo.faturaId, dados },
      {
        onSuccess: () => {
          message.success("Pagamento da fatura registrado.");
          aoSalvar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Form
      id="form-pagar-fatura"
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={{ valor: alvo.falta, data: hoje(), contaId: alvo.contaId ?? undefined }}
      onFinish={enviar}
      style={{ marginTop: 16 }}
    >
      <div className={estilos.linha}>
        <Form.Item
          label="Valor"
          name="valor"
          extra={`Total a pagar: ${formatarReais(alvo.falta)}. Pode ser só uma parte.`}
        >
          <CampoDinheiro />
        </Form.Item>
        <Form.Item label="Data" name="data">
          <Input type="date" />
        </Form.Item>
      </div>
      <Form.Item label="Saiu de qual conta" name="contaId">
        <SeletorConta />
      </Form.Item>
    </Form>
  );
}
