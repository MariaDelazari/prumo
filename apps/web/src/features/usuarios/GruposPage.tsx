import { AREAS, type Grupo, NOMES_AREA, NOMES_NIVEL } from "@prumo/shared";
import { Lock, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { LinkVoltar } from "../../components/PaginaCadastro.tsx";
import {
  EtiquetaTabela,
  NomeTabela,
  normalizar,
  TabelaCadastro,
} from "../../components/TabelaCadastro.tsx";
import { useGrupos } from "./api.ts";
import estilos from "./usuarios.module.css";

export const LISTA_GRUPOS = "/configuracoes/usuarios/grupos";

const quantos = (n: number) => (n === 1 ? "1 usuário" : `${n || "Nenhum"} usuários`);

/** Os grupos de permissões: cada um diz quais telas quem está nele abre e se pode alterar. */
export function GruposPage() {
  const { data: grupos, isError, refetch } = useGrupos();
  const navigate = useNavigate();
  const [busca, setBusca] = useState("");

  return (
    <>
      <LinkVoltar para="/configuracoes/usuarios" rotulo="Usuários" />
      <CabecalhoPagina
        icone={<ShieldCheck />}
        titulo="Grupos de permissões"
        descricao="Cada usuário só vê os próprios dados. O grupo diz quais telas ele abre e se pode alterar ou só consultar."
      />
      <TabelaCadastro<Grupo>
        busca={{ valor: busca, aoMudar: setBusca, placeholder: "Buscar grupo" }}
        novo={{ rotulo: "Novo grupo", aoClicar: () => navigate(`${LISTA_GRUPOS}/novo`) }}
        dados={grupos?.filter((g) => normalizar(g.nome).includes(normalizar(busca)))}
        erro={
          isError
            ? { titulo: "Não foi possível carregar os grupos", aoTentarDeNovo: refetch }
            : null
        }
        vazio="Nenhum grupo cadastrado."
        contagem={["grupo", "grupos"]}
        aoAbrir={(g) => navigate(`${LISTA_GRUPOS}/${g.id}`)}
        colunas={[
          {
            title: "Grupo",
            key: "nome",
            render: (_, g) => <NomeTabela nome={g.nome} detalhe={quantos(g.usuarios)} />,
          },
          {
            title: "O que libera",
            key: "areas",
            responsive: ["sm"],
            render: (_, g) =>
              g.administrador ? (
                <EtiquetaTabela icone={<Lock aria-hidden className={estilos.cadeado} />}>
                  Acesso total
                </EtiquetaTabela>
              ) : (
                <span className={estilos.etiquetas}>
                  {AREAS.map((a) => {
                    const nivel = g.permissoes[a];
                    return (
                      nivel && (
                        <EtiquetaTabela key={a}>
                          {NOMES_AREA[a].nome} · {NOMES_NIVEL[nivel]}
                        </EtiquetaTabela>
                      )
                    );
                  })}
                  {!AREAS.some((a) => g.permissoes[a]) && "Nenhuma área"}
                </span>
              ),
          },
        ]}
      />
    </>
  );
}
