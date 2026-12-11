import { lancamentoSchema, type NaturezaResultado } from "@prumo/shared";
import { App, Button, Form, Input, Modal, Segmented, Select } from "antd";
import { useState } from "react";
import { CampoDinheiro } from "../../components/CampoDinheiro.tsx";
import { hoje } from "../../lib/formatos.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { useCategorias } from "../categorias/api.ts";
import { SeletorConta } from "../contas/SeletorConta.tsx";
import { useContas } from "../contas/api.ts";
import { useCriarLancamento } from "./api.ts";
import estilos from "./formulario.module.css";

interface Valores {
  natureza: NaturezaResultado;
  valor: number | null;
  descricao: string;
  categoriaId?: string;
  contaId?: string;
  data: string;
}

/**
 * "Gastei R$ 40 no mercado": despesa ou receita de uma vez só, já paga, numa janela curta.
 * Para parcelar, cartão ou empréstimo, o Novo lançamento completo.
 */
export function LancamentoRapido({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  return (
    <Modal
      open={aberto}
      destroyOnHidden
      title="Lançamento rápido"
      onCancel={aoFechar}
      footer={[
        <Button key="cancelar" onClick={aoFechar}>
          Cancelar
        </Button>,
        <Button key="salvar" type="primary" htmlType="submit" form="form-lancamento-rapido">
          Lançar
        </Button>,
      ]}
    >
      {/* Montado a cada abertura: a chave anti-duplicação é nova a cada lançamento. */}
      {aberto && <Formulario aoSalvar={aoFechar} />}
    </Modal>
  );
}

function Formulario({ aoSalvar }: { aoSalvar: () => void }) {
  const [form] = Form.useForm<Valores>();
  const [chave] = useState(() => crypto.randomUUID());
  const criar = useCriarLancamento();
  const { data: categorias } = useCategorias();
  const { data: contas } = useContas();
  const { message } = App.useApp();
  const natureza = Form.useWatch("natureza", form) ?? "despesa";
  const ativas = contas?.filter((c) => c.ativa) ?? [];

  function enviar(v: Valores) {
    const dados = validarFormulario(
      form,
      lancamentoSchema,
      {
        natureza: v.natureza,
        descricao: v.descricao,
        data: v.data,
        categoriaId: v.categoriaId,
        pessoaId: null,
        classificacao: "variavel",
        observacao: null,
        parcelas: [{ vencimento: v.data, valor: v.valor ?? 0 }],
        pagamento: { contaId: v.contaId, formaPagamentoId: null, data: v.data },
      },
      (caminho) =>
        caminho[0] === "parcelas"
          ? ["valor"]
          : caminho[0] === "pagamento"
            ? caminho.slice(1)
            : caminho,
    );
    if (!dados) return;
    criar.mutate(
      { chave, dados },
      {
        onSuccess: () => {
          message.success("Lançado.");
          aoSalvar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Form
      id="form-lancamento-rapido"
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={{
        natureza: "despesa",
        valor: null,
        data: hoje(),
        contaId: ativas.length === 1 ? ativas[0]?.id : undefined,
      }}
      onFinish={enviar}
      onValuesChange={(mudou: Partial<Valores>) => {
        if (mudou.natureza) form.setFieldValue("categoriaId", undefined);
      }}
      style={{ marginTop: 16 }}
    >
      <Form.Item name="natureza">
        <Segmented
          block
          options={[
            { value: "despesa", label: "Gastei" },
            { value: "receita", label: "Recebi" },
          ]}
        />
      </Form.Item>
      <div className={estilos.linha}>
        <Form.Item label="Valor" name="valor">
          <CampoDinheiro />
        </Form.Item>
        <Form.Item label="Data" name="data">
          <Input type="date" />
        </Form.Item>
      </div>
      <Form.Item label="Descrição" name="descricao">
        <Input
          maxLength={150}
          placeholder={natureza === "despesa" ? "Ex.: Mercado" : "Ex.: Pix do João"}
        />
      </Form.Item>
      <div className={estilos.linha}>
        <Form.Item label="Categoria" name="categoriaId">
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Selecione"
            options={categorias
              ?.filter((c) => c.ativa && c.tipo === natureza)
              .map((c) => {
                const mae = c.paiId && categorias.find((m) => m.id === c.paiId);
                return { value: c.id, label: mae ? `${mae.nome} › ${c.nome}` : c.nome };
              })
              .sort((a, b) => a.label.localeCompare(b.label))}
          />
        </Form.Item>
        <Form.Item label={natureza === "despesa" ? "Saiu de" : "Entrou em"} name="contaId">
          <SeletorConta />
        </Form.Item>
      </div>
    </Form>
  );
}
