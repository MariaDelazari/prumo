import { CAMPOS_LOG, NOMES_ACAO, NOMES_ENTIDADE } from "@prumo/shared";
import type { ReactNode } from "react";
import { formatarData, formatarReais } from "../../lib/formatos.ts";
import estilos from "./logs.module.css";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATA = /^\d{4}-\d{2}-\d{2}$/;

/** Campos que a pessoa digita: aparecem exatamente como foram gravados. */
const TEXTO_LIVRE = new Set([
  "nome",
  "descricao",
  "apelido",
  "observacao",
  "motivo",
  "motivoAnulacao",
  "justificativa",
  "email",
  "logradouro",
  "complemento",
  "bairro",
  "cidade",
]);

/** "dataSaldoInicial" → "Data saldo inicial", para campos sem nome cadastrado. */
export function nomeDoCampo(campo: string): string {
  const conhecido = CAMPOS_LOG[campo]?.nome;
  if (conhecido) return conhecido;
  const texto = campo
    .replace(/([A-Z])/g, " $1")
    .replace(/_/g, " ")
    .toLowerCase();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** "Maria editou conta": a ação e o tipo do registro, como frase curta. */
export function frase(acao: string, entidade: string): string {
  const feito = NOMES_ACAO[acao] ?? acao;
  // Nos acessos (entrar, sair, trocar a senha) a ação já diz tudo.
  if (entidade === "sessao") return feito;
  return `${feito} ${(NOMES_ENTIDADE[entidade] ?? entidade).toLowerCase()}`;
}

export const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "medium" });

/**
 * Um valor gravado, legível: reais, datas, sim/não, o nome no lugar do id e listas
 * (como as parcelas) item a item.
 */
export function Valor(props: { campo: string; valor: unknown; nomes: Record<string, string> }) {
  const { campo, valor, nomes } = props;
  return <>{formatar(campo, valor, nomes, 0)}</>;
}

function formatar(
  campo: string,
  valor: unknown,
  nomes: Record<string, string>,
  fundo: number,
): ReactNode {
  if (valor === null || valor === undefined || valor === "") {
    return <span className={estilos.vazio}>—</span>;
  }
  if (typeof valor === "boolean") return valor ? "Sim" : "Não";
  const tipo = CAMPOS_LOG[campo]?.tipo;
  if (typeof valor === "number") return tipo === "reais" ? formatarReais(valor) : String(valor);
  if (typeof valor === "string") {
    // Id sem nome conhecido (excluído ou de algo sem nome): só o começo, para conferir.
    if (UUID.test(valor)) {
      return nomes[valor] ?? <code className={estilos.vazio}>#{valor.slice(0, 8)}</code>;
    }
    if (DATA.test(valor)) return formatarData(valor);
    // Situações e tipos gravados como "a_vencer" viram "A vencer" (texto digitado fica como está).
    if (!TEXTO_LIVRE.has(campo) && /^[a-z_]+$/.test(valor)) {
      const texto = valor.replace(/_/g, " ");
      return texto.charAt(0).toUpperCase() + texto.slice(1);
    }
    return valor;
  }
  if (Array.isArray(valor)) {
    if (!valor.length) return <span className={estilos.vazio}>nenhum</span>;
    if (valor.every((v) => typeof v !== "object" || v === null)) {
      return valor.map((v, i) => (
        <span key={i}>
          {i > 0 && ", "}
          {formatar(campo, v, nomes, fundo + 1)}
        </span>
      ));
    }
    return (
      <ol className={estilos.lista}>
        {valor.map((v, i) => (
          <li key={i}>{formatar(campo, v, nomes, fundo + 1)}</li>
        ))}
      </ol>
    );
  }
  if (typeof valor === "object" && fundo < 3) {
    return (
      <dl className={estilos.objeto}>
        {Object.entries(valor)
          // O id de um item da lista (ex.: de cada parcela) não diz nada a quem lê.
          .filter(([k, v]) => k !== "id" && v !== null)
          .map(([k, v]) => (
            <div key={k}>
              <dt>{nomeDoCampo(k)}</dt>
              <dd>{formatar(k, v, nomes, fundo + 1)}</dd>
            </div>
          ))}
      </dl>
    );
  }
  return JSON.stringify(valor);
}
