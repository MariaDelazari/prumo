import { type Ajuste, ajusteEdicaoSchema, type AjusteInput, ajusteSchema } from "@prumo/shared";
import { Alert, App, Button, Form, Input } from "antd";
import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { CampoDinheiro } from "../../components/CampoDinheiro.tsx";
import { PaginaCadastro } from "../../components/PaginaCadastro.tsx";
import { SecaoFormulario } from "../../components/SecaoFormulario.tsx";
import { formatarData, formatarReais, hoje } from "../../lib/formatos.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { useContas } from "../contas/api.ts";
import { SeletorConta } from "../contas/SeletorConta.tsx";
import estilos from "../lancamentos/formulario.module.css";
import { JanelaMotivo } from "../lancamentos/JanelaMotivo.tsx";
import {
  useAjuste,
  useCriarAjuste,
  useEditarAjuste,
  useEstornarAjuste,
  useSaldoEm,
} from "./api.ts";
import { useAcesso } from "../auth/permissoes.ts";

const LISTA = "/lancamentos?filtro=ajustes";

/** "+ R$ 5,00" ou "− R$ 12,30", conforme o ajuste entra ou sai da conta. */
const comSinal = (centavos: number) =>
  `${centavos < 0 ? "− " : "+ "}${formatarReais(Math.abs(centavos))}`;

export function AjusteCadastroPage() {
  const { id } = useParams();
  const novo = id === "novo";
  const { data: ajuste, isPending, isError } = useAjuste(novo ? null : (id ?? null));
  const navigate = useNavigate();
  const contaInicial = useSearchParams()[0].get("conta") ?? undefined;
  const estado =
    novo || ajuste ? "pronto" : isPending && !isError ? "carregando" : "nao-encontrado";

  return (
    <PaginaCadastro
      voltar={{ para: LISTA, rotulo: "Lançamentos" }}
      titulo="Ajuste de saldo"
      formulario="form-ajuste"
      acao="ajustar"
      estado={estado}
    >
      {novo ? (
        <FormularioNovo contaInicial={contaInicial} aoSalvar={() => navigate(LISTA)} />
      ) : (
        ajuste && <FormularioDetalhe ajuste={ajuste} aoSalvar={() => navigate(LISTA)} />
      )}
    </PaginaCadastro>
  );
}

