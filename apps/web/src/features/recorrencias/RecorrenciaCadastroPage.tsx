import {
  NATUREZAS_RESULTADO,
  type NaturezaLancamento,
  NOMES_NATUREZA_LANCAMENTO,
  type Recorrencia,
  recorrenciaEdicaoSchema,
  type RecorrenciaInput,
  recorrenciaSchema,
} from "@prumo/shared";
import { App, Form, Input, Segmented, Switch } from "antd";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { CampoDinheiro } from "../../components/CampoDinheiro.tsx";
import { PaginaCadastro } from "../../components/PaginaCadastro.tsx";
import { SecaoFormulario } from "../../components/SecaoFormulario.tsx";
import { formatarData, hoje } from "../../lib/formatos.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { CamposCabecalho } from "../lancamentos/CamposCabecalho.tsx";
import estilos from "../lancamentos/formulario.module.css";
import { useCriarRecorrencia, useEditarRecorrencia, useRecorrencias } from "./api.ts";
import { aoMudarFrequencia, CamposRepeticao, dadosRepeticao } from "./CamposRepeticao.tsx";
import { quandoRepete } from "./descricao.ts";

const LISTA = "/lancamentos?filtro=recorrentes";

export function RecorrenciaCadastroPage() {
  const { id } = useParams();
  const nova = id === "nova";
  const { data: recorrencias, isPending } = useRecorrencias();
  const navigate = useNavigate();
  const recorrencia = recorrencias?.find((r) => r.id === id) ?? null;
  const estado = nova || recorrencia ? "pronto" : isPending ? "carregando" : "nao-encontrado";

  return (
    <PaginaCadastro
      voltar={{ para: LISTA, rotulo: "Lançamentos" }}
      titulo={nova ? "Conta recorrente" : (recorrencia?.descricao ?? "Conta recorrente")}
      formulario="form-recorrencia"
      acao="recorrencias"
      estado={estado}
    >
      {(nova || recorrencia) && (
        <Formulario recorrencia={recorrencia} aoSalvar={() => navigate(LISTA)} />
      )}
    </PaginaCadastro>
  );
}

type Valores = RecorrenciaInput & { ativa?: boolean };

const NOVA: Partial<Valores> = {
  natureza: "despesa",
  descricao: "",
  pessoaId: null,
  classificacao: "fixa",
  observacao: null,
  fim: null,
  frequencia: "mensal",
  dia: Number(hoje().slice(8, 10)),
  intervalo: 1,
  mes: null,
  inicio: hoje(),
};

function Formulario(props: { recorrencia: Recorrencia | null; aoSalvar: () => void }) {
  const { recorrencia, aoSalvar } = props;
  const [form] = Form.useForm<Valores>();
  // Criada quando o formulário abre: clicar duas vezes em Salvar não duplica.
  const [chave] = useState(() => crypto.randomUUID());
  const criar = useCriarRecorrencia();
  const editar = useEditarRecorrencia();
  const { message } = App.useApp();
  const valores = Form.useWatch([], form) as Valores | undefined;
  const natureza: NaturezaLancamento = valores?.natureza ?? recorrencia?.natureza ?? "despesa";

  function enviar(v: Valores) {
    const comuns = {
      descricao: v.descricao,
      categoriaId: v.categoriaId,
      pessoaId: v.pessoaId ?? null,
      classificacao: v.classificacao,
      observacao: v.observacao ?? null,
      valor: v.valor,
      fim: v.fim || null,
    };
    const aviso = {
      onSuccess: () => {
        message.success(recorrencia ? "Recorrência atualizada." : "Recorrência criada.");
        aoSalvar();
      },
      onError: (erro: Error) => message.error(erro.message),
    };
    if (recorrencia) {
      const dados = validarFormulario(form, recorrenciaEdicaoSchema, {
        ...comuns,
        ativa: v.ativa ?? true,
      });
      if (dados) editar.mutate({ id: recorrencia.id, dados }, aviso);
      return;
    }
    const dados = validarFormulario(form, recorrenciaSchema, {
      ...comuns,
      natureza: v.natureza,
      ...dadosRepeticao(v),
    });
    if (dados) criar.mutate({ chave, dados }, aviso);
  }

  return (
    <Form
      id="form-recorrencia"
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={recorrencia ?? NOVA}
      onFinish={enviar}
      onValuesChange={(mudou: Partial<Valores>) => {
        if (mudou.natureza) form.setFieldValue("categoriaId", undefined);
        if (mudou.frequencia) aoMudarFrequencia(form, mudou.frequencia);
      }}
    >
      <SecaoFormulario
        titulo="O que se repete"
        descricao="Aluguel, internet, assinaturas, salário. O Prumo cria cada mês sozinho."
      >
        {!recorrencia && (
          <Form.Item name="natureza">
            <Segmented
              block
              size="large"
              options={NATUREZAS_RESULTADO.map((n) => ({
                value: n,
                label: NOMES_NATUREZA_LANCAMENTO[n],
              }))}
            />
          </Form.Item>
        )}
        <div className={estilos.linha}>
          <Form.Item label="Descrição" name="descricao">
            <Input
              maxLength={150}
              placeholder={natureza === "despesa" ? "Ex.: Internet" : "Ex.: Salário"}
            />
          </Form.Item>
          <Form.Item
            label="Valor"
            name="valor"
            extra="Se muda todo mês (luz, água), use um valor médio e corrija quando a conta chegar."
          >
            <CampoDinheiro />
          </Form.Item>
        </div>
        <CamposCabecalho natureza={natureza} atual={recorrencia ?? undefined} />
      </SecaoFormulario>

      <SecaoFormulario
        titulo="Quando"
        descricao={
          recorrencia
            ? "Frequência, dia e início não mudam. Para isso, encerre esta e crie outra."
            : "O Prumo deixa criados este mês e os próximos 2, para aparecerem em A pagar."
        }
      >
        {recorrencia ? (
          <dl className={estilos.resumo}>
            <div>
              <dt>Repete</dt>
              <dd>{quandoRepete(recorrencia)}</dd>
            </div>
            <div>
              <dt>Desde</dt>
              <dd>{formatarData(recorrencia.inicio)}</dd>
            </div>
          </dl>
        ) : (
          <CamposRepeticao valores={valores} />
        )}
        {recorrencia && (
          <Form.Item
            label="Até quando"
            name="fim"
            extra="Opcional. Ao encerrar, as próximas ainda não pagas são canceladas."
          >
            <Input type="date" />
          </Form.Item>
        )}
      </SecaoFormulario>

      {recorrencia && (
        <SecaoFormulario
          titulo="Situação"
          descricao="Desativada, para de criar novos meses. Os já criados continuam."
        >
          <Form.Item name="ativa" valuePropName="checked" label="Recorrência ativa">
            <Switch />
          </Form.Item>
        </SecaoFormulario>
      )}
    </Form>
  );
}
