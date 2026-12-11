import { type ItemHistorico, NOMES_ACAO, NOMES_ENTIDADE } from "@prumo/shared";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Button, Empty, Skeleton } from "antd";
import { Link } from "react-router";
import { api } from "../../lib/http.ts";
import { useSessao } from "../auth/api.ts";
import estilos from "./historico.module.css";

const diaPorExtenso = (iso: string) => {
  const texto = new Date(iso).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};
const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

/**
 * As alterações, agrupadas por dia. Sem filtro, tudo o que a pessoa fez; com `entidadeId`,
 * só as de um registro (ex.: na tela do lançamento).
 */
export function HistoricoLista(props: { entidade?: string; entidadeId?: string }) {
  const { data: eu } = useSessao();
  const consulta = useInfiniteQuery({
    // Sob "lancamentos": qualquer mudança em lançamento já recarrega o histórico.
    queryKey: ["lancamentos", "historico", props.entidade, props.entidadeId],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => {
      const filtro = new URLSearchParams({ pagina: String(pageParam) });
      if (props.entidade) filtro.set("entidade", props.entidade);
      if (props.entidadeId) filtro.set("entidadeId", props.entidadeId);
      return api<{ itens: ItemHistorico[]; temMais: boolean }>(`/historico?${filtro}`);
    },
    getNextPageParam: (ultima, paginas) => (ultima.temMais ? paginas.length + 1 : undefined),
  });
  const itens = consulta.data?.pages.flatMap((p) => p.itens) ?? [];

  if (consulta.isPending) return <Skeleton active paragraph={{ rows: 3 }} />;
  if (!itens.length) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nenhuma alteração ainda." />;
  }

  // Agrupa por dia (as datas já vêm da mais recente para a mais antiga).
  const dias: { dia: string; itens: ItemHistorico[] }[] = [];
  for (const item of itens) {
    const dia = new Date(item.quando).toDateString();
    const atual = dias.at(-1);
    if (atual?.dia === dia) atual.itens.push(item);
    else dias.push({ dia, itens: [item] });
  }

  return (
    <div className={estilos.historico}>
      {dias.map(({ dia, itens: doDia }) => (
        <section key={dia}>
          <h3>{diaPorExtenso(doDia[0]!.quando)}</h3>
          <ol>
            {doDia.map((item) => {
              const acao = NOMES_ACAO[item.acao] ?? item.acao;
              const oQue = props.entidadeId
                ? ""
                : ` ${NOMES_ENTIDADE[item.entidade] ?? item.entidade}`;
              return (
                <li key={item.id}>
                  <time>{hora(item.quando)}</time>
                  <span>
                    <strong>
                      {item.quem.id === eu?.id ? "" : `${item.quem.nome}: `}
                      {acao}
                      {oQue.toLowerCase()}
                    </strong>
                    {item.resumo &&
                      (item.link && !props.entidadeId ? (
                        <Link to={item.link}>{item.resumo}</Link>
                      ) : (
                        <small>{item.resumo}</small>
                      ))}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      {consulta.hasNextPage && (
        <Button loading={consulta.isFetchingNextPage} onClick={() => void consulta.fetchNextPage()}>
          Ver mais antigas
        </Button>
      )}
    </div>
  );
}
