import { PlusOutlined } from "@ant-design/icons";
import type { Instituicao } from "@prumo/shared";
import { Button, Empty, Result, Skeleton } from "antd";
import { useNavigate } from "react-router";
import { BarraLista } from "../../components/BarraLista.tsx";
import { GrupoLista, ItemLista } from "../../components/Lista.tsx";
import { Sigla } from "../../components/Sigla.tsx";
import { useContas } from "../contas/api.ts";
import { useInstituicoes } from "./api.ts";
import estilos from "./InstituicoesLista.module.css";

const LISTA = "/configuracoes/instituicoes";

export function InstituicoesLista() {
  const { data: instituicoes, isPending, isError, refetch } = useInstituicoes();
  const { data: contas = [] } = useContas();
  const navigate = useNavigate();

  function descricao(instituicao: Instituicao): string {
    const quantidade = contas.filter((c) => c.instituicaoId === instituicao.id).length;
    const texto = quantidade === 1 ? "1 conta" : `${quantidade || "Nenhuma"} contas`;
    return instituicao.ativa ? texto : `${texto} · Inativa`;
  }

  function conteudo() {
    if (isPending) return <Skeleton active />;
    if (isError) {
      return (
        <Result
          status="warning"
          title="Não foi possível carregar as instituições"
          extra={<Button onClick={() => refetch()}>Tentar novamente</Button>}
        />
      );
    }
    if (instituicoes.length === 0) {
      return (
        <Empty className={estilos.vazio} description="Nenhuma instituição cadastrada ainda." />
      );
    }
    return (
      <GrupoLista titulo={`${instituicoes.length} cadastradas`}>
        {instituicoes.map((instituicao) => (
          <ItemLista
            key={instituicao.id}
            inativo={!instituicao.ativa}
            aoAbrir={() => navigate(`${LISTA}/${instituicao.id}`)}
            sigla={<Sigla nome={instituicao.nome} ispb={instituicao.ispb} />}
            titulo={instituicao.nome}
            subtitulo={descricao(instituicao)}
          />
        ))}
      </GrupoLista>
    );
  }

  return (
    <>
      <BarraLista
        descricao="Bancos, cooperativas e corretoras onde ficam suas contas."
        acao={
          <Button
            type="primary"
            size="large"
            icon={<PlusOutlined />}
            onClick={() => navigate(`${LISTA}/nova`)}
          >
            Nova instituição
          </Button>
        }
      />
      {conteudo()}
    </>
  );
}
