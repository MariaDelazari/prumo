import { NOMES_RELACIONAMENTO, RELACIONAMENTOS, type Relacionamento } from "@prumo/shared";
import { Check } from "lucide-react";
import estilos from "./relacionamentos.module.css";

interface Props {
  value?: Relacionamento[];
  onChange?: (lista: Relacionamento[]) => void;
}

/** Escolha de um ou mais relacionamentos em etiquetas (preenchido pelo Form.Item). */
export function SeletorRelacionamentos({ value = [], onChange }: Props) {
  function alternar(relacionamento: Relacionamento) {
    const marcado = value.includes(relacionamento);
    onChange?.(marcado ? value.filter((r) => r !== relacionamento) : [...value, relacionamento]);
  }

  return (
    <div className={estilos.lista} role="group">
      {RELACIONAMENTOS.map((relacionamento) => {
        const marcado = value.includes(relacionamento);
        return (
          <button
            key={relacionamento}
            type="button"
            aria-pressed={marcado}
            className={`${estilos.etiqueta} ${marcado ? estilos.marcada : ""}`}
            onClick={() => alternar(relacionamento)}
          >
            {marcado && <Check aria-hidden />}
            {NOMES_RELACIONAMENTO[relacionamento]}
          </button>
        );
      })}
    </div>
  );
}