function FormularioNovo(props: { contaInicial?: string; aoSalvar: () => void }) {
  const [form] = Form.useForm<AjusteInput>();
  // Criada quando o formulário abre: clicar duas vezes em Salvar não duplica.
  const [chave] = useState(() => crypto.randomUUID());
  const criar = useCriarAjuste();
  const { message } = App.useApp();
  const contaId = Form.useWatch("contaId", form);
  const data = Form.useWatch("data", form);
  const saldoReal = Form.useWatch("saldoReal", form);
  const prumo = useSaldoEm(contaId, data);
  const diferenca = prumo.data && saldoReal != null ? saldoReal - prumo.data.saldo : null;

  function enviar(valores: AjusteInput) {
    const dados = validarFormulario(form, ajusteSchema, valores);
    if (!dados) return;
    criar.mutate(
      { chave, dados },
      {
        onSuccess: () => {
          message.success("Saldo ajustado.");
          props.aoSalvar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Form
      id="form-ajuste"
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={{ contaId: props.contaInicial, data: hoje(), saldoReal: null }}
      onFinish={enviar}
    >
      <SecaoFormulario
        titulo="Saldo real"
        descricao="Informe o saldo que o banco mostra. O Prumo lança a diferença, sem contar como receita nem despesa."
      >
        <div className={estilos.linha}>
          <Form.Item label="Conta" name="contaId">
            <SeletorConta />
          </Form.Item>
          <Form.Item label="Em qual data" name="data">
            <Input type="date" />
          </Form.Item>
        </div>
        <Form.Item label="Saldo real" name="saldoReal" extra="Pode ser negativo.">
          <CampoDinheiro />
        </Form.Item>

        {prumo.isError && (
          <Alert type="warning" showIcon className={estilos.aviso} message={prumo.error.message} />
        )}
        {prumo.data && (
          <dl className={estilos.resumo}>
            <div>
              <dt>Saldo no Prumo</dt>
              <dd>{formatarReais(prumo.data.saldo)}</dd>
            </div>
            {saldoReal != null && diferenca != null && (
              <>
                <div>
                  <dt>Saldo real</dt>
                  <dd>{formatarReais(saldoReal)}</dd>
                </div>
                <div>
                  <dt>Ajuste</dt>
                  <dd>
                    {diferenca === 0
                      ? "Já está certo"
                      : `${comSinal(diferenca)} (${diferenca > 0 ? "entrada" : "saída"})`}
                  </dd>
                </div>
              </>
            )}
          </dl>
        )}

        <Form.Item label="Justificativa" name="justificativa">
          <Input.TextArea
            maxLength={500}
            autoSize={{ minRows: 2, maxRows: 5 }}
            placeholder="Ex.: tarifa do banco que não lancei; juros do cheque especial."
          />
        </Form.Item>
      </SecaoFormulario>
    </Form>
  );
}

function FormularioDetalhe(props: { ajuste: Ajuste; aoSalvar: () => void }) {
  const { ajuste, aoSalvar } = props;
  const [form] = Form.useForm<{ justificativa: string }>();
  const [estornando, setEstornando] = useState(false);
  const editar = useEditarAjuste();
  const estornar = useEstornarAjuste();
  const pode = useAcesso();
  const { data: contas } = useContas();
  const { message } = App.useApp();
  const estornado = !!ajuste.anuladaEm;
  const nomeConta = contas?.find((c) => c.id === ajuste.contaId)?.nome ?? "";
  const valor = ajuste.direcao === "entrada" ? ajuste.valor : -ajuste.valor;

  function enviar(valores: { justificativa: string }) {
    const dados = validarFormulario(form, ajusteEdicaoSchema, valores);
    if (!dados) return;
    editar.mutate(
      { id: ajuste.id, dados },
      {
        onSuccess: () => {
          message.success("Ajuste atualizado.");
          aoSalvar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  async function confirmarEstorno(motivo: string, chave: string) {
    try {
      await estornar.mutateAsync({ chave, id: ajuste.id, motivo });
      message.success("Ajuste estornado.");
    } catch (erro) {
      message.error((erro as Error).message);
      throw erro;
    }
  }

  return (
    <>
      {estornado && (
        <Alert
          type="warning"
          showIcon
          className={estilos.aviso}
          message="Ajuste estornado"
          description={`Motivo: ${ajuste.motivoAnulacao}`}
        />
      )}
      <Form
        id="form-ajuste"
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={{ justificativa: ajuste.justificativa }}
        onFinish={enviar}
      >
        <SecaoFormulario
          titulo="Ajuste"
          descricao="Conta, data e valor não mudam. Se algo estiver errado, estorne e faça de novo."
        >
          <dl className={estilos.resumo}>
            <div>
              <dt>Conta</dt>
              <dd>{nomeConta}</dd>
            </div>
            <div>
              <dt>Data</dt>
              <dd>{formatarData(ajuste.data)}</dd>
            </div>
            <div>
              <dt>Ajuste</dt>
              <dd>{comSinal(valor)}</dd>
            </div>
          </dl>
          <Form.Item label="Justificativa" name="justificativa">
            <Input.TextArea maxLength={500} autoSize={{ minRows: 2, maxRows: 5 }} />
          </Form.Item>
        </SecaoFormulario>

        {!estornado && pode("lancamentos", "estornar") && (
          <SecaoFormulario
            titulo="Estornar"
            descricao="O saldo volta a ser o de antes do ajuste. Fica no histórico com o motivo."
          >
            <Button danger onClick={() => setEstornando(true)}>
              Estornar ajuste
            </Button>
          </SecaoFormulario>
        )}
      </Form>

      <JanelaMotivo
        pedido={
          estornando
            ? {
                titulo: "Estornar ajuste",
                explicacao: `O ajuste de ${comSinal(valor)} em ${nomeConta} deixa de valer.`,
                botao: "Estornar",
              }
            : null
        }
        aoConfirmar={confirmarEstorno}
        aoFechar={() => setEstornando(false)}
      />
    </>
  );
}
