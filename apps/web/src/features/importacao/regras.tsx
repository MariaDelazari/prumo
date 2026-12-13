import {
  type RegraImportacao,
  type RegraImportacaoInput,
  regraImportacaoSchema,
} from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { App, Button, Form, Input, Select } from "antd";
import { ArrowRight, Trash2, Wand2 } from "lucide-react";
import { useEffect } from "react";
import { BotaoIcone } from "../../components/TabelaCadastro.tsx";
import { api } from "../../lib/http.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { useCategorias } from "../categorias/api.ts";
import estilos from "./ImportarExtratoPage.module.css";

const CHAVE = ["regras-importacao"];

export function useRegras() {
  return useQuery({ queryKey: CHAVE, queryFn: () => api<RegraImportacao[]>("/importacao/regras") });
}

/** "Mercado › Padaria" e o tipo, para escolher e para mostrar. */
export function useNomeCategoria() {
  const { data: categorias = [] } = useCategorias();
  return (id: string | undefined | null) => {
    const c = categorias.find((x) => x.id === id);
    const mae = c?.paiId && categorias.find((m) => m.id === c.paiId);
    return c ? (mae ? `${mae.nome} › ${c.nome}` : c.nome) : "";
  };
}

/**
 * As regras automáticas: "se a descrição contém X, a categoria é Y". Valem na próxima leitura
 * do extrato. `pedido` preenche o formulário (atalho de uma linha da tabela).
 */
export function RegrasImportacao(props: {
  pedido: { texto: string; categoriaId?: string } | null;
  aoMudar: () => void;
}) {
  const { data: regras = [] } = useRegras();
  const { data: categorias = [] } = useCategorias();
  const nomeCategoria = useNomeCategoria();
  const queryClient = useQueryClient();
  const { message } = App.useApp();
  const [form] = Form.useForm<RegraImportacaoInput>();
  const atualizar = async () => {
    await queryClient.invalidateQueries({ queryKey: CHAVE });
    props.aoMudar();
  };
  const salvar = useMutation({
    mutationFn: (dados: RegraImportacaoInput) =>
      api<RegraImportacao>("/importacao/regras", { method: "POST", corpo: dados }),
    onSuccess: async () => {
      form.resetFields();
      message.success("Regra salva. Ela já vale para este extrato.");
      await atualizar();
    },
    onError: (erro) => message.error(erro.message),
  });
  const excluir = useMutation({
    mutationFn: (id: string) => api<void>(`/importacao/regras/${id}`, { method: "DELETE" }),
    onSuccess: atualizar,
    onError: (erro) => message.error(erro.message),
  });

  // Atalho de uma linha: o texto (e a categoria escolhida) já chegam preenchidos.
  useEffect(() => {
    if (props.pedido) form.setFieldsValue(props.pedido);
  }, [props.pedido, form]);

  return (
    <section className={estilos.regras}>
      <header>
        <Wand2 aria-hidden />
        <div>
          <strong>Regras automáticas</strong>
          <p>
            Se a descrição do extrato contém o texto, a categoria já vem escolhida. Ex.: "uber" →
            Transporte.
          </p>
        </div>
      </header>
      {regras.length > 0 && (
        <ul>
          {regras.map((r) => (
            <li key={r.id}>
              <code>{r.texto}</code>
              <ArrowRight aria-hidden />
              <span>{nomeCategoria(r.categoriaId)}</span>
              <BotaoIcone
                dica="Excluir regra"
                perigo
                icone={<Trash2 aria-hidden />}
                onClick={() => excluir.mutate(r.id)}
              />
            </li>
          ))}
        </ul>
      )}
      <Form<RegraImportacaoInput>
        form={form}
        layout="inline"
        className={estilos.novaRegra}
        onFinish={(valores) => {
          const dados = validarFormulario(form, regraImportacaoSchema, valores);
          // Vai o texto como foi digitado: a API normaliza.
          if (dados) salvar.mutate(valores);
        }}
      >
        <Form.Item name="texto">
          <Input placeholder="Se contém..." maxLength={60} />
        </Form.Item>
        <Form.Item name="categoriaId">
          <Select
            aria-label="Categoria da regra"
            showSearch
            optionFilterProp="label"
            placeholder="a categoria é..."
            popupMatchSelectWidth={false}
            options={categorias
              .filter((c) => c.ativa)
              .map((c) => ({
                value: c.id,
                label: `${nomeCategoria(c.id)} (${c.tipo === "despesa" ? "despesa" : "receita"})`,
              }))
              .sort((a, b) => a.label.localeCompare(b.label))}
          />
        </Form.Item>
        <Button htmlType="submit" loading={salvar.isPending}>
          Adicionar regra
        </Button>
      </Form>
    </section>
  );
}
