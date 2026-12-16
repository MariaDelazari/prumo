import {
  type Categoria,
  CLASSIFICACOES_LANCAMENTO,
  ehEmprestimo,
  type NaturezaLancamento,
  NOMES_CLASSIFICACAO_LANCAMENTO,
} from "@prumo/shared";
import { App, Button, Form, Input, type RefSelectProps, Segmented, Select } from "antd";
import { useRef, useState } from "react";
import { normalizar } from "../../components/TabelaCadastro.tsx";
import { useAcesso } from "../auth/permissoes.ts";
import { useCategorias, useSalvarCategoria } from "../categorias/api.ts";
import { usePessoas } from "../pessoas/api.ts";
import estilos from "./formulario.module.css";

/** Categorias ativas do tipo, com as subcategorias logo abaixo da principal ("Casa › Luz"). */
function opcoesCategoria(categorias: Categoria[], tipo: NaturezaLancamento, atual?: string | null) {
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

/**
 * O que aparece quando a busca não acha categoria: por que não achou (ex.: ela é do outro
 * tipo) e um atalho para criar ali mesmo, já escolhida no lançamento.
 */
function CategoriaNaoEncontrada(props: {
  texto: string;
  tipo: "despesa" | "receita";
  categorias: Categoria[];
  aoCriar: (categoria: Categoria) => void;
}) {
  const { texto, tipo, categorias, aoCriar } = props;
  const podeCriar = useAcesso()("categorias", "criar");
  const salvar = useSalvarCategoria();
  const { message } = App.useApp();
  const nome = texto.trim();
  const outroTipo = tipo === "despesa" ? "receita" : "despesa";
  const doOutroTipo = categorias.find(
    (c) => c.tipo === outroTipo && !c.paiId && normalizar(c.nome) === normalizar(nome),
  );
  const plural = tipo === "despesa" ? "despesas" : "receitas";

  async function criar() {
    try {
      const nova = await salvar.mutateAsync({
        dados: {
          nome,
          tipo,
          paiId: null,
          // Mesmo ícone e cor da homônima do outro tipo (ex.: Alimentação), se houver.
          icone: doOutroTipo?.icone ?? "outros",
          cor: doOutroTipo?.cor ?? "cinza",
          ativa: true,
        },
      });
      message.success(`Categoria "${nova.nome}" criada em ${plural}.`);
      aoCriar(nova);
    } catch (erro) {
      message.error((erro as Error).message);
    }
  }

  return (
    <div className={estilos.semCategoria}>
      <span>
        {!nome
          ? `Nenhuma categoria de ${tipo} cadastrada.`
          : doOutroTipo
            ? `"${doOutroTipo.nome}" é uma categoria de ${outroTipo}. Aqui aparecem as de ${tipo}.`
            : `Nenhuma categoria de ${tipo} com "${nome}".`}
      </span>
      {podeCriar && nome && (
        <Button
          type="link"
          size="small"
          loading={salvar.isPending}
          // Clicar no botão não pode fechar a lista antes de criar.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => void criar()}
        >
          + Criar "{nome}" em {plural}
        </Button>
      )}
    </div>
  );
}

/**
 * Categoria, pessoa, classificação e observação: iguais na criação e na edição.
 * Empréstimo não tem categoria nem classificação, e a pessoa é obrigatória.
 */
export function CamposCabecalho({
  natureza,
  atual,
}: {
  natureza: NaturezaLancamento;
  /** Na edição: a categoria e a pessoa atuais continuam na lista mesmo se desativadas. */
  atual?: { categoriaId: string | null; pessoaId: string | null };
}) {
  const { data: categorias } = useCategorias();
  const { data: pessoas } = usePessoas();
  const emprestimo = ehEmprestimo(natureza);
  const form = Form.useFormInstance();
  const [textoCategoria, setTextoCategoria] = useState("");
  const campoCategoria = useRef<RefSelectProps>(null);

  const pessoa = (
    <Form.Item
      label={emprestimo ? "Com quem" : natureza === "despesa" ? "Para quem" : "De quem"}
      name="pessoaId"
    >
      <Select
        allowClear={!emprestimo}
        showSearch
        optionFilterProp="label"
        placeholder={emprestimo ? "Selecione a pessoa" : "Opcional"}
        options={pessoas
          ?.filter((p) => p.ativa || p.id === atual?.pessoaId)
          .map((p) => ({ value: p.id, label: p.nome }))}
      />
    </Form.Item>
  );

  return (
    <>
      {emprestimo ? (
        pessoa
      ) : (
        <>
          <div className={estilos.linha}>
            <Form.Item label="Categoria" name="categoriaId">
              <Select
                ref={campoCategoria}
                showSearch
                optionFilterProp="label"
                placeholder="Selecione a categoria"
                options={opcoesCategoria(categorias ?? [], natureza, atual?.categoriaId)}
                onSearch={setTextoCategoria}
                onChange={() => setTextoCategoria("")}
                notFoundContent={
                  <CategoriaNaoEncontrada
                    texto={textoCategoria}
                    tipo={natureza === "receita" ? "receita" : "despesa"}
                    categorias={categorias ?? []}
                    aoCriar={(nova) => {
                      form.setFieldValue("categoriaId", nova.id);
                      setTextoCategoria("");
                      // Fecha a lista: a categoria nova aparece escolhida no campo.
                      campoCategoria.current?.blur();
                    }}
                  />
                }
              />
            </Form.Item>
            {pessoa}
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
        </>
      )}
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
