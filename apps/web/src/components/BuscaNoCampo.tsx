import { Button, Space } from "antd";
import { Search } from "lucide-react";
import type { ReactNode } from "react";
import estilos from "./BuscaNoCampo.module.css";

/** Um campo com o botão Buscar grudado à direita, como uma peça só (CEP, CNPJ). */
export function BuscaNoCampo(props: {
  children: ReactNode;
  buscando: boolean;
  aoBuscar: () => void;
  /** Para leitores de tela, ex.: "Buscar o CEP". */
  descricao: string;
  /** Sem busca (ex.: CPF): só o campo. */
  semBotao?: boolean;
}) {
  if (props.semBotao) return props.children;
  return (
    <Space.Compact block className={estilos.grupo}>
      {props.children}
      <Button
        type="primary"
        className={estilos.botao}
        icon={<Search aria-hidden />}
        loading={props.buscando}
        aria-label={props.descricao}
        onClick={props.aoBuscar}
      >
        Buscar
      </Button>
    </Space.Compact>
  );
}
