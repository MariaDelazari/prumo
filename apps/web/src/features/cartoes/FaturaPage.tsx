import { faltaNaFatura, type ItemFatura, situacaoFatura } from "@prumo/shared";
import { App, Button, Result, Skeleton, Table } from "antd";
import { ArrowLeft, Plus, WalletCards } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { CabecalhoPagina } from "../../components/CabecalhoPagina.tsx";
import { NomeTabela } from "../../components/TabelaCadastro.tsx";
import { formatarData, formatarReais, hoje, somarDias } from "../../lib/formatos.ts";
import { useCategorias } from "../categorias/api.ts";
import { useContas } from "../contas/api.ts";
import estilosForm from "../lancamentos/formulario.module.css";
import { JanelaMotivo } from "../lancamentos/JanelaMotivo.tsx";
import { useCartoes, useEstornarPagamentoFatura, useFatura } from "./api.ts";
import estilos from "./FaturaPage.module.css";
import { type AlvoFatura, JanelaPagarFatura } from "./JanelaPagarFatura.tsx";
import { EtiquetaFatura, tituloFatura } from "./situacao.tsx";
import { useAcesso } from "../auth/permissoes.ts";

const LISTA = "/lancamentos?filtro=faturas";

export function FaturaPage() {
  const { id } = useParams();
  const { data: fatura, isPending, isError } = useFatura(id);
  const { data: cartoes } = useCartoes();
  const { data: contas } = useContas();
  const { data: categorias } = useCategorias();
  const estornar = useEstornarPagamentoFatura();
  const pode = useAcesso();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const [alvo, setAlvo] = useState<AlvoFatura | null>(null);
  const [estornando, setEstornando] = useState<string | null>(null);

  if (isPending) return <Skeleton active />;
  if (isError || !fatura) {
    return (
      <Result
        status="404"
        title="Fatura não encontrada"
        extra={
          <Link to={LISTA}>
            <Button type="primary">Voltar para Lançamentos</Button>
          </Link>
        }
      />
    );
  }

  const cartao = cartoes?.find((c) => c.id === fatura.cartaoId);
  const titulo = tituloFatura(cartao?.nome ?? "do cartão", fatura.competencia);
  const falta = faltaNaFatura(fatura);
  const nomeConta = (contaId: string) => contas?.find((c) => c.id === contaId)?.nome ?? "";
  const nomeCategoria = (categoriaId: string | null) =>
    categorias?.find((c) => c.id === categoriaId)?.nome ?? "";

  async function confirmarEstorno(motivo: string, chave: string) {
    if (!estornando) return;
    try {
      await estornar.mutateAsync({ chave, pagamentoId: estornando, motivo });
      message.success("Pagamento estornado.");
    } catch (erro) {
      message.error((erro as Error).message);
      throw erro;
    }
  }

  return (
    <>
      <Link to={LISTA} className={estilos.voltar}>
        <ArrowLeft aria-hidden /> Lançamentos
      </Link>
      <CabecalhoPagina
        icone={<WalletCards />}
        titulo={titulo}
        descricao={`Fecha em ${formatarData(fatura.fechamento)} · vence em ${formatarData(fatura.vencimento)}`}
        acoes={
          <>
            {pode("lancamentos", "criar") && (
              <Button
                icon={<Plus className={estilos.icone} aria-hidden />}
                // Um dia antes do fechamento: a compra cai exatamente nesta fatura.
                onClick={() =>
                  navigate(
                    `/lancamentos/novo?cartao=${fatura.cartaoId}&data=${somarDias(fatura.fechamento, -1)}&filtro=faturas`,
                  )
                }
              >
                Lançar na fatura
              </Button>
            )}
            {falta > 0 && pode("lancamentos", "pagar") && (
              <Button
                type="primary"
                onClick={() =>
                  setAlvo({
                    faturaId: fatura.id,
                    titulo,
                    falta,
                    contaId: cartao?.contaId ?? null,
                  })
                }
              >
                Pagar fatura
              </Button>
            )}
          </>
        }
      />

      <section className={estilos.cartao}>
        <div className={estilos.topo}>
          <EtiquetaFatura situacao={situacaoFatura(fatura, hoje())} />
        </div>
        <dl className={estilosForm.resumo}>
          <div>
            <dt>Compras</dt>
            <dd>{formatarReais(fatura.compras)}</dd>
          </div>
          <div>
            <dt>Saldo anterior</dt>
            <dd>{formatarReais(fatura.saldoAnterior)}</dd>
          </div>
          <div>
            <dt>Pago</dt>
            <dd>{formatarReais(fatura.pago)}</dd>
          </div>
          <div>
            <dt>{fatura.transferido > 0 ? "Passou para a próxima" : "Falta"}</dt>
            <dd>{formatarReais(fatura.transferido > 0 ? fatura.transferido : falta)}</dd>
          </div>
        </dl>

        <h2 className={estilos.subtitulo}>Compras</h2>
        <Table<ItemFatura>
          rowKey="parcelaId"
          size="middle"
          pagination={false}
          dataSource={fatura.itens}
          locale={{ emptyText: "Nenhuma compra nesta fatura." }}
          onRow={(item) => ({
            onClick: () => navigate(`/lancamentos/${item.lancamentoId}`),
            className: estilos.linha,
          })}
          columns={[
            {
              title: "Data",
              key: "data",
              responsive: ["sm"],
              render: (_, item) => formatarData(item.data),
            },
            {
              title: "Descrição",
              key: "descricao",
              render: (_, item) => (
                <NomeTabela
                  nome={item.descricao}
                  detalhe={[
                    nomeCategoria(item.categoriaId),
                    item.totalParcelas > 1 && `Parcela ${item.numero} de ${item.totalParcelas}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                />
              ),
            },
            {
              title: "Valor",
              key: "valor",
              align: "right",
              render: (_, item) => <strong>{formatarReais(item.valor)}</strong>,
            },
          ]}
          summary={() =>
            fatura.saldoAnterior > 0 && (
              <Table.Summary.Row>
                <Table.Summary.Cell index={0} colSpan={2}>
                  Saldo anterior (o que faltou da fatura passada)
                </Table.Summary.Cell>
                <Table.Summary.Cell index={1} align="right">
                  <strong>{formatarReais(fatura.saldoAnterior)}</strong>
                </Table.Summary.Cell>
              </Table.Summary.Row>
            )
          }
        />

        {fatura.pagamentos.length > 0 && (
          <>
            <h2 className={estilos.subtitulo}>Pagamentos</h2>
            <ul className={estilos.pagamentos}>
              {fatura.pagamentos.map((p) => (
                <li key={p.id} className={p.anuladaEm ? estilos.estornado : undefined}>
                  <span>
                    {formatarReais(p.valor)} em {formatarData(p.data)} · {nomeConta(p.contaId)}
                    {p.anuladaEm && <small>Estornado: {p.motivoAnulacao}</small>}
                  </span>
                  {!p.anuladaEm && pode("lancamentos", "estornar") && (
                    <Button size="small" type="link" danger onClick={() => setEstornando(p.id)}>
                      Estornar
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <JanelaPagarFatura alvo={alvo} aoFechar={() => setAlvo(null)} />
      <JanelaMotivo
        pedido={
          estornando
            ? {
                titulo: "Estornar pagamento",
                explicacao: "O valor volta para a conta e a fatura fica em aberto de novo.",
                botao: "Estornar",
              }
            : null
        }
        aoConfirmar={confirmarEstorno}
        aoFechar={() => setEstornando(null)}
      />
    </>
  );
}
