import {
  type BaixaInput,
  baixaSchema,
  type Lancamento,
  type NaturezaLancamento,
  pagamentoSai,
} from "@prumo/shared";
import { App, Button, Form, Input, Modal } from "antd";
import { useState } from "react";
import { CampoDinheiro } from "../../components/CampoDinheiro.tsx";
import { formatarReais, hoje } from "../../lib/formatos.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { useBaixar } from "./api.ts";
import { CamposPagamento } from "./CamposPagamento.tsx";
import estilos from "./formulario.module.css";
import { acaoBaixa } from "./situacao.tsx";

export interface AlvoBaixa {
  parcelaId: string;
  natureza: NaturezaLancamento;
  titulo: string;
  /** Quanto ainda falta pagar ou receber, em centavos. */
  falta: number;
}

interface Props {
  alvo: AlvoBaixa | null;
  aoFechar: () => void;
  /** Recebe o lançamento já atualizado (com a versão nova). */
  aoConcluir?: (lancamento: Lancamento) => void;
}

/** Pagar ou receber uma parcela, no todo ou em parte. */
export function JanelaBaixa({ alvo, aoFechar, aoConcluir }: Props) {
  return (
    <Modal
      open={!!alvo}
      destroyOnHidden
      title={alvo && `${acaoBaixa(alvo.natureza)} ${alvo.titulo}`}
      onCancel={aoFechar}
      footer={[
        <Button key="cancelar" onClick={aoFechar}>
          Cancelar
        </Button>,
        <Button key="salvar" type="primary" htmlType="submit" form="form-baixa">
          {alvo && acaoBaixa(alvo.natureza)}
        </Button>,
      ]}
    >
      {/* Montado a cada abertura: a chave anti-duplicação é nova para cada pagamento. */}
      {alvo && (
        <Formulario
          key={alvo.parcelaId}
          alvo={alvo}
          aoSalvar={(lancamento) => {
            aoConcluir?.(lancamento);
            aoFechar();
          }}
        />
      )}
    </Modal>
  );
}

interface FormularioProps {
  alvo: AlvoBaixa;
  aoSalvar: (lancamento: Lancamento) => void;
}

function Formulario({ alvo, aoSalvar }: FormularioProps) {
  const [form] = Form.useForm<BaixaInput>();
  const [chave] = useState(() => crypto.randomUUID());
  const baixar = useBaixar();
  const { message } = App.useApp();

  function enviar(valores: BaixaInput) {
    const dados = validarFormulario(form, baixaSchema, {
      ...valores,
      formaPagamentoId: valores.formaPagamentoId ?? null,
    });
    if (!dados) return;
    baixar.mutate(
      { chave, parcelaId: alvo.parcelaId, dados },
      {
        onSuccess: (lancamento) => {
          message.success(
            pagamentoSai(alvo.natureza) ? "Pagamento registrado." : "Recebimento registrado.",
          );
          aoSalvar(lancamento);
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Form
      id="form-baixa"
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={{ valor: alvo.falta, data: hoje(), formaPagamentoId: null }}
      onFinish={enviar}
      style={{ marginTop: 16 }}
    >
      <div className={estilos.linha}>
        <Form.Item
          label="Valor"
          name="valor"
          extra={`Falta ${formatarReais(alvo.falta)}. Pode ser só uma parte.`}
        >
          <CampoDinheiro />
        </Form.Item>
        <Form.Item label="Data" name="data">
          <Input type="date" />
        </Form.Item>
      </div>
      <CamposPagamento saida={pagamentoSai(alvo.natureza)} />
    </Form>
  );
}
