import type { Instituicao } from "@prumo/shared";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Sigla } from "../../components/Sigla.tsx";
import {
  colunasSituacao,
  NomeTabela,
  normalizar,
  TabelaCadastro,
  useAvisosSituacao,
} from "../../components/TabelaCadastro.tsx";
import { useContas } from "../contas/api.ts";
import { useExcluirInstituicao, useInstituicoes, useSalvarInstituicao } from "./api.ts";
import estilos from "./InstituicoesLista.module.css";

const LISTA = "/configuracoes/instituicoes";

export function InstituicoesLista() {
  const { data: instituicoes, isError, refetch } = useInstituicoes();
  const { data: contas = [] } = useContas();
  const salvar = useSalvarInstituicao();
  const excluir = useExcluirInstituicao();
  const avisos = useAvisosSituacao();
  const navigate = useNavigate();
  const [busca, setBusca] = useState("");

  function quantasContas(instituicao: Instituicao): string {
    const quantidade = contas.filter((c) => c.instituicaoId === instituicao.id).length;
    return quantidade === 1 ? "1 conta" : `${quantidade || "Nenhuma"} contas`;
  }

  return (
    <TabelaCadastro
      busca={{ valor: busca, aoMudar: setBusca, placeholder: "Buscar instituição" }}
      novo={{ rotulo: "Nova instituição", aoClicar: () => navigate(`${LISTA}/nova`) }}
      dados={instituicoes?.filter((i) => normalizar(i.nome).includes(normalizar(busca)))}
      erro={
        isError
          ? { titulo: "Não foi possível carregar as instituições", aoTentarDeNovo: refetch }
          : null
      }
      vazio="Nenhuma instituição cadastrada ainda."
      aoAbrir={(instituicao) => navigate(`${LISTA}/${instituicao.id}`)}
      colunas={[
        {
          title: "Instituição",
          key: "nome",
          render: (_, instituicao) => (
            <span className={estilos.nome}>
              <Sigla nome={instituicao.nome} ispb={instituicao.ispb} />
              <NomeTabela nome={instituicao.nome} />
            </span>
          ),
        },
        {
          title: "Contas",
          key: "contas",
          responsive: ["sm"],
          render: (_, instituicao) => quantasContas(instituicao),
        },
        ...colunasSituacao<Instituicao>({
          exclusao: {
            nome: (instituicao) => instituicao.nome,
            excluir: (instituicao) => excluir.mutateAsync(instituicao.id),
          },
          aoEditar: (instituicao) => navigate(`${LISTA}/${instituicao.id}`),
          aoAlternarAtiva: ({ id, ...dados }, ativa) =>
            salvar.mutate({ id, dados: { ...dados, ativa } }, avisos(ativa)),
        }),
      ]}
    />
  );
}
