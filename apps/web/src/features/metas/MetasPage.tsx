import { type Meta, progressoMeta } from "@prumo/shared";
import { PlusOutlined } from "@ant-design/icons";
import { Button, Empty, Segmented, Skeleton } from "antd";
import { Flame, PiggyBank, Target } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { formatarReais, hoje } from "../../lib/formatos.ts";
import { usePodeAqui } from "../auth/permissoes.ts";
import { useMetas } from "./api.ts";
import { CartaoMeta, meses } from "./componentes.tsx";
import { GuardarRapido } from "./GuardarRapido.tsx";
import estilos from "./MetasPage.module.css";

type Filtro = "ativas" | "alcancadas" | "inativas";

/** Todas as caixinhas: as minhas e as compartilhadas comigo. Cada uma abre na sua tela. */
export function MetasPage() {
  const { data: metas, isPending } = useMetas();
  const podeCriar = usePodeAqui("criar");
  const podeGuardar = usePodeAqui("guardar");
  const navigate = useNavigate();
  const [filtro, setFiltro] = useState<Filtro>("ativas");
  const [rapido, setRapido] = useState(false);
  const dia = hoje();

  const alcancada = (m: Meta) => m.guardado >= m.valorAlvo;
  const grupos: Record<Filtro, Meta[]> = {
    ativas: (metas ?? []).filter((m) => m.ativa && !alcancada(m)),
    alcancadas: (metas ?? []).filter((m) => alcancada(m)),
    inativas: (metas ?? []).filter((m) => !m.ativa && !alcancada(m)),
  };

  return (
    <>
      <CabecalhoPagina
        icone={<Target />}
        titulo="Metas"
        descricao="Caixinhas para o que você quer conquistar. O dinheiro continua nas contas."
        acoes={
          <>
            {podeGuardar && !!metas?.some((m) => m.ativa) && (
              <Button icon={<PiggyBank aria-hidden />} onClick={() => setRapido(true)}>
                Guardar rápido
              </Button>
            )}
            {podeCriar && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => navigate("/metas/nova")}
              >
                Nova meta
              </Button>
            )}
          </>
        }
      />
      <GuardarRapido aberto={rapido} aoFechar={() => setRapido(false)} />

      {isPending ? (
        <Skeleton active />
      ) : !metas?.length ? (
        <Empty description="Nenhuma meta ainda. Que tal começar por uma reserva de emergência?">
          {podeCriar && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate("/metas/nova")}>
              Criar a primeira meta
            </Button>
          )}
        </Empty>
      ) : (
        <>
          <Resumo metas={metas} dia={dia} />
          <Segmented<Filtro>
            className={estilos.filtro}
            value={filtro}
            onChange={setFiltro}
            options={[
              { value: "ativas", label: `Em andamento (${grupos.ativas.length})` },
              { value: "alcancadas", label: `Alcançadas (${grupos.alcancadas.length})` },
              { value: "inativas", label: `Pausadas (${grupos.inativas.length})` },
            ]}
          />
          {grupos[filtro].length ? (
            <div className={estilos.grade}>
              {grupos[filtro].map((meta) => (
                <CartaoMeta
                  key={meta.id}
                  meta={meta}
                  p={progressoMeta(meta, dia)}
                  aoAbrir={() => navigate(`/metas/${meta.id}`)}
                />
              ))}
            </div>
          ) : (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nenhuma meta aqui." />
          )}
        </>
      )}
    </>
  );
}

/** Uma faixa que mostra o esforço de todas as metas juntas. */
function Resumo({ metas, dia }: { metas: Meta[]; dia: string }) {
  const ativas = metas.filter((m) => m.ativa);
  const progressos = ativas.map((m) => progressoMeta(m, dia));
  const guardado = ativas.reduce((s, m) => s + m.guardado, 0);
  const alvo = ativas.reduce((s, m) => s + m.valorAlvo, 0);
  const noMes = progressos.reduce((s, p) => s + p.guardadoNoMes, 0);
  const sequencia = Math.max(0, ...progressos.map((p) => p.sequencia));
  const alcancadas = progressos.filter((p) => p.falta === 0).length;

  return (
    <section className={estilos.resumo} aria-label="Resumo das metas">
      <div>
        <small>Guardado nas metas</small>
        <strong>{formatarReais(guardado)}</strong>
        <span>de {formatarReais(alvo)}</span>
      </div>
      <div>
        <small>Neste mês</small>
        <strong className={noMes > 0 ? estilos.entrada : undefined}>
          {noMes > 0 ? "+ " : ""}
          {formatarReais(noMes)}
        </strong>
        <span>{noMes > 0 ? "Continue assim!" : "Ainda dá tempo de guardar"}</span>
      </div>
      <div>
        <small>Maior sequência</small>
        <strong>
          {sequencia > 0 && <Flame className={estilos.fogo} aria-hidden />}
          {meses(sequencia)}
        </strong>
        <span>guardando todo mês</span>
      </div>
      <div>
        <small>Metas alcançadas</small>
        <strong>
          {alcancadas} de {ativas.length}
        </strong>
        <span>das ativas</span>
      </div>
    </section>
  );
}
