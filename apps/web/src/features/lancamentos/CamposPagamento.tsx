import type { NaturezaLancamento } from "@prumo/shared";
import { Form, Select } from "antd";
import { useContas } from "../contas/api.ts";
import { useFormasPagamento } from "../formas-pagamento/api.ts";
import estilos from "./formulario.module.css";

/**
 * Conta e forma de pagamento de uma baixa, dentro de um <Form>. Só aparecem as ativas e,
 * nas formas, as liberadas para pagar (ou receber). Crédito fica para a fase dos cartões.
 * Ao escolher uma forma ligada a uma conta, a conta vem junto.
 */
export function CamposPagamento({ natureza }: { natureza: NaturezaLancamento }) {
  const form = Form.useFormInstance();
  const { data: contas } = useContas();
  const { data: formas } = useFormasPagamento();
  const uso = natureza === "despesa" ? "pagamentos" : "recebimentos";
  const disponiveis = formas?.filter(
    (f) => f.ativa && f.tipo !== "credito" && (f.uso === uso || f.uso === "ambos"),
  );

  return (
    <div className={estilos.linha}>
      <Form.Item
        label={natureza === "despesa" ? "Saiu de qual conta" : "Entrou em qual conta"}
        name="contaId"
      >
        <Select
          showSearch
          optionFilterProp="label"
          placeholder="Selecione a conta"
          options={contas?.filter((c) => c.ativa).map((c) => ({ value: c.id, label: c.nome }))}
        />
      </Form.Item>
      <Form.Item label="Forma de pagamento" name="formaPagamentoId">
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Opcional"
          options={disponiveis?.map((f) => ({ value: f.id, label: f.nome }))}
          onChange={(id?: string) => {
            const contaId = disponiveis?.find((f) => f.id === id)?.contaId;
            if (contaId) form.setFieldValue("contaId", contaId);
          }}
        />
      </Form.Item>
    </div>
  );
}
