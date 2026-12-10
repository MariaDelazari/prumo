import { PlusOutlined } from "@ant-design/icons";
import { NOMES_TIPO_CONTA } from "@prumo/shared";
import { Button, Empty, Result, Skeleton } from "antd";
import { useNavigate } from "react-router";
import { BarraLista } from "../../components/BarraLista.tsx";
import { GrupoLista, ItemLista } from "../../components/Lista.tsx";
import { Sigla } from "../../components/Sigla.tsx";
import { formatarReais } from "../../lib/formatos.ts";
import { useInstituicoes } from "../instituicoes/api.ts";
import { useContas } from "./api.ts";
import estilos from "./ContasLista.module.css";
import { agrupar, somar } from "./grupos.ts";
import { ICONES_TIPO_CONTA } from "./tipos.tsx";

const LISTA = "/configuracoes/contas";

function Valor({ centavos }: { centavos: number }) {
  return (
    <span className={centavos < 0 ? estilos.negativo : undefined}>{formatarReais(centavos)}</span>
  );
}

export function ContasLista() {
  const { data: contas, isPending, isError, refetch } = useContas();
  const { data: instituicoes = [] } = useInstituicoes();
  const navigate = useNavigate();

  function conteudo() {
    if (isPending) return <Skeleton active />;
    if (isError) {
      return (
        <Result
          status="warning"
          title="Não foi possível carregar as contas"
          extra={<Button onClick={() => refetch()}>Tentar novamente</Button>}
        />
      );
    }
    if (contas.length === 0) {
      return <Empty className={estilos.vazio} description="Nenhuma conta cadastrada ainda." />;
    }

    return agrupar(contas).map((grupo) => (
      <GrupoLista
        key={grupo.titulo}
        titulo={grupo.titulo}
        total={<Valor centavos={somar(grupo.contas)} />}
      >
        {grupo.contas.map((conta) => {
          const instituicao = instituicoes.find((i) => i.id === conta.instituicaoId);
          return (
            <ItemLista
              key={conta.id}
              inativo={!conta.ativa}
              aoAbrir={() => navigate(`${LISTA}/${conta.id}`)}
              sigla={
                instituicao ? (
                  <Sigla nome={instituicao.nome} ispb={instituicao.ispb} />
                ) : (
                  <Sigla nome={conta.nome} icone={ICONES_TIPO_CONTA[conta.tipo]} />
                )
              }
              titulo={conta.nome}
              subtitulo={instituicao?.nome ?? NOMES_TIPO_CONTA[conta.tipo]}
              valor={<Valor centavos={conta.saldoInicial} />}
            />
          );
        })}
      </GrupoLista>
    ));
  }

  return (
    <>
      <BarraLista
        descricao="Contas bancárias, poupanças, investimentos e a carteira, com o saldo de cada uma."
        acao={
          <Button
            type="primary"
            size="large"
            icon={<PlusOutlined />}
            onClick={() => navigate(`${LISTA}/nova`)}
          >
            Nova conta
          </Button>
        }
      />
      {conteudo()}
    </>
  );
}
