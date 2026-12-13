import { somarMeses } from "@prumo/shared";
import { App, Button, Empty, Skeleton } from "antd";
import { ChevronLeft, ChevronRight, Copy, PiggyBank } from "lucide-react";
import { useState } from "react";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { CampoDinheiro } from "../../components/CampoDinheiro.tsx";
import { api } from "../../lib/http.ts";
import { formatarReais, hoje, nomeMes, periodoDoMes } from "../../lib/formatos.ts";
import type { ItemOrcamento } from "@prumo/shared";
import { useCategorias } from "../categorias/api.ts";
import { IconeCategoriaVisual } from "../categorias/visual.tsx";
import { useRelatorioCategorias } from "../relatorios/api.ts";
import { useOrcamento, useSalvarOrcamento } from "./api.ts";
import estilos from "./OrcamentoPage.module.css";
import { useAcesso } from "../auth/permissoes.ts";

/** Limite por categoria (em centavos); sem valor, a categoria fica fora do orçamento. */
type Limites = Record<string, number | null>;

const deItens = (itens: ItemOrcamento[]): Limites =>
  Object.fromEntries(itens.map((i) => [i.categoriaId, i.limite]));

export function OrcamentoPage() {
  const [mes, setMes] = useState(hoje().slice(0, 7));
  const { data: categorias } = useCategorias();
  const { data: salvo, isPending } = useOrcamento(mes);
  const { data: gastos } = useRelatorioCategorias(periodoDoMes(mes));
  const salvar = useSalvarOrcamento();
  const podeEditar = useAcesso()("orcamento", "editar");
  const { message } = App.useApp();
  // O que foi editado vale só para o mês em que foi editado; sem edição, mostra o gravado.
  const [editado, setEditado] = useState<{ mes: string; limites: Limites } | null>(null);
  const limites = editado?.mes === mes ? editado.limites : deItens(salvo ?? []);
  const setLimites = (novos: Limites) => setEditado({ mes, limites: novos });

  const principais =
    categorias?.filter((c) => c.tipo === "despesa" && !c.paiId && (c.ativa || limites[c.id])) ?? [];
  const gastoDe = (id: string) => gastos?.find((g) => g.categoriaId === id)?.total ?? 0;
  const itens = Object.entries(limites).flatMap(([categoriaId, limite]) =>
    limite ? [{ categoriaId, limite }] : [],
  );
  const totalLimite = itens.reduce((s, i) => s + i.limite, 0);
  const totalGasto = itens.reduce((s, i) => s + gastoDe(i.categoriaId), 0);
  const mudou = JSON.stringify(deItens(salvo ?? [])) !== JSON.stringify(deItens(itens));
  const trocar = (n: number) => setMes(somarMeses(`${mes}-01`, n).slice(0, 7));

  async function copiarAnterior() {
    const anterior = somarMeses(`${mes}-01`, -1).slice(0, 7);
    const itensAnteriores = await api<ItemOrcamento[]>(`/orcamentos/${anterior}`);
    if (!itensAnteriores.length) {
      message.info(`${nomeMes(anterior)} não tem orçamento.`);
      return;
    }
    setLimites(deItens(itensAnteriores));
    message.success(`Limites de ${nomeMes(anterior)} copiados. Confira e salve.`);
  }

  return (
    <>
      <CabecalhoPagina
        icone={<PiggyBank />}
        titulo="Orçamento"
        descricao="Quanto você quer gastar em cada categoria no mês, e quanto já foi."
        acoes={
          podeEditar && (
            <>
              <Button
                icon={<Copy className={estilos.icone} aria-hidden />}
                onClick={copiarAnterior}
              >
                Copiar do mês anterior
              </Button>
              <Button
                type="primary"
                disabled={!mudou}
                loading={salvar.isPending}
                onClick={() =>
                  salvar.mutate(
                    { mes, dados: { itens } },
                    {
                      onSuccess: () => {
                        setEditado(null);
                        message.success("Orçamento salvo.");
                      },
                      onError: (erro) => message.error(erro.message),
                    },
                  )
                }
              >
                Salvar
              </Button>
            </>
          )
        }
      />

      <section className={estilos.cartao}>
        <header className={estilos.cabecalho}>
          <div className={estilos.navegador}>
            <Button
              type="text"
              icon={<ChevronLeft />}
              aria-label="Mês anterior"
              onClick={() => trocar(-1)}
            />
            <strong>{nomeMes(mes)}</strong>
            <Button
              type="text"
              icon={<ChevronRight />}
              aria-label="Próximo mês"
              onClick={() => trocar(1)}
            />
          </div>
          {totalLimite > 0 && (
            <span className={estilos.resumo}>
              Gasto {formatarReais(totalGasto)} de {formatarReais(totalLimite)}
            </span>
          )}
        </header>

        {isPending ? (
          <Skeleton active />
        ) : !principais.length ? (
          <Empty description="Cadastre categorias de despesa para montar o orçamento." />
        ) : (
          <ul className={estilos.linhas}>
            {principais.map((c) => {
              const limite = limites[c.id] ?? null;
              const gasto = gastoDe(c.id);
              const parte = limite ? Math.min(100, (gasto / limite) * 100) : 0;
              const passou = !!limite && gasto > limite;
              return (
                <li key={c.id}>
                  <IconeCategoriaVisual icone={c.icone} cor={c.cor} tamanho={36} />
                  <div className={estilos.info}>
                    <div className={estilos.topo}>
                      <strong>{c.nome}</strong>
                      <span className={passou ? estilos.passou : undefined}>
                        {limite
                          ? passou
                            ? `Passou ${formatarReais(gasto - limite)}`
                            : `Restam ${formatarReais(limite - gasto)}`
                          : `Gasto ${formatarReais(gasto)}`}
                      </span>
                    </div>
                    <div className={estilos.trilho}>
                      <span
                        className={passou ? estilos.barraPassou : estilos.barra}
                        style={{ width: `${parte}%` }}
                      />
                    </div>
                  </div>
                  <div className={estilos.campo}>
                    <CampoDinheiro
                      aria-label={`Limite de ${c.nome}`}
                      disabled={!podeEditar}
                      value={limite}
                      onChange={(valor) => setLimites({ ...limites, [c.id]: valor || null })}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
