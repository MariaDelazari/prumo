import { type Avatar, CORES_AVATAR, ICONES_AVATAR } from "@prumo/shared";
import {
  BookOpen,
  Cat,
  Coffee,
  Crown,
  Dog,
  Flower2,
  Gem,
  Heart,
  Leaf,
  Moon,
  Music,
  Plane,
  Rocket,
  Smile,
  Star,
  Sun,
} from "lucide-react";
import type { ReactNode } from "react";
import estilos from "./AvatarUsuario.module.css";

/** Cada cor do avatar vira um degradê (claro → escuro). */
export const DEGRADES: Record<(typeof CORES_AVATAR)[number], [string, string]> = {
  esmeralda: ["#34d399", "#059669"],
  azul: ["#60a5fa", "#2563eb"],
  violeta: ["#a78bfa", "#7c3aed"],
  rosa: ["#f472b6", "#db2777"],
  laranja: ["#fb923c", "#ea580c"],
  ambar: ["#fbbf24", "#d97706"],
  ciano: ["#22d3ee", "#0891b2"],
  grafite: ["#94a3b8", "#475569"],
};

export const ICONES: Record<(typeof ICONES_AVATAR)[number], ReactNode> = {
  sorriso: <Smile />,
  coracao: <Heart />,
  estrela: <Star />,
  sol: <Sun />,
  lua: <Moon />,
  folha: <Leaf />,
  flor: <Flower2 />,
  cafe: <Coffee />,
  musica: <Music />,
  aviao: <Plane />,
  foguete: <Rocket />,
  gato: <Cat />,
  cachorro: <Dog />,
  joia: <Gem />,
  coroa: <Crown />,
  livro: <BookOpen />,
};

/** "Maria Eduarda" → "ME"; "Duda" → "DU". */
export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  const letras = partes.length > 1 ? `${partes[0]![0]}${partes[1]![0]}` : nome.trim().slice(0, 2);
  return letras.toUpperCase();
}

/** O endereço da foto, com a versão: foto nova, endereço novo (o cache não mostra a antiga). */
export const enderecoDaFoto = (usuarioId: string, versao: number) =>
  `/api/auth/fotos/${usuarioId}?v=${versao}`;

/**
 * Como a pessoa aparece: a foto, um ícone ou as iniciais, num círculo.
 * Sem escolha feita, as iniciais em verde.
 */
export function AvatarUsuario(props: {
  usuario: { id: string; nome: string; apelido?: string | null; avatar: Avatar | null };
  tamanho?: number;
  className?: string;
}) {
  const { usuario, tamanho = 36 } = props;
  const avatar = usuario.avatar ?? { tipo: "iniciais", cor: "esmeralda" as const };
  const tamanhoStyle = { width: tamanho, height: tamanho, fontSize: tamanho * 0.36 };
  const classe = `${estilos.avatar} ${props.className ?? ""}`;

  if (avatar.tipo === "foto") {
    return (
      <img
        className={classe}
        style={tamanhoStyle}
        src={enderecoDaFoto(usuario.id, avatar.versao)}
        alt=""
      />
    );
  }
  const [claro, escuro] = DEGRADES[avatar.cor];
  return (
    <span
      className={classe}
      style={{ ...tamanhoStyle, background: `linear-gradient(135deg, ${claro}, ${escuro})` }}
      aria-hidden
    >
      {avatar.tipo === "icone" ? ICONES[avatar.icone] : iniciais(usuario.apelido || usuario.nome)}
    </span>
  );
}
