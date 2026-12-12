import { type Endereco, type EnderecoDoCep, UFS } from "@prumo/shared";
import { App, Form, Input, Select } from "antd";
import { CircleAlert, CircleCheck } from "lucide-react";
import { useRef, useState } from "react";
import { api } from "../lib/http.ts";
import { BuscaNoCampo } from "./BuscaNoCampo.tsx";
import estilos from "./CamposEndereco.module.css";

/** Para quem não sabe o CEP: a busca por endereço dos Correios. */
const BUSCA_DOS_CORREIOS = "https://buscacepinter.correios.com.br/app/endereco/index.php";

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
  // O que a última busca achou, para mostrar embaixo do campo.
  const [achado, setAchado] = useState<{ ok: boolean; texto: string } | null>(null);
  // O último CEP buscado: digitar o mesmo de novo não busca outra vez.
  const ultimoBuscado = useRef("");

  /** Completou os 8 números: busca sozinho (o botão continua para buscar de novo). */
  function aoDigitar(valor: string) {
    // O campo guarda só 8 números (o resto é cortado): um 9º digitado não conta.
    const digitos = valor.replace(/\D/g, "").slice(0, 8);
    if (digitos.length < 8) setAchado(null);
    else if (digitos !== ultimoBuscado.current) void buscarCep(digitos);
  }

  /** Busca o CEP (ViaCEP, pela nossa API) e preenche rua, bairro, cidade e estado. */
  async function buscarCep(
    digitos = String(form.getFieldValue(["endereco", "cep"]) ?? "").replace(/\D/g, ""),
  ) {
    if (digitos.length !== 8) {
      message.warning("Digite o CEP com 8 números.");
      return;
    }
    ultimoBuscado.current = digitos;
    setBuscando(true);
    try {
      const resposta = await api<EnderecoDoCep>(`/consultas/cep/${digitos}`);
      // Só preenche o que veio: número e complemento ficam como estão.
      form.setFieldsValue({
        endereco: {
          ...(resposta.logradouro && { logradouro: resposta.logradouro }),
          ...(resposta.bairro && { bairro: resposta.bairro }),
          ...(resposta.cidade && { cidade: resposta.cidade }),
          ...(resposta.uf && { uf: resposta.uf }),
        },
      });
      const lugar = [resposta.logradouro, resposta.bairro].filter(Boolean).join(", ");
      setAchado({
        ok: true,
        texto: [lugar, resposta.cidade && `${resposta.cidade}/${resposta.uf}`]
          .filter(Boolean)
          .join(" · "),
      });
    } catch (erro) {
      setAchado({ ok: false, texto: (erro as Error).message });
    } finally {
      setBuscando(false);
    }
  }

  return (
    <div className={estilos.endereco}>
      <Form.Item
        label="CEP"
        className={estilos.cep}
        extra={
          achado ? (
            <span className={achado.ok ? estilos.achou : estilos.naoAchou}>
              {achado.ok ? <CircleCheck aria-hidden /> : <CircleAlert aria-hidden />}
              {achado.texto}
            </span>
          ) : (
            <a href={BUSCA_DOS_CORREIOS} target="_blank" rel="noreferrer">
              Não sei o meu CEP
            </a>
          )
        }
      >
        <BuscaNoCampo
          buscando={buscando}
          aoBuscar={() => {
            ultimoBuscado.current = "";
            void buscarCep();
          }}
          descricao="Buscar o endereço pelo CEP"
        >
          <Form.Item
            name={["endereco", "cep"]}
            normalize={(valor: string) => formatarCep(valor)}
            noStyle
          >
            <Input
              inputMode="numeric"
              placeholder="00000-000"
              autoComplete="postal-code"
              onChange={(e) => aoDigitar(e.target.value)}
              onPressEnter={(e) => {
                e.preventDefault();
                ultimoBuscado.current = "";
                void buscarCep();
              }}
            />
          </Form.Item>
        </BuscaNoCampo>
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
