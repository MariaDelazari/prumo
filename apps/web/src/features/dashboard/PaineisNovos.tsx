import type { Conta } from "@prumo/shared";
import { Empty, Segmented, Skeleton } from "antd";
import { useState } from "react";
import { AlertTriangle, Info, PartyPopper, X } from "lucide-react";
import { Link } from "react-router";
import { Sigla } from "../../components/Sigla.tsx";
import { formatarData, formatarReais, hoje, periodoDoMes } from "../../lib/formatos.ts";
import { useAcesso } from "../auth/permissoes.ts";
import { useAvisos } from "../avisos/SinoAvisos.tsx";
import { ICONES_TIPO_CONTA } from "../contas/tipos.tsx";
import { useInstituicoes } from "../instituicoes/api.ts";
import { useParcelas } from "../lancamentos/api.ts";
import { useCategorias } from "../categorias/api.ts";
import { IconeCategoriaVisual } from "../categorias/visual.tsx";
import estilos from "./dashboard.module.css";

/** O que o sino avisa, já aberto no Dashboard. Some quando está tudo em dia. */
export function Atencao() {
  const { data: avisos, dispensar } = useAvisos();
  if (!avisos?.length) return null;
  return (
    <section className={estilos.atencao} aria-label="Precisa da sua atenção">
      {avisos.slice(0, 4).map((a) => (
        <div
          key={a.id}
          className={`${estilos.aviso} ${a.gravidade === "alerta" ? estilos.avisoAlerta : a.gravidade === "info" ? estilos.avisoInfo : ""}`}
        >
          {a.gravidade === "alerta" ? (
            <AlertTriangle aria-hidden />
          ) : a.gravidade === "info" ? (
            <PartyPopper aria-hidden />
          ) : (
            <Info aria-hidden />
          )}
          <Link to={a.link}>
            <strong>{a.titulo}</strong>
            <small>{a.detalhe}</small>
          </Link>
          <button
            type="button"
            className={estilos.fecharAviso}
            aria-label="Dispensar aviso"
            onClick={() => dispensar(a)}
          >
            <X aria-hidden />
          </button>
        </div>
      ))}
    </section>
  );
}

type Ordem = "maiores" | "menores";

/** As despesas do mês, uma a uma: as maiores (onde pesou) ou as menores (o que vai somando). */
export function GastosExtremos() {
  const mes = hoje().slice(0, 7);
  const { data: parcelas, isPending } = useParcelas(periodoDoMes(mes));
  const { data: categorias = [] } = useCategorias();
  const [ordem, setOrdem] = useState<Ordem>("maiores");
  // Despesas não canceladas; compras no cartão entram pela própria compra.
  const despesas = (parcelas ?? [])
    .filter((p) => p.natureza === "despesa" && p.situacao !== "cancelada")
    .sort((a, b) => (ordem === "maiores" ? b.valor - a.valor : a.valor - b.valor))
    .slice(0, 5);
  const categoria = (id: string | null) => {
    const c = categorias.find((x) => x.id === id);
    // Subcategoria usa o ícone e a cor da mãe.
    const mae = c?.paiId ? categorias.find((x) => x.id === c.paiId) : c;
    return { nome: c?.nome ?? "Sem categoria", icone: mae?.icone ?? null, cor: mae?.cor ?? null };
  };

  return (
    <section className={estilos.cartao}>
      <header className={estilos.cabecalho}>
        <h2>{ordem === "maiores" ? "Maiores gastos" : "Menores gastos"}</h2>
        <Segmented<Ordem>
          size="small"
          value={ordem}
          onChange={setOrdem}
          options={[
            { value: "maiores", label: "Maiores" },
            { value: "menores", label: "Menores" },
          ]}
        />
      </header>
      {isPending ? (
        <Skeleton active paragraph={{ rows: 4 }} />
      ) : !despesas.length ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nenhuma despesa neste mês." />
      ) : (
        <>
          <ol className={estilos.listaGastos}>
            {despesas.map((p) => {
              const c = categoria(p.categoriaId);
              return (
                <li key={p.id}>
                  <IconeCategoriaVisual icone={c.icone} cor={c.cor} tamanho={32} />
                  <span>
                    <Link to={`/lancamentos/${p.lancamentoId}`}>{p.descricao}</Link>
                    <small>
                      {c.nome} · {formatarData(p.vencimento)}
                    </small>
                  </span>
                  <b>{formatarReais(p.valor)}</b>
                </li>
              );
            })}
          </ol>
          <Link to={`/lancamentos?mes=${mes}&filtro=pagar`} className={estilos.verTodos}>
            Ver despesas do mês
          </Link>
        </>
      )}
    </section>
  );
}

/** Saldo de cada conta ativa, do maior para o menor. */
export function Contas({ contas }: { contas: Conta[] }) {
  const { data: instituicoes = [] } = useInstituicoes();
  const pode = useAcesso();
  const ativas = contas.filter((c) => c.ativa).sort((a, b) => b.saldoAtual - a.saldoAtual);
  const instituicao = (id: string | null) => instituicoes.find((i) => i.id === id);

  return (
    <section className={estilos.cartao}>
      <header className={estilos.cabecalho}>
        <h2>Contas</h2>
      </header>
      <ul className={estilos.listaContas}>
        {ativas.slice(0, 6).map((c) => {
          const banco = instituicao(c.instituicaoId);
          return (
            <li key={c.id}>
              <Sigla
                nome={banco?.nome ?? c.nome}
                ispb={banco?.ispb}
                icone={banco ? undefined : ICONES_TIPO_CONTA[c.tipo]}
              />
              <span>
                <strong>{c.nome}</strong>
                {banco && <small>{banco.nome}</small>}
              </span>
              <b className={c.saldoAtual < 0 ? estilos.textoSaida : undefined}>
                {formatarReais(c.saldoAtual)}
              </b>
            </li>
          );
        })}
      </ul>
      {pode("cadastros") && (
        <Link to="/configuracoes/contas" className={estilos.verTodos}>
          Ver contas
        </Link>
      )}
    </section>
  );
}
