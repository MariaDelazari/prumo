import { centavosSchema, dataSchema } from "./dinheiro.ts";
import { CORES_CATEGORIA, ICONES_CATEGORIA } from "./categorias.ts";
import type { UsuarioResumo } from "./usuarios.ts";
import { z } from "./zod.ts";

/**
 * Meta: uma reserva virtual (ex.: viagem, reserva de emergência). Guardar ou retirar só
 * registra o progresso; o dinheiro continua nas contas, sem transferência.
 */
export const metaSchema = z
  .object({
    nome: z.string().trim().min(1, "Informe o nome.").max(80),
    valorAlvo: centavosSchema.min(1, "O valor precisa ser maior que zero."),
    prazo: dataSchema.nullable(),
    icone: z.enum(ICONES_CATEGORIA, "Escolha um ícone.").default("dinheiro"),
    cor: z.enum(CORES_CATEGORIA, "Escolha uma cor.").default("verde"),
    motivo: z
      .string()
      .trim()
      .max(200)
      .nullish()
      .transform((t) => t || null),
    ativa: z.boolean(),
  })
  .strict();

export const TIPOS_MOVIMENTO_META = ["aporte", "retirada"] as const;
export type TipoMovimentoMeta = (typeof TIPOS_MOVIMENTO_META)[number];

export const movimentoMetaSchema = z
  .object({
    tipo: z.enum(TIPOS_MOVIMENTO_META),
    valor: centavosSchema.min(1, "O valor precisa ser maior que zero."),
    data: dataSchema,
    observacao: z
      .string()
      .trim()
      .max(200)
      .nullable()
      .transform((t) => t || null),
  })
  .strict();

export type MetaInput = z.output<typeof metaSchema>;
export type MetaDados = z.input<typeof metaSchema>;
export type MovimentoMetaInput = z.input<typeof movimentoMetaSchema>;

/** Com quem a caixinha é compartilhada (substitui a lista inteira). */
export const compartilharMetaSchema = z
  .object({ usuarioIds: z.array(z.uuid("Selecione um usuário.")).max(20) })
  .strict();

/** A meta de quem está na caixinha compartilhada; null tira a parte da pessoa. */
export const minhaParteSchema = z
  .object({ valorAlvo: centavosSchema.min(1, "O valor precisa ser maior que zero.").nullable() })
  .strict();

export interface MovimentoMeta {
  id: string;
  tipo: TipoMovimentoMeta;
  valor: number;
  data: string;
  observacao: string | null;
  /** Quem guardou ou retirou. */
  autor: UsuarioResumo;
}

export interface Meta extends MetaInput {
  id: string;
  /** Aportes menos retiradas. */
  guardado: number;
  movimentos: MovimentoMeta[];
  dono: UsuarioResumo;
  /** Só o dono edita, exclui e compartilha; quem participa vê, guarda e retira. */
  souDono: boolean;
  participantes: UsuarioResumo[];
  /** A meta de cada pessoa; com partes, `valorAlvo` é a soma delas. */
  partes: { pessoa: UsuarioResumo; valorAlvo: number }[];
}

/** Marcos do caminho até o alvo, para comemorar cada um. */
export const MARCOS_META = [25, 50, 75, 100] as const;

/** "AAAA-MM" como número de meses, para somar e comparar. */
const indice = (mes: string) => Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5, 7)) - 1;

