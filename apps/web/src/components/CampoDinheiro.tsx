import { InputNumber } from "antd";

interface Props {
  /** Valor em centavos (preenchido pelo Form.Item). */
  value?: number | null;
  onChange?: (centavos: number | null) => void;
}

/** Campo em reais que entrega centavos inteiros ao formulário. */
export function CampoDinheiro({ value, onChange }: Props) {
  return (
    <InputNumber<number>
      prefix="R$"
      precision={2}
      decimalSeparator=","
      style={{ width: "100%" }}
      value={value == null ? null : value / 100}
      onChange={(reais) => onChange?.(reais == null ? null : Math.round(reais * 100))}
    />
  );
}
