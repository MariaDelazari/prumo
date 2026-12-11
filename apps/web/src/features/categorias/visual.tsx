import {
  CORES_CATEGORIA,
  type CorCategoria,
  ICONES_CATEGORIA,
  type IconeCategoria,
} from "@prumo/shared";
import {
  Baby,
  Check,
  Briefcase,
  Bus,
  Car,
  Coffee,
  Droplet,
  Dumbbell,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HandCoins,
  HeartPulse,
  House,
  Landmark,
  Laptop,
  PartyPopper,
  PawPrint,
  Plane,
  Repeat,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Store,
  Tag,
  TrendingUp,
  UtensilsCrossed,
  Wrench,
  Zap,
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import estilos from "./visual.module.css";

export const ICONES: Record<IconeCategoria, { desenho: ReactNode; nome: string }> = {
  mercado: { desenho: <ShoppingCart />, nome: "Mercado" },
  refeicao: { desenho: <UtensilsCrossed />, nome: "Refeição" },
  cafe: { desenho: <Coffee />, nome: "Café" },
  casa: { desenho: <House />, nome: "Casa" },
  energia: { desenho: <Zap />, nome: "Energia" },
  agua: { desenho: <Droplet />, nome: "Água" },
  carro: { desenho: <Car />, nome: "Carro" },
  combustivel: { desenho: <Fuel />, nome: "Combustível" },
  manutencao: { desenho: <Wrench />, nome: "Manutenção" },
  transporte: { desenho: <Bus />, nome: "Transporte" },
  viagem: { desenho: <Plane />, nome: "Viagem" },
  saude: { desenho: <HeartPulse />, nome: "Saúde" },
  academia: { desenho: <Dumbbell />, nome: "Academia" },
  educacao: { desenho: <GraduationCap />, nome: "Educação" },
  lazer: { desenho: <PartyPopper />, nome: "Lazer" },
  jogos: { desenho: <Gamepad2 />, nome: "Jogos" },
  assinatura: { desenho: <Repeat />, nome: "Assinatura" },
  celular: { desenho: <Smartphone />, nome: "Celular" },
  compras: { desenho: <ShoppingBag />, nome: "Compras" },
  roupas: { desenho: <Shirt />, nome: "Roupas" },
  presente: { desenho: <Gift />, nome: "Presente" },
  pet: { desenho: <PawPrint />, nome: "Pet" },
  bebe: { desenho: <Baby />, nome: "Bebê" },
  impostos: { desenho: <Landmark />, nome: "Impostos" },
  salario: { desenho: <Briefcase />, nome: "Salário" },
  freelance: { desenho: <Laptop />, nome: "Freelance" },
  vendas: { desenho: <Store />, nome: "Vendas" },
  rendimentos: { desenho: <TrendingUp />, nome: "Rendimentos" },
  dinheiro: { desenho: <HandCoins />, nome: "Dinheiro" },
  outros: { desenho: <Tag />, nome: "Outros" },
};

/** Cor forte (ícone e destaque) e fundo suave de cada opção, legíveis no claro e no escuro. */
export const CORES: Record<CorCategoria, { forte: string; nome: string }> = {
  verde: { forte: "#10b981", nome: "Verde" },
  azul: { forte: "#3b82f6", nome: "Azul" },
  indigo: { forte: "#6366f1", nome: "Índigo" },
  roxo: { forte: "#a855f7", nome: "Roxo" },
  rosa: { forte: "#ec4899", nome: "Rosa" },
  vermelho: { forte: "#ef4444", nome: "Vermelho" },
  laranja: { forte: "#f97316", nome: "Laranja" },
  amarelo: { forte: "#eab308", nome: "Amarelo" },
  ciano: { forte: "#06b6d4", nome: "Ciano" },
  cinza: { forte: "#64748b", nome: "Cinza" },
};

/** Quadrado com o ícone na cor da categoria, sobre um fundo da mesma cor bem suave. */
export function IconeCategoriaVisual({
  icone,
  cor,
  tamanho = 44,
}: {
  icone: IconeCategoria | null;
  cor: CorCategoria | null;
  tamanho?: number;
}) {
  const forte = CORES[cor ?? "cinza"].forte;
  return (
    <span
      className={estilos.icone}
      style={{ "--tamanho": `${tamanho}px`, "--cor": forte } as CSSProperties}
    >
      {ICONES[icone ?? "outros"].desenho}
    </span>
  );
}

/** Grade de ícones na cor escolhida (campo de formulário: value/onChange). */
export function SeletorIcone({
  value,
  onChange,
  cor,
}: {
  value?: IconeCategoria;
  onChange?: (icone: IconeCategoria) => void;
  cor: CorCategoria;
}) {
  return (
    <div
      className={estilos.icones}
      role="radiogroup"
      style={{ "--cor": CORES[cor].forte } as CSSProperties}
    >
      {ICONES_CATEGORIA.map((icone) => (
        <button
          key={icone}
          type="button"
          role="radio"
          aria-checked={value === icone}
          aria-label={ICONES[icone].nome}
          title={ICONES[icone].nome}
          className={value === icone ? estilos.marcado : undefined}
          onClick={() => onChange?.(icone)}
        >
          {ICONES[icone].desenho}
        </button>
      ))}
    </div>
  );
}

/** Bolinhas de cor (campo de formulário: value/onChange). */
export function SeletorCor({
  value,
  onChange,
}: {
  value?: CorCategoria;
  onChange?: (cor: CorCategoria) => void;
}) {
  return (
    <div className={estilos.cores} role="radiogroup">
      {CORES_CATEGORIA.map((cor) => (
        <button
          key={cor}
          type="button"
          role="radio"
          aria-checked={value === cor}
          aria-label={CORES[cor].nome}
          title={CORES[cor].nome}
          style={{ background: CORES[cor].forte }}
          onClick={() => onChange?.(cor)}
        >
          {value === cor && <Check />}
        </button>
      ))}
    </div>
  );
}
