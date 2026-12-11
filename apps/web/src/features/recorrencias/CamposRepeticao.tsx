import {
  FREQUENCIAS_RECORRENCIA,
  type FrequenciaRecorrencia,
  limiteDeGeracao,
  NOMES_FREQUENCIA_RECORRENCIA,
  ocorrencias,
} from "@prumo/shared";
import { Form, type FormInstance, Input, InputNumber, Segmented, Select } from "antd";
import { formatarData, hoje } from "../../lib/formatos.ts";
import estilos from "../lancamentos/formulario.module.css";
import { OPCOES_DIA_SEMANA, OPCOES_MES } from "./descricao.ts";

export interface ValoresRepeticao {
  frequencia: FrequenciaRecorrencia;
  intervalo?: number | null;
  dia: number;
  mes?: number | null;
  inicio: string;
  fim?: string | null;
}

/** Valores iniciais: todo mês, no dia de hoje, a partir de hoje. */
export const REPETICAO_INICIAL: ValoresRepeticao = {
  frequencia: "mensal",
  intervalo: 1,
  dia: Number(hoje().slice(8, 10)),
  mes: null,
  inicio: hoje(),
  fim: null,
};

/** Dia do mês e dia da semana não se misturam: ao trocar a frequência, sugere o de hoje. */
export function aoMudarFrequencia(form: FormInstance, frequencia: FrequenciaRecorrencia) {
  const hojeData = new Date(`${hoje()}T12:00:00`);
  form.setFieldsValue({
    dia: frequencia === "semanal" ? hojeData.getDay() || 7 : hojeData.getDate(),
    intervalo: 1,
  });
}

/** Os campos da repetição para o schema: na anual, intervalo 1 e o mês; nas outras, sem mês. */
export function dadosRepeticao(v: ValoresRepeticao) {
  return {
    frequencia: v.frequencia,
    dia: v.dia,
    intervalo: v.frequencia === "anual" ? 1 : (v.intervalo ?? 1),
    mes: v.frequencia === "anual" ? (v.mes ?? null) : null,
    inicio: v.inicio,
    fim: v.fim || null,
  };
}

/** Frequência, dia, início e fim, com as próximas datas para conferir. */
export function CamposRepeticao({ valores }: { valores?: Partial<ValoresRepeticao> }) {
  const frequencia = valores?.frequencia ?? "mensal";
  const proximas =
    valores?.dia && valores.inicio && (frequencia !== "anual" || valores.mes)
      ? ocorrencias(
          {
            frequencia,
            intervalo: valores.intervalo ?? 1,
            dia: valores.dia,
            mes: valores.mes ?? null,
            inicio: valores.inicio > hoje() ? valores.inicio : hoje(),
            fim: valores.fim || null,
          },
          limiteDeGeracao(hoje()),
        ).slice(0, 3)
      : [];

  return (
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
            extra={frequencia === "semanal" ? "Semanas. 2 = quinzenal." : "Meses. 3 = trimestral."}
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
    </>
  );
}
