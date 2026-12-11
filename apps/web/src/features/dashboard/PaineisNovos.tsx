import type { Conta, ParcelaLista } from "@prumo/shared";
import { Empty, Skeleton } from "antd";
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, Info, PartyPopper } from "lucide-react";
import { Link } from "react-router";
import { Sigla } from "../../components/Sigla.tsx";
import { formatarReais } from "../../lib/formatos.ts";
import { useAcesso } from "../auth/permissoes.ts";
import { useAvisos } from "../avisos/SinoAvisos.tsx";
import { ICONES_TIPO_CONTA } from "../contas/tipos.tsx";
import { useInstituicoes } from "../instituicoes/api.ts";
import { useParcelas } from "../lancamentos/api.ts";
import { usePessoas } from "../pessoas/api.ts";
import estilos from "./dashboard.module.css";

/** O que o sino avisa, já aberto no Dashboard. Some quando está tudo em dia. */
export function Atencao() {
  const { data: avisos } = useAvisos();
  if (!avisos?.length) return null;
  return (
    <section className={estilos.atencao} aria-label="Precisa da sua atenção">
      {avisos.slice(0, 4).map((a) => (
        <Link
          key={a.id}
          to={a.link}
          className={`${estilos.aviso} ${a.gravidade === "alerta" ? estilos.avisoAlerta : a.gravidade === "info" ? estilos.avisoInfo : ""}`}
        >
          {a.gravidade === "alerta" ? (
            <AlertTriangle aria-hidden />
          ) : a.gravidade === "info" ? (
            <PartyPopper aria-hidden />
          ) : (
            <Info aria-hidden />
          )}
          <span>
            <strong>{a.titulo}</strong>
            <small>{a.detalhe}</small>
          </span>
        </Link>
      ))}
    </section>
  );
}

/** Natureza de quem recebe: receitas e empréstimos que fiz são dinheiro que vem para mim. */
const RECEBO = new Set(["receita", "emprestimo_concedido"]);

/** Quanto cada pessoa ainda me deve e quanto eu devo a cada uma (parcelas em aberto). */
export function saldosPorPessoa(parcelas: ParcelaLista[]) {
  const mapa = new Map<string, { meDeve: number; devo: number }>();
  for (const p of parcelas) {
    if (!p.pessoaId) continue;
    const falta = p.valor - p.valorPago;
    if (falta <= 0) continue;
    const atual = mapa.get(p.pessoaId) ?? { meDeve: 0, devo: 0 };
    if (RECEBO.has(p.natureza)) atual.meDeve += falta;
    else atual.devo += falta;
    mapa.set(p.pessoaId, atual);
  }
  return mapa;
}

export function Pessoas() {
  const { data: parcelas, isPending } = useParcelas({ pendentes: "true" });
  const { data: pessoas = [] } = usePessoas();
  const saldos = saldosPorPessoa(parcelas ?? []);
  const nome = (id: string) => pessoas.find((p) => p.id === id)?.nome ?? "Pessoa";
  const lista = [...saldos.entries()]
    .map(([id, s]) => ({ id, ...s }))
    .sort((a, b) => b.meDeve + b.devo - (a.meDeve + a.devo));
  const meDevem = lista.reduce((s, x) => s + x.meDeve, 0);
  const devo = lista.reduce((s, x) => s + x.devo, 0);

  return (
    <section className={estilos.cartao}>
      <header className={estilos.cabecalho}>
        <h2>Pessoas</h2>
      </header>
      {isPending ? (
        <Skeleton active paragraph={{ rows: 3 }} />
      ) : !lista.length ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Ninguém te deve e você não deve a ninguém."
        />
      ) : (
        <>
          <div className={estilos.totaisPessoas}>
            <div>
              <small>Me devem</small>
              <strong className={estilos.textoEntrada}>{formatarReais(meDevem)}</strong>
            </div>
            <div>
              <small>Eu devo</small>
              <strong className={estilos.textoSaida}>{formatarReais(devo)}</strong>
            </div>
          </div>
          <ul className={estilos.listaPessoas}>
            {lista.slice(0, 5).map((x) => (
              <li key={x.id}>
                <Link to={`/pessoas/${x.id}`}>{nome(x.id)}</Link>
                {x.meDeve > 0 && (
                  <span className={estilos.textoEntrada}>
                    <ArrowDownLeft aria-hidden /> {formatarReais(x.meDeve)}
                  </span>
                )}
                {x.devo > 0 && (
                  <span className={estilos.textoSaida}>
                    <ArrowUpRight aria-hidden /> {formatarReais(x.devo)}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <Link to="/pessoas" className={estilos.verTodos}>
            Ver pessoas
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
