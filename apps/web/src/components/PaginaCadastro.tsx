import { useIsMutating } from "@tanstack/react-query";
import { Button, Result, Skeleton } from "antd";
import { ArrowLeft, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import type { Acao } from "@prumo/shared";
import { useLocation } from "react-router";
import { usePodeAqui } from "../features/auth/permissoes.ts";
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
  /** Só consulta, sem Salvar nem Excluir (ex.: o grupo Administrador, que não muda). */
  somenteLeitura?: boolean;
  /** A ação que o Salvar pede. Padrão: cadastrar em /novo e /nova; editar no resto. */
  acao?: Acao;
  children: ReactNode;
}

/** Link "← Listagem" no topo das telas que abrem a partir de outra. */
export function LinkVoltar({ para, rotulo }: Props["voltar"]) {
  return (
    <Link to={para} className={estilos.voltar}>
      <span className={estilos.seta}>
        <ArrowLeft />
      </span>
      {rotulo}
    </Link>
  );
}

/** Tela de cadastro e edição: voltar, título e o formulário num cartão com as ações no rodapé. */
export function PaginaCadastro(props: Props) {
  const { voltar, titulo, formulario, aoExcluir, estado, children } = props;
  // Enquanto algo é gravado ou excluído, o Salvar fica ocupado (evita envio duplo).
  const salvando = useIsMutating() > 0;
  // Sem a ação liberada, o cadastro abre só para consultar, sem salvar nem excluir.
  const novo = /\/nov[oa]$/.test(useLocation().pathname);
  const editavel = usePodeAqui(props.acao ?? (novo ? "criar" : "editar")) && !props.somenteLeitura;
  const podeExcluir = usePodeAqui("excluir") && !props.somenteLeitura;

  return (
    <div>
      <LinkVoltar {...voltar} />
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
        <div className={estilos.cartao}>
          <div className={estilos.corpo}>{children}</div>
          {/* Ações presas ao pé do cartão (e da tela, em formulários longos). */}
          <footer className={estilos.rodape}>
            {podeExcluir && aoExcluir && (
              <Button danger size="large" icon={<Trash2 />} onClick={aoExcluir}>
                Excluir
              </Button>
            )}
            <div className={estilos.principais}>
              <Link to={voltar.para}>
                <Button size="large">{editavel ? "Cancelar" : "Voltar"}</Button>
              </Link>
              {editavel && (
                <Button
                  type="primary"
                  size="large"
                  htmlType="submit"
                  form={formulario}
                  loading={salvando}
                >
                  Salvar
                </Button>
              )}
            </div>
          </footer>
        </div>
      )}
    </div>
  );
}
