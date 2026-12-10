import {
  type Categoria,
  CLASSIFICACOES_LANCAMENTO,
  type NaturezaLancamento,
  NOMES_CLASSIFICACAO_LANCAMENTO,
} from "@prumo/shared";
import { Form, Input, Segmented, Select } from "antd";
import { useCategorias } from "../categorias/api.ts";
import { usePessoas } from "../pessoas/api.ts";
import estilos from "./formulario.module.css";

/** Categorias ativas do tipo, com as subcategorias logo abaixo da principal ("Casa › Luz"). */
function opcoesCategoria(categorias: Categoria[], tipo: NaturezaLancamento, atual?: string) {
  const usaveis = categorias.filter((c) => c.tipo === tipo && (c.ativa || c.id === atual));
  return usaveis
    .filter((c) => !c.paiId)
    .flatMap((principal) => [
      { value: principal.id, label: principal.nome },
      ...usaveis
        .filter((s) => s.paiId === principal.id)
        .map((s) => ({ value: s.id, label: `${principal.nome} › ${s.nome}` })),
    ]);
}

/** Descrição, categoria, pessoa, classificação e observação: iguais na criação e na edição. */
export function CamposCabecalho({
  natureza,
  atual,
}: {
  natureza: NaturezaLancamento;
  /** Na edição: a categoria e a pessoa atuais continuam na lista mesmo se desativadas. */
  atual?: { categoriaId: string; pessoaId: string | null };
}) {
  const { data: categorias } = useCategorias();
  const { data: pessoas } = usePessoas();

  return (
    <>
      <div className={estilos.linha}>
        <Form.Item label="Categoria" name="categoriaId">
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Selecione a categoria"
            options={opcoesCategoria(categorias ?? [], natureza, atual?.categoriaId)}
          />
        </Form.Item>
        <Form.Item label={natureza === "despesa" ? "Para quem" : "De quem"} name="pessoaId">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Opcional"
            options={pessoas
              ?.filter((p) => p.ativa || p.id === atual?.pessoaId)
              .map((p) => ({ value: p.id, label: p.nome }))}
          />
        </Form.Item>
      </div>
      <Form.Item
        label="Classificação"
        name="classificacao"
        extra="Fixa se repete todo mês com valor parecido (aluguel); variável muda (mercado)."
      >
        <Segmented
          options={CLASSIFICACOES_LANCAMENTO.map((c) => ({
            value: c,
            label: NOMES_CLASSIFICACAO_LANCAMENTO[c],
          }))}
        />
      </Form.Item>
      <Form.Item label="Observação" name="observacao">
        <Input.TextArea
          maxLength={1000}
          autoSize={{ minRows: 2, maxRows: 6 }}
          placeholder="Opcional"
        />
      </Form.Item>
    </>
  );
}
