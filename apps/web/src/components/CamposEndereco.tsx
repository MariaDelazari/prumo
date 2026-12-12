import { type Endereco, UFS } from "@prumo/shared";
import { Form, Input, Select } from "antd";
import estilos from "./PerfilPage.module.css";

/** "90010000" → "90010-000". */
export const formatarCep = (texto: string | null | undefined) => {
  const d = (texto ?? "").replace(/\D/g, "").slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
};

/** Valores iniciais do formulário (campos vazios em vez de null). */
export const enderecoInicial = (e: Endereco | null | undefined) => ({
  cep: formatarCep(e?.cep),
  logradouro: e?.logradouro ?? "",
  numero: e?.numero ?? "",
  complemento: e?.complemento ?? "",
  bairro: e?.bairro ?? "",
  cidade: e?.cidade ?? "",
  uf: e?.uf ?? undefined,
});

/** CEP, rua, número, complemento, bairro, cidade e estado, em `endereco.*` do formulário. */
export function CamposEndereco() {
  return (
    <div className={estilos.endereco}>
      <Form.Item
        label="CEP"
        name={["endereco", "cep"]}
        normalize={(valor: string) => formatarCep(valor)}
        className={estilos.cep}
      >
        <Input inputMode="numeric" placeholder="00000-000" autoComplete="postal-code" />
      </Form.Item>
      <Form.Item label="Rua" name={["endereco", "logradouro"]} className={estilos.rua}>
        <Input maxLength={150} autoComplete="address-line1" />
      </Form.Item>
      <Form.Item label="Número" name={["endereco", "numero"]}>
        <Input maxLength={20} />
      </Form.Item>
      <Form.Item label="Complemento" name={["endereco", "complemento"]}>
        <Input maxLength={80} placeholder="Apto, bloco..." autoComplete="address-line2" />
      </Form.Item>
      <Form.Item label="Bairro" name={["endereco", "bairro"]}>
        <Input maxLength={80} />
      </Form.Item>
      <Form.Item label="Cidade" name={["endereco", "cidade"]} className={estilos.cidade}>
        <Input maxLength={80} autoComplete="address-level2" />
      </Form.Item>
      <Form.Item label="Estado" name={["endereco", "uf"]}>
        <Select
          allowClear
          showSearch
          placeholder="UF"
          options={UFS.map((uf) => ({ value: uf, label: uf }))}
        />
      </Form.Item>
    </div>
  );
}
