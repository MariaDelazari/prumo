import { ArrowLeftOutlined } from "@ant-design/icons";
import type { ReactNode } from "react";
import { Link } from "react-router";
import estilos from "./CabecalhoPagina.module.css";

interface Props {
  titulo: string;
  descricao?: string;
  /** Botões à direita do título. */
  acoes?: ReactNode;
  /** Link de volta para a tela de contexto, ex.: { para: "/contas", rotulo: "Contas" }. */
  voltar?: { para: string; rotulo: string };
}

/** Topo padrão de todas as páginas internas. */
export function CabecalhoPagina({ titulo, descricao, acoes, voltar }: Props) {
  return (
    <header className={estilos.cabecalho}>
      <div>
        {voltar && (
          <Link to={voltar.para} className={estilos.voltar}>
            <ArrowLeftOutlined /> {voltar.rotulo}
          </Link>
        )}
        <h1 className={estilos.titulo}>{titulo}</h1>
        {descricao && <p className={estilos.descricao}>{descricao}</p>}
      </div>
      {acoes && <div className={estilos.acoes}>{acoes}</div>}
    </header>
  );
}
