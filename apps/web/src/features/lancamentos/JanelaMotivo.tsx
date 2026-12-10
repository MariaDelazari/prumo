import { Button, Form, Input, Modal } from "antd";
import { useState } from "react";

interface Props {
  /** Enquanto houver um pedido, a janela fica aberta. */
  pedido: { titulo: string; explicacao: string; botao: string } | null;
  /** Recebe o motivo e uma chave anti-duplicação nova a cada abertura. */
  aoConfirmar: (motivo: string, chave: string) => Promise<unknown>;
  aoFechar: () => void;
}

/** Confirmação que exige um motivo: estornar e cancelar ficam registrados no histórico. */
export function JanelaMotivo({ pedido, aoConfirmar, aoFechar }: Props) {
  return (
    <Modal open={!!pedido} destroyOnHidden title={pedido?.titulo} onCancel={aoFechar} footer={null}>
      {pedido && (
        <Formulario
          explicacao={pedido.explicacao}
          botao={pedido.botao}
          aoConfirmar={aoConfirmar}
          aoFechar={aoFechar}
        />
      )}
    </Modal>
  );
}

function Formulario(props: Omit<Props, "pedido"> & { explicacao: string; botao: string }) {
  const [chave] = useState(() => crypto.randomUUID());
  const [enviando, setEnviando] = useState(false);

  async function enviar({ motivo }: { motivo: string }) {
    setEnviando(true);
    try {
      await props.aoConfirmar(motivo.trim(), chave);
      props.aoFechar();
    } catch {
      // O aviso do erro já foi mostrado por quem chamou; a janela continua aberta.
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Form layout="vertical" requiredMark={false} onFinish={enviar} style={{ marginTop: 12 }}>
      <p>{props.explicacao}</p>
      <Form.Item
        label="Motivo"
        name="motivo"
        rules={[{ required: true, min: 3, whitespace: true, message: "Explique o motivo." }]}
      >
        <Input.TextArea autoFocus maxLength={500} autoSize={{ minRows: 2, maxRows: 5 }} />
      </Form.Item>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
        <Button onClick={props.aoFechar}>Voltar</Button>
        <Button danger type="primary" htmlType="submit" loading={enviando}>
          {props.botao}
        </Button>
      </div>
    </Form>
  );
}
