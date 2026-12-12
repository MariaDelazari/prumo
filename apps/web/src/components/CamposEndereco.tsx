import { type Endereco, type EnderecoDoCep, UFS } from "@prumo/shared";
import { App, Button, Form, Input, Select } from "antd";
import { Search } from "lucide-react";
import { useState } from "react";
import { api } from "../lib/http.ts";
import estilos from "./CamposEndereco.module.css";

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
  const form = Form.useFormInstance();
  const { message } = App.useApp();
  const [buscando, setBuscando] = useState(false);

  /** Busca o CEP (ViaCEP, pela nossa API) e preenche rua, bairro, cidade e estado. */
  async function buscarCep() {
    const digitos = String(form.getFieldValue(["endereco", "cep"]) ?? "").replace(/\D/g, "");
    if (digitos.length !== 8) {
      message.warning("Digite o CEP com 8 números.");
      return;
    }
    setBuscando(true);
    try {
      const achado = await api<EnderecoDoCep>(`/consultas/cep/${digitos}`);
      // Só preenche o que veio: número e complemento ficam como estão.
      form.setFieldsValue({
        endereco: {
          ...(achado.logradouro && { logradouro: achado.logradouro }),
          ...(achado.bairro && { bairro: achado.bairro }),
          ...(achado.cidade && { cidade: achado.cidade }),
          ...(achado.uf && { uf: achado.uf }),
        },
      });
    } catch (erro) {
      message.error((erro as Error).message);
    } finally {
      setBuscando(false);
    }
  }

  return (
    <div className={estilos.endereco}>
      <Form.Item label="CEP" className={estilos.cep}>
        <div className={estilos.buscaCep}>
          <Form.Item
            name={["endereco", "cep"]}
            normalize={(valor: string) => formatarCep(valor)}
            noStyle
          >
            <Input
              inputMode="numeric"
              placeholder="00000-000"
              autoComplete="postal-code"
              onPressEnter={(e) => {
                e.preventDefault();
                void buscarCep();
              }}
            />
          </Form.Item>
          <Button icon={<Search aria-hidden />} loading={buscando} onClick={() => void buscarCep()}>
            Buscar
          </Button>
        </div>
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
