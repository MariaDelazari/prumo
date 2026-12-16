import {
  gerarParcelas,
  type Lancamento,
  lancamentoEdicaoSchema,
  lancamentoSchema,
  recorrenciaSchema,
  MAXIMO_PARCELAS,
  ehEmprestimo,
  faturaDaCompra,
  NATUREZAS_LANCAMENTO,
  type NaturezaLancamento,
  NOMES_NATUREZA_LANCAMENTO,
  pagamentoSai,
} from "@prumo/shared";
import {
  Alert,
  App,
  Button,
  Form,
  Grid,
  Input,
  InputNumber,
  Segmented,
  Select,
  Switch,
} from "antd";
import { useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { CampoDinheiro } from "../../components/CampoDinheiro.tsx";
import { PaginaCadastro } from "../../components/PaginaCadastro.tsx";
import { SecaoFormulario } from "../../components/SecaoFormulario.tsx";
import { useAcesso } from "../auth/permissoes.ts";
import { diasEntre, formatarData, formatarReais, hoje, somarDias } from "../../lib/formatos.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { useContas } from "../contas/api.ts";
import { useCriarRecorrencia } from "../recorrencias/api.ts";
import {
  aoMudarFrequencia,
  CamposRepeticao,
  dadosRepeticao,
  REPETICAO_INICIAL,
  type ValoresRepeticao,
} from "../recorrencias/CamposRepeticao.tsx";
import {
  useCancelarLancamento,
  useExcluirLancamento,
  usePerdaEmprestimo,
  useCriarLancamento,
  useEditarLancamento,
  useEstornar,
  useLancamento,
} from "./api.ts";
import { Anexos } from "../anexos/Anexos.tsx";
import { HistoricoLista } from "../historico/HistoricoLista.tsx";
import { useCartoes } from "../cartoes/api.ts";
import { tituloFatura } from "../cartoes/situacao.tsx";
import { CamposCabecalho } from "./CamposCabecalho.tsx";
import { CamposPagamento } from "./CamposPagamento.tsx";
import estilos from "./formulario.module.css";
import { type AlvoBaixa, JanelaBaixa } from "./JanelaBaixa.tsx";
import { JanelaMotivo } from "./JanelaMotivo.tsx";
import pagina from "./LancamentoCadastroPage.module.css";
import { acaoBaixa, EtiquetaSituacao, emAberto, situacaoNaTela } from "./situacao.tsx";

const LISTA = "/lancamentos";

/** Vencimento mais antigo que isto quase sempre é o ano digitado errado (ex.: 2026 no lugar de 2027). */
const DIAS_PARA_DESCONFIAR = 60;

/**
 * Antes de salvar: se algum vencimento ficou muito no passado, pergunta (a conta já nasceria
 * vencida). Sem nada suspeito, salva direto.
 */
function conferirVencimentos(
  modal: ReturnType<typeof App.useApp>["modal"],
  vencimentos: (string | null | undefined)[],
  salvar: () => void,
) {
  const dia = hoje();
  const antigo = vencimentos
    .filter((v): v is string => !!v && v < somarDias(dia, -DIAS_PARA_DESCONFIAR))
    .sort()[0];
  if (!antigo) return salvar();
  const meses = Math.round(diasEntre(antigo, dia) / 30);
  modal.confirm({
    title: "Confira o ano do vencimento",
    content: `${formatarData(antigo)} foi há ${meses} ${meses === 1 ? "mês" : "meses"}. Se é uma conta antiga, pode salvar: ela entra como vencida (ou marque que já está paga). Se o ano saiu errado, corrija antes.`,
    okText: "Salvar assim",
    cancelText: "Corrigir a data",
    onOk: salvar,
  });
}
export function LancamentoCadastroPage() {
  const { id } = useParams();
  const novo = id === "novo";
  const { data: lancamento, isPending, isError } = useLancamento(novo ? null : (id ?? null));
  const navigate = useNavigate();
  // Vindo de um filtro (ex.: "A pagar"), o formulário já abre preparado para ele.
  const [parametros] = useSearchParams();
  const pedida = parametros.get("natureza");
  const natureza: NaturezaLancamento = NATUREZAS_LANCAMENTO.find((n) => n === pedida) ?? "despesa";
  const jaPago = parametros.get("pago") !== "nao";
  // "Lançar na fatura": já vem com o cartão e uma data que cai naquela fatura.
  const cartaoId = parametros.get("cartao") ?? undefined;
  const data = parametros.get("data")?.match(/^\d{4}-\d{2}-\d{2}$/)?.[0];
  const filtro = parametros.get("filtro");
  const lista = filtro ? `${LISTA}?filtro=${encodeURIComponent(filtro)}` : LISTA;

  const estado =
    novo || lancamento ? "pronto" : isPending && !isError ? "carregando" : "nao-encontrado";

  return (
    <PaginaCadastro
      voltar={{ para: lista, rotulo: "Lançamentos" }}
      titulo={novo ? "Nova conta" : (lancamento?.descricao ?? "Lançamento")}
      formulario="form-lancamento"
      estado={estado}
    >
      {novo ? (
        <FormularioNovo
          natureza={natureza}
          jaPago={jaPago}
          cartaoId={cartaoId}
          data={data}
          aoSalvar={() => navigate(lista)}
        />
      ) : (
        lancamento && <FormularioEdicao lancamento={lancamento} aoSalvar={() => navigate(LISTA)} />
      )}
    </PaginaCadastro>
  );
}

/** O que entra no formulário de nova conta (a natureza sai de lado + empréstimo). */
interface ValoresNovo extends ValoresRepeticao {
  lado: "pagar" | "receber";
  /** A pagar: dinheiro que peguei emprestado. A receber: dinheiro que emprestei. */
  emprestimo: boolean;
  /** Repete: vira uma conta recorrente (o Prumo cria cada mês sozinho). */
  repete: boolean;
  descricao: string;
  data: string;
  valorTotal: number | null;
  /** Só no empréstimo. */
  valorEmprestado?: number | null;
  quantidade: number | null;
  primeiroVencimento: string;
  categoriaId?: string;
  pessoaId?: string | null;
  classificacao?: string;
  observacao?: string | null;
  jaPago: boolean;
  contaId?: string;
  formaPagamentoId?: string | null;
  /** Só na despesa: pagou pela conta (ou dinheiro) ou no cartão de crédito. */
  meio?: "conta" | "cartao";
  cartaoId?: string;
}

/** A natureza que o lançamento grava, a partir das perguntas do formulário. */
function naturezaDe(lado: ValoresNovo["lado"], emprestimo: boolean): NaturezaLancamento {
  if (emprestimo) return lado === "pagar" ? "emprestimo_tomado" : "emprestimo_concedido";
  return lado === "pagar" ? "despesa" : "receita";
}

function FormularioNovo(props: {
  natureza: NaturezaLancamento;
  jaPago: boolean;
  cartaoId?: string;
  data?: string;
  aoSalvar: () => void;
}) {
  const [form] = Form.useForm<ValoresNovo>();
  const celular = !Grid.useBreakpoint().sm;
  // Criada quando o formulário abre: clicar duas vezes em Salvar não duplica o lançamento.
  const [chave] = useState(() => crypto.randomUUID());
  const criar = useCriarLancamento();
  const criarRecorrencia = useCriarRecorrencia();
  const dataAnterior = useRef(hoje());
  const { message, modal } = App.useApp();
  const { data: contas } = useContas();
  const ladoInicial = pagamentoSai(props.natureza) ? "pagar" : "receber";
  const lado = Form.useWatch("lado", form) ?? ladoInicial;
  const perguntaEmprestimo =
    lado === "pagar"
      ? "É dinheiro que peguei emprestado (eu devo)"
      : "É dinheiro que emprestei (me devem)";
  const emprestimo = Form.useWatch("emprestimo", form) ?? ehEmprestimo(props.natureza);
  const repete = (Form.useWatch("repete", form) ?? false) && !emprestimo;
  const natureza = naturezaDe(lado, emprestimo);
  const repeticao = Form.useWatch([], form) as Partial<ValoresNovo> | undefined;
  const valorEmprestado = Form.useWatch("valorEmprestado", form) ?? 0;
  // No empréstimo, sem total a devolver informado, devolve-se o mesmo valor (sem juros).
  const valorTotal = Form.useWatch("valorTotal", form) || (emprestimo ? valorEmprestado : 0);
  const juros = emprestimo && valorEmprestado > 0 ? valorTotal - valorEmprestado : 0;
  // De que lado o dinheiro anda agora: no empréstimo, sai quando você empresta.
  const saida = emprestimo ? natureza === "emprestimo_concedido" : pagamentoSai(natureza);
  const quantidade = Form.useWatch("quantidade", form) ?? 1;
  const primeiroVencimento = Form.useWatch("primeiroVencimento", form) ?? hoje();
  const jaPago = Form.useWatch("jaPago", form) ?? true;
  const { data: cartoes } = useCartoes();
  const cartoesAtivos = cartoes?.filter((c) => c.ativa) ?? [];
  const meio = Form.useWatch("meio", form);
  const cartaoEscolhido = Form.useWatch("cartaoId", form);
  const noCartao = natureza === "despesa" && meio === "cartao";
  const cartao = cartoes?.find((c) => c.id === cartaoEscolhido);
  const dataCompra = Form.useWatch("data", form) ?? hoje();
  const parcelas =
    valorTotal > 0 && quantidade >= 1 && quantidade <= MAXIMO_PARCELAS && primeiroVencimento
      ? gerarParcelas(valorTotal, quantidade, primeiroVencimento)
      : [];
  /** No cartão, cada parcela vence com a fatura em que cai. */
  const quando = (vencimento: string, i: number) => {
    if (!noCartao || !cartao) return formatarData(vencimento);
    const fatura = faturaDaCompra(cartao, dataCompra, i);
    return `${tituloFatura(cartao.nome, fatura.competencia).replace("Fatura ", "fatura ")} (vence ${formatarData(fatura.vencimento)})`;
  };
  const unicaConta =
    contas?.filter((c) => c.ativa).length === 1 ? contas.find((c) => c.ativa) : null;

  function enviar(v: ValoresNovo) {
    if (repete) {
      const regra = validarFormulario(
        form,
        recorrenciaSchema,
        {
          natureza: lado === "pagar" ? "despesa" : "receita",
          descricao: v.descricao,
          categoriaId: v.categoriaId,
          pessoaId: v.pessoaId ?? null,
          classificacao: v.classificacao,
          observacao: v.observacao ?? null,
          valor: v.valorTotal ?? 0,
          ...dadosRepeticao(v),
        },
        (caminho) => (caminho[0] === "valor" ? ["valorTotal"] : caminho),
      );
      if (!regra) return;
      conferirVencimentos(modal, [regra.inicio], () =>
        criarRecorrencia.mutate(
          { chave, dados: regra },
          {
            onSuccess: () => {
              message.success("Conta recorrente criada. Os próximos meses já aparecem na lista.");
              props.aoSalvar();
            },
            onError: (erro) => message.error(erro.message),
          },
        ),
      );
      return;
    }
    const total = v.valorTotal || (emprestimo ? (v.valorEmprestado ?? 0) : 0);
    const dados = validarFormulario(
      form,
      lancamentoSchema,
      {
        natureza,
        descricao: v.descricao,
        data: v.data,
        categoriaId: emprestimo ? null : v.categoriaId,
        pessoaId: v.pessoaId ?? null,
        classificacao: emprestimo ? null : v.classificacao,
        observacao: v.observacao ?? null,
        valorEmprestado: emprestimo ? (v.valorEmprestado ?? null) : null,
        cartaoId: noCartao ? (v.cartaoId ?? null) : null,
        parcelas:
          total > 0 && v.quantidade
            ? gerarParcelas(total, v.quantidade, v.primeiroVencimento)
            : [{ vencimento: v.primeiroVencimento, valor: total }],
        // No empréstimo, a conta é obrigatória: é de onde o dinheiro sai (ou onde entra).
        // No cartão, nada sai da conta agora: a compra é paga junto com a fatura.
        pagamento:
          !noCartao && (emprestimo || v.jaPago)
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
    conferirVencimentos(modal, [dados.parcelas[0]?.vencimento], () =>
      criar.mutate(
        { chave, dados },
        {
          onSuccess: () => {
            message.success("Lançamento registrado.");
            props.aoSalvar();
          },
          onError: (erro) => message.error(erro.message),
        },
      ),
    );
  }

  return (
    <Form
      id="form-lancamento"
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={{
        lado: ladoInicial,
        emprestimo: ehEmprestimo(props.natureza),
        repete: false,
        ...REPETICAO_INICIAL,
        inicio: props.data ?? hoje(),
        data: props.data ?? hoje(),
        valorTotal: null,
        valorEmprestado: null,
        quantidade: 1,
        primeiroVencimento: props.data ?? hoje(),
        pessoaId: null,
        classificacao: "variavel",
        jaPago: props.jaPago,
        contaId: unicaConta?.id,
        formaPagamentoId: null,
        meio: props.cartaoId ? "cartao" : "conta",
        cartaoId:
          props.cartaoId ??
          (cartoes?.filter((c) => c.ativa).length === 1 ? cartoes[0]?.id : undefined),
      }}
      onFinish={enviar}
      onValuesChange={(mudou: Partial<ValoresNovo>) => {
        // Categoria e forma de pagamento de despesa não servem para receita.
        if (mudou.lado !== undefined || mudou.emprestimo !== undefined) {
          form.setFieldsValue({ categoriaId: undefined, formaPagamentoId: null });
        }
        if (mudou.frequencia) aoMudarFrequencia(form, mudou.frequencia);
        // O vencimento acompanha a data enquanto ninguém mexer nele.
        if (mudou.data) {
          if (form.getFieldValue("primeiroVencimento") === dataAnterior.current) {
            form.setFieldValue("primeiroVencimento", mudou.data);
          }
          dataAnterior.current = mudou.data;
        }
      }}
    >
      <SecaoFormulario>
        <Form.Item
          name="lado"
          className={pagina.lado}
          extra={
            emprestimo
              ? "Empréstimo não é despesa nem receita: vira algo a pagar (ou a receber) da pessoa."
              : lado === "pagar"
                ? "Dinheiro que sai do seu bolso: contas, compras, boletos."
                : "Dinheiro que entra: salário, vendas, o que alguém te paga."
          }
        >
          <Segmented
            block
            size="large"
            options={[
              { value: "pagar", label: "A pagar" },
              { value: "receber", label: "A receber" },
            ]}
          />
        </Form.Item>
        <div className={pagina.perguntas}>
          <Form.Item name="emprestimo" valuePropName="checked" noStyle>
            <Switch aria-label={perguntaEmprestimo} />
          </Form.Item>
          <span>{perguntaEmprestimo}</span>
        </div>
        {!emprestimo && (
          <Form.Item name="repete" className={pagina.repete}>
            <Segmented
              options={[
                { value: false, label: "Só uma vez" },
                { value: true, label: celular ? "Repete" : "Repete (aluguel, salário...)" },
              ]}
            />
          </Form.Item>
        )}
        <div className={estilos.linha}>
          <Form.Item label="Descrição" name="descricao">
            <Input
              maxLength={150}
              placeholder={
                emprestimo
                  ? "Ex.: Empréstimo para o João"
                  : natureza === "despesa"
                    ? "Ex.: Mercado do mês"
                    : "Ex.: Salário"
              }
            />
          </Form.Item>
          {repete ? (
            <Form.Item
              label="Valor"
              name="valorTotal"
              extra="Se muda todo mês (luz, água), use a média e corrija quando a conta chegar."
            >
              <CampoDinheiro />
            </Form.Item>
          ) : (
            <Form.Item label="Data" name="data">
              <Input type="date" />
            </Form.Item>
          )}
        </div>
        <CamposCabecalho natureza={natureza} />
      </SecaoFormulario>

      {repete ? (
        <SecaoFormulario
          empilhada
          titulo="Quando repete"
          descricao="O Prumo deixa criados este mês e os próximos 2, para aparecerem em A pagar ou A receber."
        >
          <CamposRepeticao valores={repeticao} />
        </SecaoFormulario>
      ) : (
        <>
          <SecaoFormulario
            empilhada
            titulo="Valor e parcelas"
            descricao={
              emprestimo
                ? "O total a devolver inclui os juros. Ele é dividido nas parcelas, uma por mês."
                : "Parcelado: o total é dividido por mês; os centavos que sobram vão para as primeiras."
            }
          >
            {emprestimo && (
              <div className={estilos.linha}>
                <Form.Item label="Valor emprestado" name="valorEmprestado">
                  <CampoDinheiro />
                </Form.Item>
                <Form.Item
                  label="Total a devolver"
                  name="valorTotal"
                  extra={
                    juros > 0
                      ? `Juros de ${formatarReais(juros)} (${((juros / valorEmprestado) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%).`
                      : "Com os juros. Vazio: o mesmo valor emprestado."
                  }
                >
                  <CampoDinheiro />
                </Form.Item>
              </div>
            )}
            <div className={emprestimo || noCartao ? estilos.linha : estilos.linhaTres}>
              {!emprestimo && (
                <Form.Item label="Valor total" name="valorTotal">
                  <CampoDinheiro />
                </Form.Item>
              )}
              <Form.Item label="Parcelas" name="quantidade">
                <InputNumber
                  min={1}
                  max={MAXIMO_PARCELAS}
                  precision={0}
                  style={{ width: "100%" }}
                />
              </Form.Item>
              {/* No cartão, o vencimento é o da fatura: não se escolhe. */}
              {!noCartao && (
                <Form.Item
                  label={quantidade > 1 ? "1º vencimento" : "Vencimento"}
                  name="primeiroVencimento"
                >
                  <Input type="date" />
                </Form.Item>
              )}
            </div>
            {(parcelas.length > 1 || (noCartao && cartao && parcelas.length > 0)) && (
              <ol className={pagina.previa}>
                {parcelas.map((p, i) => (
                  <li key={p.vencimento}>
                    <span>
                      {i + 1}ª · {quando(p.vencimento, i)}
                    </span>
                    <strong>{formatarReais(p.valor)}</strong>
                  </li>
                ))}
              </ol>
            )}
          </SecaoFormulario>

          {emprestimo ? (
            <SecaoFormulario
              empilhada
              titulo={saida ? "De onde saiu o dinheiro" : "Onde entrou o dinheiro"}
              descricao="Na data do empréstimo. As parcelas você recebe (ou paga) depois, como qualquer conta."
            >
              <CamposPagamento saida={saida} />
            </SecaoFormulario>
          ) : (
            <SecaoFormulario
              empilhada
              titulo={saida ? "Pagamento" : "Recebimento"}
              descricao={
                noCartao
                  ? "No cartão, nada sai da conta agora: as parcelas entram nas faturas e são pagas com elas."
                  : quantidade > 1
                    ? "Marcado, a 1ª parcela já sai como quitada na data do lançamento."
                    : "Marcado, o valor já sai da conta (ou entra nela) na data do lançamento."
              }
            >
              {natureza === "despesa" && cartoesAtivos.length > 0 && (
                <Form.Item name="meio">
                  <Segmented
                    options={[
                      { value: "conta", label: "Conta ou dinheiro" },
                      { value: "cartao", label: "Cartão de crédito" },
                    ]}
                  />
                </Form.Item>
              )}
              {noCartao ? (
                <Form.Item label="Cartão" name="cartaoId">
                  <Select
                    placeholder="Selecione o cartão"
                    options={cartoesAtivos.map((c) => ({
                      value: c.id,
                      label: c.final ? `${c.nome} · final ${c.final}` : c.nome,
                    }))}
                  />
                </Form.Item>
              ) : (
                <>
                  <Form.Item
                    name="jaPago"
                    valuePropName="checked"
                    label={saida ? "Já está pago" : "Já recebi"}
                  >
                    <Switch />
                  </Form.Item>
                  {jaPago && <CamposPagamento saida={saida} />}
                </>
              )}
            </SecaoFormulario>
          )}
        </>
      )}
    </Form>
  );
}

interface ValoresEdicao {
  descricao: string;
  data: string;
  categoriaId?: string | null;
  pessoaId?: string | null;
  classificacao?: string | null;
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
    { tipo: "cancelar" } | { tipo: "perder" } | { tipo: "estornar"; baixaId: string } | null
  >(null);
  const editar = useEditarLancamento();
  const estornar = useEstornar();
  const cancelar = useCancelarLancamento();
  const perda = usePerdaEmprestimo();
  const { data: contas } = useContas();
  // Pagar, estornar e cancelar só aparecem para quem tem a ação liberada.
  const pode = useAcesso();
  const { message, modal } = App.useApp();
  const dia = hoje();
  const cancelado = !!lancamento.canceladoEm;
  const perdido = !!lancamento.perda;
  // Só o empréstimo que você fez, com algo ainda a receber, pode ser dado como perdido.
  const podePerder =
    lancamento.natureza === "emprestimo_concedido" &&
    !cancelado &&
    !perdido &&
    lancamento.parcelas.some(emAberto);
  const temPagamento = lancamento.parcelas.some((p) => p.valorPago > 0);
  // Nunca mexeu em dinheiro (nem pagamento estornado): pode ser excluído de vez.
  const semHistoricoDeDinheiro =
    !lancamento.desembolso && lancamento.parcelas.every((p) => p.baixas.length === 0);
  const excluir = useExcluirLancamento();

  function confirmarExclusao() {
    modal.confirm({
      title: `Excluir "${lancamento.descricao}"?`,
      content: "Some de tudo: listas, totais e relatórios. Fica só um registro nos Logs.",
      okText: "Excluir",
      okButtonProps: { danger: true },
      cancelText: "Voltar",
      onOk: () =>
        excluir.mutateAsync(lancamento.id).then(
          () => {
            message.success("Lançamento excluído.");
            aoSalvar();
          },
          (erro: Error) => message.error(erro.message),
        ),
    });
  }
  const nomeConta = (id: string) => contas?.find((c) => c.id === id)?.nome ?? "";
  const pago = pagamentoSai(lancamento.natureza) ? "Pago" : "Recebido";
  const emprestimo = ehEmprestimo(lancamento.natureza);
  const { valorEmprestado, desembolso } = lancamento;

  function enviar(v: ValoresEdicao) {
    const dados = validarFormulario(form, lancamentoEdicaoSchema, {
      ...v,
      // No empréstimo, categoria e classificação nem aparecem na tela.
      categoriaId: v.categoriaId ?? null,
      classificacao: v.classificacao ?? null,
      pessoaId: v.pessoaId ?? null,
      observacao: v.observacao ?? null,
      versao,
    });
    if (!dados) return;
    // Só pergunta pelo vencimento que mudou agora (uma conta antiga continua antiga sem aviso).
    const mudados = dados.parcelas
      .filter((p) => lancamento.parcelas.find((a) => a.id === p.id)?.vencimento !== p.vencimento)
      .map((p) => p.vencimento);
    conferirVencimentos(modal, mudados, () =>
      editar.mutate(
        { id: lancamento.id, dados },
        {
          onSuccess: () => {
            message.success("Lançamento atualizado.");
            aoSalvar();
          },
          onError: (erro) => message.error(erro.message),
        },
      ),
    );
  }

  async function confirmarMotivo(motivo: string, chave: string) {
    if (!pedido) return;
    try {
      const atualizado =
        pedido.tipo === "cancelar"
          ? await cancelar.mutateAsync({ chave, id: lancamento.id, motivo, versao })
          : pedido.tipo === "perder"
            ? await perda.mutateAsync({ chave, id: lancamento.id, motivo, versao })
            : await estornar.mutateAsync({ chave, baixaId: pedido.baixaId, motivo });
      setVersao(atualizado.versao);
      message.success(
        pedido.tipo === "cancelar"
          ? "Lançamento cancelado."
          : pedido.tipo === "perder"
            ? "Empréstimo dado como perdido."
            : "Estorno registrado.",
      );
    } catch (erro) {
      message.error((erro as Error).message);
      throw erro;
    }
  }

  function desfazerPerda() {
    perda.mutate(
      { chave: crypto.randomUUID(), id: lancamento.id, versao },
      {
        onSuccess: (atualizado) => {
          setVersao(atualizado.versao);
          message.success("O empréstimo voltou a ser cobrado.");
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <>
      {lancamento.perda && (
        <Alert
          type="warning"
          showIcon
          className={estilos.aviso}
          message={`Dado como perdido em ${formatarData(lancamento.perda.data)}`}
          description={`${formatarReais(lancamento.perda.valor)} do emprestado não voltou e entrou como despesa. Motivo: ${lancamento.perda.motivo}`}
          action={
            pode("lancamentos", "cancelar") && (
              <Button size="small" loading={perda.isPending} onClick={desfazerPerda}>
                Desfazer
              </Button>
            )
          }
        />
      )}
      {lancamento.cartaoId && (
        <Alert
          type="info"
          showIcon
          className={estilos.aviso}
          message="Compra no cartão de crédito"
          description="Cada parcela é cobrada numa fatura e paga junto com ela. Para cancelar, a fatura não pode ter pagamento."
        />
      )}
      {lancamento.recorrenciaId && (
        <Alert
          type="info"
          showIcon
          className={estilos.aviso}
          message="Criado por uma conta recorrente"
          description={
            <>
              Mudar aqui vale só para este mês.{" "}
              <Link to={`/lancamentos/recorrencias/${lancamento.recorrenciaId}`}>
                Ver a recorrência
              </Link>
            </>
          }
        />
      )}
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
        disabled={cancelado || perdido}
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
          descricao="Para trocar o tipo, cancele e lance de novo."
        >
          {emprestimo && valorEmprestado && desembolso && (
            <dl className={estilos.resumo}>
              <div>
                <dt>Emprestado</dt>
                <dd>{formatarReais(valorEmprestado)}</dd>
              </div>
              <div>
                <dt>Juros</dt>
                <dd>{formatarReais(lancamento.valorTotal - valorEmprestado)}</dd>
              </div>
              <div>
                <dt>{lancamento.natureza === "emprestimo_concedido" ? "Saiu de" : "Entrou em"}</dt>
                <dd>{nomeConta(desembolso.contaId)}</dd>
              </div>
              <div>
                <dt>Em</dt>
                <dd>{formatarData(desembolso.data)}</dd>
              </div>
            </dl>
          )}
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
          descricao={`${emprestimo ? "Total a devolver" : "Total"} de ${formatarReais(lancamento.valorTotal)}. Uma parcela não pode ficar menor do que já foi ${pago.toLowerCase()}.`}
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
                      {parcela.faturaId ? (
                        <Link
                          className={pagina.acao}
                          to={`/lancamentos/faturas/${parcela.faturaId}`}
                        >
                          Ver fatura
                        </Link>
                      ) : (
                        emAberto(parcela) &&
                        pode("lancamentos", "pagar") &&
                        !cancelado &&
                        !perdido && (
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
                        )
                      )}
                    </div>
                    <Form.Item name={[campo.name, "id"]} hidden>
                      <Input />
                    </Form.Item>
                    <div className={estilos.linha}>
                      <Form.Item
                        label="Vencimento"
                        name={[campo.name, "vencimento"]}
                        extra={parcela.faturaId ? "O da fatura." : undefined}
                      >
                        <Input type="date" disabled={!!parcela.faturaId} />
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
                            {!b.anuladaEm && pode("lancamentos", "estornar") && (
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

        <SecaoFormulario
          titulo="Anexos"
          descricao="Foto do recibo, PDF do boleto ou da nota. Até 10 MB cada."
        >
          <Anexos lancamentoId={lancamento.id} />
        </SecaoFormulario>

        <SecaoFormulario titulo="Histórico" descricao="O que foi feito neste lançamento, e quando.">
          <HistoricoLista entidade="lancamento" entidadeId={lancamento.id} />
        </SecaoFormulario>

        {podePerder && pode("lancamentos", "cancelar") && (
          <SecaoFormulario
            titulo="Dar como perdido"
            descricao="Quando a pessoa não vai pagar. O que falta receber é encerrado e a parte emprestada que não voltou entra como despesa hoje. Dá para desfazer."
          >
            <Button danger onClick={() => setPedido({ tipo: "perder" })}>
              Dar como perdido
            </Button>
          </SecaoFormulario>
        )}

        {!cancelado && !perdido && pode("lancamentos", "cancelar") && (
          <SecaoFormulario
            titulo="Cancelar lançamento"
            descricao={
              temPagamento
                ? "Para cancelar, estorne antes os pagamentos acima."
                : emprestimo
                  ? "Desfaz o empréstimo: o dinheiro volta para a conta e fica no histórico com o motivo."
                  : "Some das listas e do saldo, mas fica no histórico com o motivo."
            }
          >
            <Button danger disabled={temPagamento} onClick={() => setPedido({ tipo: "cancelar" })}>
              Cancelar lançamento
            </Button>
          </SecaoFormulario>
        )}

        {!perdido && semHistoricoDeDinheiro && pode("lancamentos", "cancelar") && (
          <SecaoFormulario
            titulo="Excluir lançamento"
            descricao="Lançou errado? Exclui de vez: some de tudo, sem pedir motivo. Fica só um registro nos Logs."
          >
            <Button danger onClick={confirmarExclusao}>
              Excluir lançamento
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
          pedido?.tipo === "perder"
            ? {
                titulo: "Dar como perdido",
                explicacao:
                  "O que falta receber é encerrado e a parte emprestada que não voltou entra como despesa. Fica no histórico com o motivo.",
                botao: "Dar como perdido",
              }
            : pedido?.tipo === "cancelar"
              ? {
                  titulo: "Cancelar lançamento",
                  explicacao:
                    "O lançamento fica apagado na lista e deixa de contar nos totais. O motivo fica no histórico.",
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
