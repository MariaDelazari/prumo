import { NOMES_RELACIONAMENTO, type Relacionamento } from "@prumo/shared";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Briefcase,
  Check,
  Ellipsis,
  HandCoins,
  Landmark,
  type LucideIcon,
} from "lucide-react";
import estilos from "./relacionamentos.module.css";

/** Na ordem da tela: primeiro quem recebe de você, depois quem te paga, depois dívidas. */
export const OPCOES_RELACIONAMENTO: {
  valor: Relacionamento;
  icone: LucideIcon;
  descricao: string;
}[] = [
  { valor: "fornecedor", icone: ArrowUpRight, descricao: "Você paga por produtos ou serviços" },
  { valor: "cliente", icone: ArrowDownLeft, descricao: "Te paga por produtos ou serviços" },
  { valor: "fonte_renda", icone: Briefcase, descricao: "Salário, pró-labore, aluguel recebido" },
  { valor: "devedor", icone: HandCoins, descricao: "Pegou dinheiro com você" },
  { valor: "credor", icone: Landmark, descricao: "Você pegou dinheiro com ele" },
  { valor: "outro", icone: Ellipsis, descricao: "Nenhuma das opções acima" },
];

interface Props {
  value?: Relacionamento[];
  onChange?: (lista: Relacionamento[]) => void;
}

/** Escolha de um ou mais relacionamentos em cartões (preenchido pelo Form.Item). */
export function SeletorRelacionamentos({ value = [], onChange }: Props) {
  function alternar(relacionamento: Relacionamento) {
    const marcado = value.includes(relacionamento);
    onChange?.(marcado ? value.filter((r) => r !== relacionamento) : [...value, relacionamento]);
  }

  return (
    <div className={estilos.grade} role="group">
      {OPCOES_RELACIONAMENTO.map(({ valor, icone: Icone, descricao }) => {
        const marcado = value.includes(valor);
        return (
          <button
            key={valor}
            type="button"
            aria-pressed={marcado}
            className={`${estilos.cartao} ${marcado ? estilos.marcado : ""}`}
            onClick={() => alternar(valor)}
          >
            <span className={estilos.icone}>
              <Icone aria-hidden />
            </span>
            <span className={estilos.textos}>
              <strong>{NOMES_RELACIONAMENTO[valor]}</strong>
              <small>{descricao}</small>
            </span>
            <span className={estilos.caixa}>{marcado && <Check aria-hidden />}</span>
          </button>
        );
      })}
    </div>
  );
}
