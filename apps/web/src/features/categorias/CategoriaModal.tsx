import {
  type Categoria,
  type CategoriaInput,
  categoriaSchema,
  NOMES_TIPO_CATEGORIA,
  TIPOS_CATEGORIA,
} from "@prumo/shared";
import { App, Form, Input, Modal, Segmented, Select, Switch } from "antd";
import { validarFormulario } from "../../lib/formulario.ts";
import { useCategorias, useSalvarCategoria } from "./api.ts";

interface Props {
  /** Categoria em edição, ou os valores iniciais de uma nova (ex.: já dentro de uma mãe). */
  categoria: Categoria | CategoriaInput;
  onFechar: () => void;
}

export function CategoriaModal({ categoria, onFechar }: Props) {
  const [form] = Form.useForm<CategoriaInput>();
  const tipo = Form.useWatch("tipo", form);
  const salvar = useSalvarCategoria();
  const { data: categorias = [] } = useCategorias();
  const { message } = App.useApp();

  const id = "id" in categoria ? categoria.id : undefined;
  // Quem já tem subcategorias continua principal e não muda de tipo (só há dois níveis).
  const temFilhas = categorias.some((c) => id && c.paiId === id);

  // Mães possíveis: principais, ativas (ou a atual) e do mesmo tipo, menos ela mesma.
  const opcoesMae = categorias
    .filter((c) => !c.paiId && c.id !== id && c.tipo === tipo)
    .filter((c) => c.ativa || c.id === categoria.paiId)
    .map((c) => ({ value: c.id, label: c.nome }));

  function enviar(valores: CategoriaInput) {
    const dados = validarFormulario(form, categoriaSchema, {
      ...valores,
      paiId: valores.paiId ?? null,
      ativa: valores.ativa ?? true,
    });
    if (!dados) return;
    salvar.mutate(
      { id, dados },
      {
        onSuccess: () => {
          message.success(id ? "Categoria atualizada." : "Categoria cadastrada.");
          onFechar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Modal
      open
      title={id ? "Editar categoria" : "Nova categoria"}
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
        initialValues={categoria}
        onFinish={enviar}
        // A mãe precisa ser do mesmo tipo: ao trocar o tipo, a escolha é desfeita.
        onValuesChange={(mudou: Partial<CategoriaInput>) => {
          if (mudou.tipo) form.setFieldValue("paiId", null);
        }}
      >
        <Form.Item
          label="Tipo"
          name="tipo"
          extra={temFilhas ? "Para trocar o tipo, mova as subcategorias antes." : undefined}
        >
          <Segmented
            block
            disabled={temFilhas}
            options={TIPOS_CATEGORIA.map((t) => ({ value: t, label: NOMES_TIPO_CATEGORIA[t] }))}
          />
        </Form.Item>

        <Form.Item label="Nome" name="nome">
          <Input maxLength={60} placeholder="Ex.: Alimentação, Mercado, Salário" />
        </Form.Item>

        {!temFilhas && (
          <Form.Item
            label="Dentro de"
            name="paiId"
            extra="Escolha uma categoria para esta virar subcategoria dela."
          >
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Nenhuma (categoria principal)"
              options={opcoesMae}
            />
          </Form.Item>
        )}

        {/* Toda categoria nova nasce ativa; desativar só faz sentido depois. */}
        {id && (
          <Form.Item
            name="ativa"
            valuePropName="checked"
            label="Categoria ativa"
            extra="Categorias inativas não aparecem ao lançar, mas continuam no histórico."
          >
            <Switch />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}
