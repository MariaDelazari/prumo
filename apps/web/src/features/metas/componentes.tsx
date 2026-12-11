import { MARCOS_META, type Meta, type ProgressoMeta } from "@prumo/shared";
import { ChevronRight, Flame, PiggyBank, Users } from "lucide-react";
import type { CSSProperties } from "react";
import { formatarReais, hoje, nomeMes } from "../../lib/formatos.ts";
import { CORES, IconeCategoriaVisual } from "../categorias/visual.tsx";
import estilos from "./MetasPage.module.css";

export const mesPorExtenso = (mes: string) => nomeMes(mes).toLowerCase();
export const meses = (n: number) => (n === 1 ? "1 mês" : `${n} meses`);

/** A frase que puxa para a próxima etapa: o que falta, o ritmo e quando chega lá. */
export function dica(meta: Meta, p: ProgressoMeta): string {
  if (p.falta === 0) return "Meta alcançada! Parabéns pela constância.";
  if (meta.prazo && meta.prazo < hoje()) {
    return `O prazo passou. Faltam ${formatarReais(p.falta)}: dá para ajustar a data.`;
  }
  if (meta.prazo && p.necessarioPorMes) {
    const ate = mesPorExtenso(meta.prazo.slice(0, 7));
    const ritmo = p.ritmo >= p.necessarioPorMes ? " Você está no ritmo." : "";
    return `Guarde ${formatarReais(p.necessarioPorMes)} por mês até ${ate}.${ritmo}`;
  }
  if (p.previsao) return `No seu ritmo, chega lá em ${mesPorExtenso(p.previsao)}.`;
  return `Faltam ${formatarReais(p.falta)}. Que tal guardar um pouco este mês?`;
}

/** Para o "Guardar": o que falta do mês para seguir no plano (com prazo). */
export function sugestao(p: ProgressoMeta): number | null {
  const falta = (p.necessarioPorMes ?? 0) - p.guardadoNoMes;
  return falta > 0 ? Math.min(falta, p.falta) : null;
}

/** A cor da caixinha vira variável CSS: barra, destaques e fundo seguem a mesma cor. */
export const corDa = (meta: Meta) => ({ "--cor-meta": CORES[meta.cor].forte }) as CSSProperties;

/** "Com Bia" (sua, compartilhada) ou "De Maria" (de outra pessoa, compartilhada com você). */
export function Compartilhamento({ meta }: { meta: Meta }) {
  if (!meta.souDono) {
    return (
      <span className={estilos.compartilhada}>
        <Users aria-hidden /> Compartilhada por {meta.dono.nome}
      </span>
    );
  }
  if (!meta.participantes.length) return null;
  return (
    <span className={estilos.compartilhada}>
      <Users aria-hidden /> Com {meta.participantes.map((p) => p.nome).join(", ")}
    </span>
  );
}

/** Valores e barra, com as marcas de 25, 50 e 75%. */
export function Progresso({ meta, p, grande }: { meta: Meta; p: ProgressoMeta; grande?: boolean }) {
  return (
    <div className={grande ? estilos.progressoGrande : undefined}>
      <div className={estilos.valores}>
        <strong>{formatarReais(meta.guardado)}</strong>
        <span>de {formatarReais(meta.valorAlvo)}</span>
        <b className={estilos.percentual}>{p.percentual}%</b>
      </div>
      <div
        className={estilos.trilho}
        role="progressbar"
        aria-valuenow={p.percentual}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span style={{ width: `${p.percentual}%` }} />
        {MARCOS_META.slice(0, -1).map((m) => (
          <i
            key={m}
            style={{ left: `${m}%` }}
            className={p.percentual >= m ? estilos.passou : ""}
          />
        ))}
      </div>
    </div>
  );
}

/** Pequenas vitórias: meses seguidos guardando e o que já entrou neste mês. */
export function Conquistas({ p }: { p: ProgressoMeta }) {
  if (!p.sequencia && p.guardadoNoMes <= 0) return null;
  return (
    <div className={estilos.conquistas}>
      {p.sequencia > 0 && (
        <span className={estilos.selo}>
          <Flame aria-hidden /> {meses(p.sequencia)} seguidos
        </span>
      )}
      {p.guardadoNoMes > 0 && (
        <span className={estilos.selo}>
          <PiggyBank aria-hidden /> + {formatarReais(p.guardadoNoMes)} este mês
        </span>
      )}
    </div>
  );
}

/** Anel de progresso na cor da caixinha, com o percentual no meio. */
function Anel({ percentual }: { percentual: number }) {
  const raio = 26;
  const volta = 2 * Math.PI * raio;
  return (
    <span className={estilos.anel} aria-label={`${percentual}% da meta`}>
      <svg viewBox="0 0 64 64" aria-hidden>
        <circle cx="32" cy="32" r={raio} className={estilos.anelFundo} />
        <circle
          cx="32"
          cy="32"
          r={raio}
          className={estilos.anelCheio}
          strokeDasharray={volta}
          strokeDashoffset={volta * (1 - percentual / 100)}
        />
      </svg>
      <b>{percentual}%</b>
    </span>
  );
}

/** Bolinhas com a inicial de quem está na caixinha (dono e participantes). */
function Pessoas({ meta }: { meta: Meta }) {
  const todas = [meta.dono, ...meta.participantes];
  if (todas.length < 2) return null;
  return (
    <span className={estilos.avatares} title={todas.map((p) => p.nome).join(", ")}>
      {todas.slice(0, 4).map((p) => (
        <i key={p.id}>{p.nome.charAt(0).toUpperCase()}</i>
      ))}
    </span>
  );
}

/** A caixinha na lista: cor, ícone, quanto tem, o anel até o alvo e as pequenas vitórias. */
export function CartaoMeta(props: { meta: Meta; p: ProgressoMeta; aoAbrir: () => void }) {
  const { meta, p, aoAbrir } = props;
  const prazo = meta.prazo ? `até ${mesPorExtenso(meta.prazo.slice(0, 7))}` : "sem prazo";
  return (
    <button
      type="button"
      className={`${estilos.cartao} ${meta.ativa ? "" : estilos.inativa}`}
      style={corDa(meta)}
      onClick={aoAbrir}
    >
      <header className={estilos.topo}>
        <IconeCategoriaVisual icone={meta.icone} cor={meta.cor} tamanho={40} />
        <div className={estilos.titulo}>
          <h2>{meta.nome}</h2>
          <small>
            {prazo}
            {!meta.souDono && ` · de ${meta.dono.nome}`}
          </small>
        </div>
        <Pessoas meta={meta} />
      </header>

      <div className={estilos.saldo}>
        <div>
          <small>Guardado</small>
          <strong>{formatarReais(meta.guardado)}</strong>
          <span>
            {p.falta > 0 ? `faltam ${formatarReais(p.falta)}` : "meta alcançada!"} · alvo{" "}
            {formatarReais(meta.valorAlvo)}
          </span>
        </div>
        <Anel percentual={p.percentual} />
      </div>

      <Conquistas p={p} />
      <footer className={estilos.rodapeCartao}>
        <span>{dica(meta, p)}</span>
        <ChevronRight className={estilos.seta} />
      </footer>
    </button>
  );
}