/** "AAAA-MM" somado de `n` meses. */
function mesMais(mes: string, n: number): string {
  const total = indice(mes) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

const mesesEntre = (de: string, ate: string) => indice(ate) - indice(de);

const liquido = (m: Pick<MovimentoMeta, "tipo" | "valor">) =>
  m.tipo === "aporte" ? m.valor : -m.valor;

export interface ProgressoMeta {
  /** 0 a 100. */
  percentual: number;
  falta: number;
  /** Último marco alcançado (25, 50, 75 ou 100), ou null. */
  marco: (typeof MARCOS_META)[number] | null;
  guardadoNoMes: number;
  /** Meses seguidos guardando (o mês atual só conta depois de guardar nele). */
  sequencia: number;
  /** Média guardada por mês nos últimos 3 meses (contando o atual). */
  ritmo: number;
  /** No ritmo atual, quando chega lá ("AAAA-MM"); null se já chegou ou se não está guardando. */
  previsao: string | null;
  /** Com prazo: quanto guardar por mês, a partir deste, para chegar a tempo. */
  necessarioPorMes: number | null;
  /** Quanto cada pessoa guardou (líquido), do maior para o menor. */
  porPessoa: { pessoa: UsuarioResumo; total: number }[];
  /** Dia em que a caixinha passou de cada marco pela primeira vez. */
  datasMarcos: Partial<Record<(typeof MARCOS_META)[number], string>>;
}

/** O que incentiva a guardar: marcos, sequência de meses, ritmo e previsão de chegada. */
export function progressoMeta(
  meta: Pick<Meta, "valorAlvo" | "prazo" | "guardado" | "movimentos">,
  hoje: string,
): ProgressoMeta {
  const mesAtual = hoje.slice(0, 7);
  const falta = Math.max(0, meta.valorAlvo - meta.guardado);
  const percentual = Math.min(100, Math.floor((meta.guardado / meta.valorAlvo) * 100));
  const marco = [...MARCOS_META].reverse().find((m) => percentual >= m) ?? null;

  const porMes = new Map<string, number>();
  for (const m of meta.movimentos) {
    const mes = m.data.slice(0, 7);
    porMes.set(mes, (porMes.get(mes) ?? 0) + liquido(m));
  }
  const guardadoNoMes = porMes.get(mesAtual) ?? 0;

  // O mês atual ainda pode receber; a sequência só quebra num mês já fechado sem guardar.
  let sequencia = 0;
  let mes = guardadoNoMes > 0 ? mesAtual : mesMais(mesAtual, -1);
  while ((porMes.get(mes) ?? 0) > 0) {
    sequencia++;
    mes = mesMais(mes, -1);
  }

  const ultimos3 = [0, -1, -2].reduce((s, n) => s + (porMes.get(mesMais(mesAtual, n)) ?? 0), 0);
  const ritmo = Math.max(0, Math.round(ultimos3 / 3));
  const previsao = falta > 0 && ritmo > 0 ? mesMais(mesAtual, Math.ceil(falta / ritmo)) : null;

  const necessarioPorMes =
    meta.prazo && falta > 0
      ? Math.ceil(falta / Math.max(1, mesesEntre(mesAtual, meta.prazo.slice(0, 7)) + 1))
      : null;

  const pessoas = new Map<string, { pessoa: UsuarioResumo; total: number }>();
  for (const m of meta.movimentos) {
    const atual = pessoas.get(m.autor.id) ?? { pessoa: m.autor, total: 0 };
    atual.total += liquido(m);
    pessoas.set(m.autor.id, atual);
  }
  const porPessoa = [...pessoas.values()].sort((a, b) => b.total - a.total);

  const datasMarcos: ProgressoMeta["datasMarcos"] = {};
  let acumulado = 0;
  for (const m of [...meta.movimentos].sort((a, b) => a.data.localeCompare(b.data))) {
    acumulado += liquido(m);
    for (const marco of MARCOS_META) {
      if (!datasMarcos[marco] && acumulado * 100 >= meta.valorAlvo * marco)
        datasMarcos[marco] = m.data;
    }
  }

  return {
    percentual,
    falta,
    marco,
    guardadoNoMes,
    sequencia,
    ritmo,
    previsao,
    necessarioPorMes,
    porPessoa,
    datasMarcos,
  };
}

/** Mês a mês (os últimos `meses`, até o atual): o que entrou de líquido e o total guardado. */
export function evolucaoMeta(
  meta: Pick<Meta, "movimentos">,
  hoje: string,
  meses = 12,
): { mes: string; liquido: number; acumulado: number }[] {
  const inicio = mesMais(hoje.slice(0, 7), -(meses - 1));
  const ordenados = [...meta.movimentos].sort((a, b) => a.data.localeCompare(b.data));
  // O que foi guardado antes da janela já entra no acumulado do primeiro mês.
  let acumulado = ordenados
    .filter((m) => m.data.slice(0, 7) < inicio)
    .reduce((s, m) => s + liquido(m), 0);
  return Array.from({ length: meses }, (_, i) => {
    const mes = mesMais(inicio, i);
    const doMes = ordenados
      .filter((m) => m.data.slice(0, 7) === mes)
      .reduce((s, m) => s + liquido(m), 0);
    acumulado += doMes;
    return { mes, liquido: doMes, acumulado };
  });
}
