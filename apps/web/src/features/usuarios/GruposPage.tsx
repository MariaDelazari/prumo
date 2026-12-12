import {
  ACOES_DA_AREA,
  AREAS,
  type Grupo,
  NOMES_AREA,
  pode,
  type Permissoes,
  TODAS_AS_PERMISSOES,
} from "@prumo/shared";
import { Button, Empty, Input, Progress, Result, Skeleton } from "antd";
import { ChevronRight, Lock, Plus, Search, ShieldCheck, Users } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { LinkVoltar } from "../../components/PaginaCadastro.tsx";
import { normalizar } from "../../components/TabelaCadastro.tsx";
import { useAcesso } from "../auth/permissoes.ts";
import { useGrupos } from "./api.ts";
import estilos from "./usuarios.module.css";

export const LISTA_GRUPOS = "/configuracoes/usuarios/grupos";

const quantos = (n: number) => (n === 1 ? "1 usuário" : `${n || "Nenhum"} usuários`);

/** Os grupos de permissões, em cartões: quantas ações cada um libera e em quais telas. */
export function GruposPage() {
  const { data: grupos, isPending, isError, refetch } = useGrupos();
  const navigate = useNavigate();
  const podeCriar = useAcesso()("grupos", "criar");
  const [busca, setBusca] = useState("");
  const filtrados = grupos
    ?.filter((g) => normalizar(g.nome).includes(normalizar(busca)))
    // O Administrador primeiro; os outros em ordem alfabética.
    .toSorted(
      (a, b) => Number(b.administrador) - Number(a.administrador) || a.nome.localeCompare(b.nome),
    );

  return (
    <>
      <LinkVoltar para="/configuracoes/usuarios" rotulo="Usuários" />
      <CabecalhoPagina
        icone={<ShieldCheck />}
        titulo="Grupos de permissões"
        descricao="Cada usuário só vê os próprios dados. O grupo diz o que ele pode fazer, ação por ação."
        acoes={
          podeCriar && (
            <Button
              type="primary"
              icon={<Plus aria-hidden />}
              onClick={() => navigate(`${LISTA_GRUPOS}/novo`)}
            >
              Novo grupo
            </Button>
          )
        }
      />
      <Input
        allowClear
        className={estilos.buscaGrupos}
        prefix={<Search className={estilos.lupa} aria-hidden />}
        placeholder="Buscar grupo"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
      />

      {isError ? (
        <Result
          status="warning"
          title="Não foi possível carregar os grupos"
          extra={<Button onClick={() => void refetch()}>Tentar de novo</Button>}
        />
      ) : isPending ? (
        <Skeleton active />
      ) : !filtrados?.length ? (
        <Empty description={busca ? "Nenhum grupo com esse nome." : "Nenhum grupo cadastrado."} />
      ) : (
        <div className={estilos.gradeGrupos}>
          {filtrados.map((g) => (
            <CartaoGrupo key={g.id} grupo={g} />
          ))}
        </div>
      )}
    </>
  );
}

function CartaoGrupo({ grupo }: { grupo: Grupo }) {
  const permissoes = grupo.administrador ? TODAS_AS_PERMISSOES : grupo.permissoes;
  const parte = Math.round((permissoes.length / TODAS_AS_PERMISSOES.length) * 100);

  return (
    <Link to={`${LISTA_GRUPOS}/${grupo.id}`} className={estilos.cartaoGrupo}>
      <header>
        <span className={grupo.administrador ? estilos.iconeAdmin : estilos.iconeGrupo}>
          {grupo.administrador ? <Lock aria-hidden /> : <ShieldCheck aria-hidden />}
        </span>
        <div>
          <strong>{grupo.nome}</strong>
          <small>
            <Users aria-hidden /> {quantos(grupo.usuarios)}
          </small>
        </div>
        <ChevronRight aria-hidden className={estilos.seta} />
      </header>

      <div className={estilos.medidor}>
        <span>
          {grupo.administrador
            ? "Acesso total, não muda"
            : `${permissoes.length} de ${TODAS_AS_PERMISSOES.length} ações`}
        </span>
        <Progress percent={parte} showInfo={false} size="small" strokeColor="#10b981" />
      </div>

      <TelasLiberadas permissoes={permissoes} />
    </Link>
  );
}

/** As telas que as permissões abrem; a tela sem todas as ações mostra quantas tem. */
export function TelasLiberadas({ permissoes }: { permissoes: Permissoes }) {
  const telas = AREAS.filter((area) => pode(permissoes, area));
  return (
    <div className={estilos.telas}>
      {telas.length ? (
        telas.map((area) => {
          const acoes = ACOES_DA_AREA[area];
          const feitas = acoes.filter(({ acao }) => pode(permissoes, area, acao)).length;
          return (
            <span
              key={area}
              className={feitas === acoes.length ? estilos.telaCompleta : estilos.tela}
              title={`${feitas} de ${acoes.length} ações em ${NOMES_AREA[area].nome}`}
            >
              {NOMES_AREA[area].nome}
              {feitas < acoes.length && (
                <small>
                  {feitas}/{acoes.length}
                </small>
              )}
            </span>
          );
        })
      ) : (
        <span className={estilos.nenhuma}>Nenhuma tela liberada</span>
      )}
    </div>
  );
}
