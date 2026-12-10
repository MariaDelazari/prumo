import { InputNumber } from "antd";

interface Props {
  /** Percentual em centésimos (2,5% = 250), preenchido pelo Form.Item. */
  value?: number | null;
  onChange?: (centesimos: number | null) => void;
  placeholder?: string;
}

/** Campo em % que entrega centésimos inteiros ao formulário. */
export function CampoPercentual({ value, onChange, placeholder }: Props) {
  return (
    <InputNumber<number>
      suffix="%"
      min={0}
      max={100}
      precision={2}
      decimalSeparator=","
      placeholder={placeholder}
      style={{ width: "100%" }}
      value={value == null ? null : value / 100}
      onChange={(pct) => onChange?.(pct == null ? null : Math.round(pct * 100))}
    />
  );
}
