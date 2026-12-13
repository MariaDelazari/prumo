import { InputNumber } from "antd";

interface Props {
  /** Valor em centavos (preenchido pelo Form.Item). */
  value?: number | null;
  onChange?: (centavos: number | null) => void;
  id?: string;
  disabled?: boolean;
  /** Nome para leitores de tela quando o campo não tem rótulo visível (ex.: numa lista). */
  "aria-label"?: string;
}

/** "1234.5" → "1.234,50". Enquanto se digita, o texto fica como está (o cursor não pula). */
function formatar(
  valor: number | string | undefined,
  info: { userTyping: boolean; input: string },
) {
  if (info.userTyping) return info.input;
  if (valor === undefined || valor === "") return "";
  const [inteiro = "", decimal = ""] = String(valor).split(".");
  return `${inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${decimal.padEnd(2, "0")}`;
}

/** "1.234,56" → 1234.56. Ponto é milhar e vírgula é decimal, como se escreve no Brasil. */
function ler(texto: string | undefined): number {
  return Number.parseFloat((texto ?? "").replace(/[^\d,-]/g, "").replace(",", "."));
}

/** Campo em reais que entrega centavos inteiros ao formulário. */
export function CampoDinheiro({ value, onChange, id, disabled, "aria-label": nome }: Props) {
  return (
    <InputNumber<number>
      id={id}
      aria-label={nome}
      disabled={disabled}
      prefix="R$"
      precision={2}
      formatter={formatar}
      parser={ler}
      style={{ width: "100%" }}
      value={value == null ? null : value / 100}
      onChange={(reais) => onChange?.(reais == null ? null : Math.round(reais * 100))}
    />
  );
}
