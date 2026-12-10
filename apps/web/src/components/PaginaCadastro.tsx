import { useIsMutating } from "@tanstack/react-query";
import { Button, Result, Skeleton } from "antd";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import estilos from "./PaginaCadastro.module.css";

interface Props {
  /** Listagem de onde se veio, ex.: { para: "/configuracoes/contas", rotulo: "Contas" }. */
  voltar: { para: string; rotulo: string };
  titulo: string;
  /** Id do <Form> da página: os botões do rodapé o enviam. */
  formulario: string;
  /** Só na edição: pede confirmação e exclui. */
  aoExcluir?: () => void;
  estado: "carregando" | "nao-encontrado" | "pronto";
  children: ReactNode;
}

/** Tela de cadastro e edição: voltar, título, formulário num cartão e ações no rodapé. */
export function PaginaCadastro(props: Props) {
  const { voltar, titulo, formulario, aoExcluir, estado, children } = props;
  // Enquanto algo é gravado ou excluído, o Salvar fica ocupado (evita envio duplo).
  const salvando = useIsMutating() > 0;

  return (
    <div className={estilos.pagina}>
      <Link to={voltar.para} className={estilos.voltar}>
        <span className={estilos.seta}>
          <ArrowLeft />
        </span>
        {voltar.rotulo}
      </Link>
      <h1 className={estilos.titulo}>{titulo}</h1>

      {estado === "carregando" && <Skeleton active />}
      {estado === "nao-encontrado" && (
        <Result
          status="404"
          title="Cadastro não encontrado"
          subTitle="Ele pode ter sido excluído."
          extra={
            <Link to={voltar.para}>
              <Button type="primary">Voltar para {voltar.rotulo}</Button>
            </Link>
          }
        />
      )}
      {estado === "pronto" && (
        <>
          <div className={estilos.cartao}>{children}</div>
          <footer className={estilos.rodape}>
            {aoExcluir && (
              <Button danger type="text" size="large" onClick={aoExcluir}>
                Excluir
              </Button>
            )}
            <div className={estilos.principais}>
              <Link to={voltar.para}>
                <Button size="large">Cancelar</Button>
              </Link>
              <Button
                type="primary"
                size="large"
                htmlType="submit"
                form={formulario}
                loading={salvando}
              >
                Salvar
              </Button>
            </div>
          </footer>
        </>
      )}
    </div>
  );
}
