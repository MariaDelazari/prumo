import type { Capa, FUNDOS_CAPA } from "@prumo/shared";
import type { CSSProperties } from "react";

type Fundo = (typeof FUNDOS_CAPA)[number];

/** Cada fundo pronto da capa: o nome na tela e o degradê. */
export const FUNDOS: Record<Fundo, { nome: string; css: string }> = {
  esmeralda: {
    nome: "Esmeralda",
    css: "radial-gradient(circle at 15% 20%, #6ee7b766, transparent 50%), linear-gradient(135deg, #047857, #10b981 60%, #34d399)",
  },
  oceano: {
    nome: "Oceano",
    css: "radial-gradient(circle at 80% 10%, #7dd3fc66, transparent 50%), linear-gradient(135deg, #1e3a8a, #0284c7 55%, #22d3ee)",
  },
  aurora: {
    nome: "Aurora",
    css: "radial-gradient(circle at 20% 80%, #34d39977, transparent 45%), radial-gradient(circle at 80% 20%, #a78bfa88, transparent 50%), linear-gradient(135deg, #0f172a, #312e81)",
  },
  por_do_sol: {
    nome: "Pôr do sol",
    css: "radial-gradient(circle at 75% 25%, #fde68a88, transparent 45%), linear-gradient(135deg, #be123c, #f97316 60%, #fbbf24)",
  },
  lavanda: {
    nome: "Lavanda",
    css: "radial-gradient(circle at 20% 30%, #f5d0fe88, transparent 50%), linear-gradient(135deg, #7c3aed, #c084fc 60%, #f0abfc)",
  },
  floresta: {
    nome: "Floresta",
    css: "radial-gradient(circle at 80% 80%, #bef26466, transparent 45%), linear-gradient(135deg, #14532d, #15803d 55%, #65a30d)",
  },
  areia: {
    nome: "Areia",
    css: "radial-gradient(circle at 20% 20%, #fff7ed, transparent 55%), linear-gradient(135deg, #d6b48a, #e7cba4 55%, #f5e6d3)",
  },
  noite: {
    nome: "Noite",
    css: "radial-gradient(circle at 70% 30%, #6366f155, transparent 45%), linear-gradient(135deg, #020617, #1e293b 60%, #334155)",
  },
};

export const enderecoDaCapa = (usuarioId: string, versao: number) =>
  `/api/auth/capas/${usuarioId}?v=${versao}`;

/** O fundo da capa: a imagem enviada, o degradê escolhido ou, sem escolha, o esmeralda. */
export function estiloDaCapa(usuario: { id: string; capa: Capa | null }): CSSProperties {
  const capa = usuario.capa;
  if (capa?.tipo === "imagem") {
    return {
      background: `center / cover no-repeat url("${enderecoDaCapa(usuario.id, capa.versao)}")`,
    };
  }
  return { background: FUNDOS[capa?.fundo ?? "esmeralda"].css };
}
