import { Select } from "antd";
import { formatarReais } from "../../lib/formatos.ts";
import { useContas } from "./api.ts";
import estilos from "./SeletorConta.module.css";

interface Props {
  value?: string;
  onChange?: (id: string) => void;
}

/** Contas ativas, cada uma com o saldo atual ao lado (para ver de onde dá para tirar). */
export function SeletorConta(props: Props) {
  const { data: contas } = useContas();
  return (
    <Select
      {...props}
      showSearch
      optionFilterProp="label"
      placeholder="Selecione a conta"
      options={contas
        ?.filter((c) => c.ativa)
        .map((c) => ({ value: c.id, label: c.nome, saldo: c.saldoAtual }))}
      optionRender={(opcao) => (
        <div className={estilos.opcao}>
          <span>{opcao.label}</span>
          <small>{formatarReais(opcao.data.saldo)}</small>
        </div>
      )}
    />
  );
}
