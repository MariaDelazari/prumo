import {
  CLASSIFICACOES_LANCAMENTO,
  type Categoria,
  gerarParcelas,
  type Lancamento,
  lancamentoEdicaoSchema,
  lancamentoSchema,
  MAXIMO_PARCELAS,
  NATUREZAS_LANCAMENTO,
  type NaturezaLancamento,
  NOMES_CLASSIFICACAO_LANCAMENTO,
  NOMES_NATUREZA_LANCAMENTO,
} from "@prumo/shared";
import { Alert, App, Button, Form, Input, InputNumber, Segmented, Select, Switch } from "antd";
import { useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { CampoDinheiro } from "../../components/CampoDinheiro.tsx";
import { PaginaCadastro } from "../../components/PaginaCadastro.tsx";
import { SecaoFormulario } from "../../components/SecaoFormulario.tsx";
import { formatarData, formatarReais, hoje } from "../../lib/formatos.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { useCategorias } from "../categorias/api.ts";
import { useContas } from "../contas/api.ts";
import { usePessoas } from "../pessoas/api.ts";
import {
  useCancelarLancamento,
  useCriarLancamento,
  useEditarLancamento,
  useEstornar,
  useLancamento,
} from "./api.ts";
import { CamposPagamento } from "./CamposPagamento.tsx";
import estilos from "./formulario.module.css";
import { type AlvoBaixa, JanelaBaixa } from "./JanelaBaixa.tsx";
import { JanelaMotivo } from "./JanelaMotivo.tsx";
import pagina from "./LancamentoCadastroPage.module.css";
import { acaoBaixa, EtiquetaSituacao, emAberto, situacaoNaTela } from "./situacao.tsx";

const LISTA = "/lancamentos";

export function LancamentoCadastroPage() {
  const { id } = useParams();
  const novo = id === "novo";
  const { data: lancamento, isPending, isError } = useLancamento(novo ? null : (id ?? null));
  const navigate = useNavigate();
  const natureza = useSearchParams()[0].get("natureza") === "receita" ? "receita" : "despesa";

  const estado =
    novo || lancamento ? "pronto" : isPending && !isError ? "carregando" : "nao-encontrado";

  return (
    <PaginaCadastro
      voltar={{ para: LISTA, rotulo: "Lançamentos" }}
      titulo={novo ? "Novo lançamento" : (lancamento?.descricao ?? "Lançamento")}
      formulario="form-lancamento"
      estado={estado}
    >
      {novo ? (
        <FormularioNovo natureza={natureza} aoSalvar={() => navigate(LISTA)} />
      ) : (
        lancamento && <FormularioEdicao lancamento={lancamento} aoSalvar={() => navigate(LISTA)} />
      )}
    </PaginaCadastro>
  );
}

/** Categorias ativas do tipo, com as subcategorias logo abaixo da principal ("Casa › Luz"). */
function opcoesCategoria(categorias: Categoria[], tipo: NaturezaLancamento, atual?: string) {
  const usaveis = categorias.filter((c) => c.tipo === tipo && (c.ativa || c.id === atual));
  return usaveis
    .filter((c) => !c.paiId)
    .flatMap((principal) => [
      { value: principal.id, label: principal.nome },
      ...usaveis
        .filter((s) => s.paiId === principal.id)
        .map((s) => ({ value: s.id, label: `${principal.nome} › ${s.nome}` })),
    ]);
}

/** Descrição, categoria, pessoa, classificação e observação: iguais na criação e na edição. */
function CamposCabecalho({
  natureza,
  atual,
}: {
  natureza: NaturezaLancamento;
  atual?: Lancamento;
}) {
  const { data: categorias } = useCategorias();
  const { data: pessoas } = usePessoas();

  return (
    <>
      <div className={estilos.linha}>
        <Form.Item label="Categoria" name="categoriaId">
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Selecione a categoria"
            options={opcoesCategoria(categorias ?? [], natureza, atual?.categoriaId)}
          />
        </Form.Item>
        <Form.Item label={natureza === "despesa" ? "Para quem" : "De quem"} name="pessoaId">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Opcional"
            options={pessoas
              ?.filter((p) => p.ativa || p.id === atual?.pessoaId)
              .map((p) => ({ value: p.id, label: p.nome }))}
          />
        </Form.Item>
      </div>
      <Form.Item
        label="Classificação"
        name="classificacao"
        extra="Fixa se repete todo mês com valor parecido (aluguel); variável muda (mercado)."
      >
        <Segmented
          options={CLASSIFICACOES_LANCAMENTO.map((c) => ({
            value: c,
            label: NOMES_CLASSIFICACAO_LANCAMENTO[c],
          }))}
        />
      </Form.Item>
      <Form.Item label="Observação" name="observacao">
        <Input.TextArea
          maxLength={1000}
          autoSize={{ minRows: 2, maxRows: 6 }}
          placeholder="Opcional"
        />
      </Form.Item>
    </>
  );
}

interface ValoresNovo {
  natureza: NaturezaLancamento;
  descricao: string;
  data: string;
  valorTotal: number | null;
  quantidade: number | null;
  primeiroVencimento: string;
  categoriaId?: string;
  pessoaId?: string | null;
  classificacao: string;
  observacao?: string | null;
  jaPago: boolean;
  contaId?: string;
  formaPagamentoId?: string | null;
}

function FormularioNovo(props: { natureza: NaturezaLancamento; aoSalvar: () => void }) {
  const [form] = Form.useForm<ValoresNovo>();
  // Criada quando o formulário abre: clicar duas vezes em Salvar não duplica o lançamento.
  const [chave] = useState(() => crypto.randomUUID());
  const criar = useCriarLancamento();
  const dataAnterior = useRef(hoje());
  const { message } = App.useApp();
  const { data: contas } = useContas();
  const natureza = Form.useWatch("natureza", form) ?? props.natureza;
  const valorTotal = Form.useWatch("valorTotal", form) ?? 0;
  const quantidade = Form.useWatch("quantidade", form) ?? 1;
  const primeiroVencimento = Form.useWatch("primeiroVencimento", form) ?? hoje();
  const jaPago = Form.useWatch("jaPago", form) ?? true;
  const parcelas =
    valorTotal > 0 && quantidade >= 1 && quantidade <= MAXIMO_PARCELAS && primeiroVencimento
      ? gerarParcelas(valorTotal, quantidade, primeiroVencimento)
      : [];
  const unicaConta =
    contas?.filter((c) => c.ativa).length === 1 ? contas.find((c) => c.ativa) : null;

  function enviar(v: ValoresNovo) {
    const dados = validarFormulario(
      form,
      lancamentoSchema,
      {
        natureza: v.natureza,
        descricao: v.descricao,
        data: v.data,
        categoriaId: v.categoriaId,
        pessoaId: v.pessoaId ?? null,
        classificacao: v.classificacao,
        observacao: v.observacao ?? null,
        parcelas:
          v.valorTotal && v.valorTotal > 0 && v.quantidade
            ? gerarParcelas(v.valorTotal, v.quantidade, v.primeiroVencimento)
            : [{ vencimento: v.primeiroVencimento, valor: v.valorTotal ?? 0 }],
        pagamento: v.jaPago
          ? { contaId: v.contaId, formaPagamentoId: v.formaPagamentoId ?? null, data: v.data }
          : null,
      },
      // Os erros de parcelas e pagamento aparecem nos campos que a tela mostra.
      (caminho) =>
        caminho[0] === "parcelas"
          ? [caminho.at(-1) === "vencimento" ? "primeiroVencimento" : "valorTotal"]
          : caminho[0] === "pagamento"
            ? caminho.slice(1)
            : caminho,
    );
    if (!dados) return;
    criar.mutate(
      { chave, dados },
      {
        onSuccess: () => {
          message.success("Lançamento registrado.");
          props.aoSalvar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Form
      id="form-lancamento"
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={{
        natureza: props.natureza,
        data: hoje(),
        valorTotal: null,
        quantidade: 1,
        primeiroVencimento: hoje(),
        pessoaId: null,
        classificacao: "variavel",
        jaPago: true,
        contaId: unicaConta?.id,
        formaPagamentoId: null,
      }}
      onFinish={enviar}
      onValuesChange={(mudou: Partial<ValoresNovo>) => {
        // Categoria e forma de pagamento de despesa não servem para receita.
        if (mudou.natureza) form.setFieldsValue({ categoriaId: undefined, formaPagamentoId: null });
        // O vencimento acompanha a data enquanto ninguém mexer nele.
        if (mudou.data) {
          if (form.getFieldValue("primeiroVencimento") === dataAnterior.current) {
            form.setFieldValue("primeiroVencimento", mudou.data);
          }
          dataAnterior.current = mudou.data;
        }
      }}
    >
      <SecaoFormulario
        titulo="O que foi"
        descricao="Uma despesa sai do seu bolso; uma receita entra."
      >
        <Form.Item name="natureza">
          <Segmented
            block
            size="large"
            options={NATUREZAS_LANCAMENTO.map((n) => ({
              value: n,
              label: NOMES_NATUREZA_LANCAMENTO[n],
            }))}
          />
        </Form.Item>
        <div className={estilos.linha}>
          <Form.Item label="Descrição" name="descricao">
            <Input
              maxLength={150}
              placeholder={natureza === "despesa" ? "Ex.: Mercado do mês" : "Ex.: Salário"}
            />
          </Form.Item>
          <Form.Item label="Data" name="data">
            <Input type="date" />
          </Form.Item>
        </div>
        <CamposCabecalho natureza={natureza} />
      </SecaoFormulario>

      <SecaoFormulario
        titulo="Valor e parcelas"
        descricao="Parcelado: o total é dividido por mês; os centavos que sobram vão para as primeiras."
      >
        <div className={estilos.linhaTres}>
          <Form.Item label="Valor total" name="valorTotal">
            <CampoDinheiro />
          </Form.Item>
          <Form.Item label="Parcelas" name="quantidade">
            <InputNumber min={1} max={MAXIMO_PARCELAS} precision={0} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item
            label={quantidade > 1 ? "1º vencimento" : "Vencimento"}
            name="primeiroVencimento"
          >
            <Input type="date" />
          </Form.Item>
        </div>
        {parcelas.length > 1 && (
          <ol className={pagina.previa}>
            {parcelas.map((p, i) => (
              <li key={p.vencimento}>
                <span>
                  {i + 1}ª · {formatarData(p.vencimento)}
                </span>
                <strong>{formatarReais(p.valor)}</strong>
              </li>
            ))}
          </ol>
        )}
      </SecaoFormulario>

      <SecaoFormulario
        titulo={natureza === "despesa" ? "Pagamento" : "Recebimento"}
        descricao={
          quantidade > 1
            ? "Marcado, a 1ª parcela já sai como quitada na data do lançamento."
            : "Marcado, o valor já sai da conta (ou entra nela) na data do lançamento."
        }
      >
        <Form.Item
          name="jaPago"
          valuePropName="checked"
          label={natureza === "despesa" ? "Já está pago" : "Já recebi"}
        >
          <Switch />
        </Form.Item>
        {jaPago && <CamposPagamento natureza={natureza} />}
      </SecaoFormulario>
    </Form>
  );
}

interface ValoresEdicao {
  descricao: string;
  data: string;
  categoriaId: string;
  pessoaId?: string | null;
  classificacao: string;
  observacao?: string | null;
  parcelas: { id: string; vencimento: string; valor: number }[];
}

function FormularioEdicao({
  lancamento,
  aoSalvar,
}: {
  lancamento: Lancamento;
  aoSalvar: () => void;
}) {
  const [form] = Form.useForm<ValoresEdicao>();
  // Versão de quando a tela abriu. Pagar ou estornar aqui mesmo atualiza; outra aba, não.
  const [versao, setVersao] = useState(lancamento.versao);
  const [alvo, setAlvo] = useState<AlvoBaixa | null>(null);
  const [pedido, setPedido] = useState<
    { tipo: "cancelar" } | { tipo: "estornar"; baixaId: string } | null
  >(null);
  const editar = useEditarLancamento();
  const estornar = useEstornar();
  const cancelar = useCancelarLancamento();
  const { data: contas } = useContas();
  const { message } = App.useApp();
  const dia = hoje();
  const cancelado = !!lancamento.canceladoEm;
  const temPagamento = lancamento.parcelas.some((p) => p.valorPago > 0);
  const nomeConta = (id: string) => contas?.find((c) => c.id === id)?.nome ?? "";
  const pago = lancamento.natureza === "despesa" ? "Pago" : "Recebido";

  function enviar(v: ValoresEdicao) {
    const dados = validarFormulario(form, lancamentoEdicaoSchema, {
      ...v,
      pessoaId: v.pessoaId ?? null,
      observacao: v.observacao ?? null,
      versao,
    });
    if (!dados) return;
    editar.mutate(
      { id: lancamento.id, dados },
      {
        onSuccess: () => {
          message.success("Lançamento atualizado.");
          aoSalvar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  async function confirmarMotivo(motivo: string, chave: string) {
    if (!pedido) return;
    try {
      const atualizado =
        pedido.tipo === "cancelar"
          ? await cancelar.mutateAsync({ chave, id: lancamento.id, motivo, versao })
          : await estornar.mutateAsync({ chave, baixaId: pedido.baixaId, motivo });
      setVersao(atualizado.versao);
      message.success(pedido.tipo === "cancelar" ? "Lançamento cancelado." : "Estorno registrado.");
    } catch (erro) {
      message.error((erro as Error).message);
      throw erro;
    }
  }

  return (
    <>
      {cancelado && (
        <Alert
          type="warning"
          showIcon
          className={estilos.aviso}
          message="Lançamento cancelado"
          description={`Motivo: ${lancamento.motivoCancelamento}`}
        />
      )}
      <Form
        id="form-lancamento"
        form={form}
        layout="vertical"
        requiredMark={false}
        disabled={cancelado}
        initialValues={{
          ...lancamento,
          parcelas: lancamento.parcelas.map(({ id, vencimento, valor }) => ({
            id,
            vencimento,
            valor,
          })),
        }}
        onFinish={enviar}
      >
        <SecaoFormulario
          titulo={NOMES_NATUREZA_LANCAMENTO[lancamento.natureza]}
          descricao="Para trocar entre despesa e receita, cancele e lance de novo."
        >
          <div className={estilos.linha}>
            <Form.Item label="Descrição" name="descricao">
              <Input maxLength={150} />
            </Form.Item>
            <Form.Item label="Data" name="data">
              <Input type="date" />
            </Form.Item>
          </div>
          <CamposCabecalho natureza={lancamento.natureza} atual={lancamento} />
        </SecaoFormulario>

        <SecaoFormulario
          titulo={lancamento.parcelas.length > 1 ? "Parcelas" : "Vencimento e valor"}
          descricao={`Total de ${formatarReais(lancamento.valorTotal)}. Uma parcela não pode ficar menor do que já foi ${pago.toLowerCase()}.`}
        >
          <Form.List name="parcelas">
            {(campos) =>
              campos.map((campo, i) => {
                const parcela = lancamento.parcelas[i];
                if (!parcela) return null;
                return (
                  <div key={campo.key} className={pagina.parcela}>
                    <div className={pagina.cabecalhoParcela}>
                      <strong>
                        {lancamento.parcelas.length > 1
                          ? `Parcela ${parcela.numero} de ${lancamento.parcelas.length}`
                          : "Valor"}
                      </strong>
                      <EtiquetaSituacao
                        situacao={situacaoNaTela(parcela, dia)}
                        natureza={lancamento.natureza}
                      />
                      {emAberto(parcela) && !cancelado && (
                        <Button
                          size="small"
                          className={pagina.acao}
                          onClick={() =>
                            setAlvo({
                              parcelaId: parcela.id,
                              natureza: lancamento.natureza,
                              titulo:
                                lancamento.parcelas.length > 1
                                  ? `${lancamento.descricao} (${parcela.numero}/${lancamento.parcelas.length})`
                                  : lancamento.descricao,
                              falta: parcela.valor - parcela.valorPago,
                            })
                          }
                        >
                          {acaoBaixa(lancamento.natureza)}
                        </Button>
                      )}
                    </div>
                    <Form.Item name={[campo.name, "id"]} hidden>
                      <Input />
                    </Form.Item>
                    <div className={estilos.linha}>
                      <Form.Item label="Vencimento" name={[campo.name, "vencimento"]}>
                        <Input type="date" />
                      </Form.Item>
                      <Form.Item label="Valor" name={[campo.name, "valor"]}>
                        <CampoDinheiro />
                      </Form.Item>
                    </div>
                    {parcela.baixas.length > 0 && (
                      <ul className={pagina.baixas}>
                        {parcela.baixas.map((b) => (
                          <li key={b.id} className={b.anuladaEm ? pagina.estornada : undefined}>
                            <span>
                              {pago} {formatarReais(b.valor)} em {formatarData(b.data)} ·{" "}
                              {nomeConta(b.contaId)}
                              {b.anuladaEm && <small>Estornado: {b.motivoAnulacao}</small>}
                            </span>
                            {!b.anuladaEm && (
                              <Button
                                size="small"
                                type="link"
                                danger
                                onClick={() => setPedido({ tipo: "estornar", baixaId: b.id })}
                              >
                                Estornar
                              </Button>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })
            }
          </Form.List>
        </SecaoFormulario>

        {!cancelado && (
          <SecaoFormulario
            titulo="Cancelar lançamento"
            descricao={
              temPagamento
                ? "Para cancelar, estorne antes os pagamentos acima."
                : "Some das listas e do saldo, mas fica no histórico com o motivo."
            }
          >
            <Button danger disabled={temPagamento} onClick={() => setPedido({ tipo: "cancelar" })}>
              Cancelar lançamento
            </Button>
          </SecaoFormulario>
        )}
      </Form>

      <JanelaBaixa
        alvo={alvo}
        aoFechar={() => setAlvo(null)}
        aoConcluir={(atualizado) => setVersao(atualizado.versao)}
      />
      <JanelaMotivo
        pedido={
          pedido?.tipo === "cancelar"
            ? {
                titulo: "Cancelar lançamento",
                explicacao: "O lançamento sai das listas, mas continua no histórico com o motivo.",
                botao: "Cancelar lançamento",
              }
            : pedido
              ? {
                  titulo: "Estornar",
                  explicacao: "O valor volta para a conta e a parcela fica em aberto de novo.",
                  botao: "Estornar",
                }
              : null
        }
        aoConfirmar={confirmarMotivo}
        aoFechar={() => setPedido(null)}
      />
    </>
  );
}
