import {
  FREQUENCIAS_RECORRENCIA,
  limiteDeGeracao,
  NATUREZAS_RESULTADO,
  type NaturezaLancamento,
  NOMES_FREQUENCIA_RECORRENCIA,
  NOMES_NATUREZA_LANCAMENTO,
  ocorrencias,
  type Recorrencia,
  recorrenciaEdicaoSchema,
  type RecorrenciaInput,
  recorrenciaSchema,
} from "@prumo/shared";
import { App, Form, Input, InputNumber, Segmented, Select, Switch } from "antd";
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
import { OPCOES_DIA_SEMANA, OPCOES_MES, quandoRepete } from "./descricao.ts";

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
  const frequencia = valores?.frequencia ?? recorrencia?.frequencia ?? "mensal";

  // Próximas datas, para conferir antes de salvar.
  const regra = recorrencia ?? valores;
  const proximas =
    regra?.dia && regra.inicio && (regra.frequencia !== "anual" || regra.mes)
      ? ocorrencias(
          {
            frequencia: regra.frequencia,
            intervalo: regra.intervalo ?? 1,
            dia: regra.dia,
            mes: regra.mes ?? null,
            inicio: regra.inicio > hoje() ? regra.inicio : hoje(),
            fim: valores?.fim || null,
          },
          limiteDeGeracao(hoje()),
        ).slice(0, 3)
      : [];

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
      frequencia: v.frequencia,
      dia: v.dia,
      intervalo: v.frequencia === "anual" ? 1 : (v.intervalo ?? 1),
      mes: v.frequencia === "anual" ? (v.mes ?? null) : null,
      inicio: v.inicio,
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
        // Dia do mês e dia da semana não se misturam: ao trocar, sugere o de hoje.
        if (mudou.frequencia) {
          const hojeData = new Date(`${hoje()}T12:00:00`);
          form.setFieldsValue({
            dia: mudou.frequencia === "semanal" ? hojeData.getDay() || 7 : hojeData.getDate(),
            intervalo: 1,
          });
        }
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
          <>
            <Form.Item name="frequencia">
              <Segmented
                options={FREQUENCIAS_RECORRENCIA.map((f) => ({
                  value: f,
                  label: NOMES_FREQUENCIA_RECORRENCIA[f],
                }))}
              />
            </Form.Item>
            <div className={estilos.linhaTres}>
              {frequencia === "anual" ? (
                <Form.Item label="Mês" name="mes">
                  <Select options={OPCOES_MES} placeholder="Selecione" />
                </Form.Item>
              ) : (
                <Form.Item
                  label="A cada"
                  name="intervalo"
                  extra={
                    frequencia === "semanal" ? "Semanas. 2 = quinzenal." : "Meses. 3 = trimestral."
                  }
                >
                  <InputNumber min={1} max={12} precision={0} style={{ width: "100%" }} />
                </Form.Item>
              )}
              {frequencia === "semanal" ? (
                <Form.Item label="Dia da semana" name="dia">
                  <Select options={OPCOES_DIA_SEMANA} placeholder="Selecione" />
                </Form.Item>
              ) : (
                <Form.Item
                  label="Dia do vencimento"
                  name="dia"
                  extra="Dia 31 vira o último dia nos meses mais curtos."
                >
                  <InputNumber min={1} max={31} precision={0} style={{ width: "100%" }} />
                </Form.Item>
              )}
              <Form.Item label="A partir de" name="inicio">
                <Input type="date" />
              </Form.Item>
            </div>
          </>
        )}
        <Form.Item
          label="Até quando"
          name="fim"
          extra="Opcional. Ao encerrar, as próximas ainda não pagas são canceladas."
        >
          <Input type="date" />
        </Form.Item>
        {proximas.length > 0 && (
          <p className={estilos.nota}>Próximas: {proximas.map(formatarData).join(", ")}</p>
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
