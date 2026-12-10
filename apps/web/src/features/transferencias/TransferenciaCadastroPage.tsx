import {
  type Conta,
  type Transferencia,
  transferenciaEdicaoSchema,
  type TransferenciaInput,
  transferenciaSchema,
} from "@prumo/shared";
import { Alert, App, Button, Form, Input, Select } from "antd";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { CampoDinheiro } from "../../components/CampoDinheiro.tsx";
import { PaginaCadastro } from "../../components/PaginaCadastro.tsx";
import { SecaoFormulario } from "../../components/SecaoFormulario.tsx";
import { formatarData, formatarReais, hoje } from "../../lib/formatos.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { useContas } from "../contas/api.ts";
import estilos from "../lancamentos/formulario.module.css";
import { JanelaMotivo } from "../lancamentos/JanelaMotivo.tsx";
import {
  useCriarTransferencia,
  useEditarTransferencia,
  useEstornarTransferencia,
  useTransferencia,
} from "./api.ts";
import pagina from "./TransferenciaCadastroPage.module.css";

const LISTA = "/lancamentos?filtro=transferencias";

export function TransferenciaCadastroPage() {
  const { id } = useParams();
  const nova = id === "nova";
  const { data: transferencia, isPending, isError } = useTransferencia(nova ? null : (id ?? null));
  const navigate = useNavigate();
  const estado =
    nova || transferencia ? "pronto" : isPending && !isError ? "carregando" : "nao-encontrado";

  return (
    <PaginaCadastro
      voltar={{ para: LISTA, rotulo: "Lançamentos" }}
      titulo={nova ? "Nova transferência" : (transferencia?.descricao ?? "Transferência")}
      formulario="form-transferencia"
      estado={estado}
    >
      {nova ? (
        <FormularioNova aoSalvar={() => navigate(LISTA)} />
      ) : (
        transferencia && (
          <FormularioDetalhe transferencia={transferencia} aoSalvar={() => navigate(LISTA)} />
        )
      )}
    </PaginaCadastro>
  );
}

/** Contas ativas com o saldo atual ao lado, para ver de onde dá para tirar. */
function opcoesConta(contas: Conta[] | undefined) {
  return contas
    ?.filter((c) => c.ativa)
    .map((c) => ({ value: c.id, label: c.nome, saldo: c.saldoAtual }));
}

function SeletorConta(props: { value?: string; onChange?: (id: string) => void }) {
  const { data: contas } = useContas();
  return (
    <Select
      {...props}
      showSearch
      optionFilterProp="label"
      placeholder="Selecione a conta"
      options={opcoesConta(contas)}
      optionRender={(opcao) => (
        <div className={pagina.opcao}>
          <span>{opcao.label}</span>
          <small>{formatarReais(opcao.data.saldo)}</small>
        </div>
      )}
    />
  );
}

function FormularioNova({ aoSalvar }: { aoSalvar: () => void }) {
  const [form] = Form.useForm<TransferenciaInput>();
  // Criada quando o formulário abre: clicar duas vezes em Salvar não duplica.
  const [chave] = useState(() => crypto.randomUUID());
  const criar = useCriarTransferencia();
  const { message } = App.useApp();

  function enviar(valores: TransferenciaInput) {
    const dados = validarFormulario(form, transferenciaSchema, {
      ...valores,
      descricao: valores.descricao ?? null,
    });
    if (!dados) return;
    criar.mutate(
      { chave, dados },
      {
        onSuccess: () => {
          message.success("Transferência registrada.");
          aoSalvar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Form
      id="form-transferencia"
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={{ data: hoje(), valor: null, descricao: null }}
      onFinish={enviar}
    >
      <SecaoFormulario
        titulo="De onde para onde"
        descricao="Dinheiro passando entre contas suas. Não conta como receita nem despesa."
      >
        <div className={estilos.linha}>
          <Form.Item label="Sai de" name="contaOrigemId">
            <SeletorConta />
          </Form.Item>
          <Form.Item label="Vai para" name="contaDestinoId">
            <SeletorConta />
          </Form.Item>
        </div>
        <div className={estilos.linha}>
          <Form.Item label="Valor" name="valor">
            <CampoDinheiro />
          </Form.Item>
          <Form.Item label="Data" name="data">
            <Input type="date" />
          </Form.Item>
        </div>
        <Form.Item label="Descrição" name="descricao">
          <Input maxLength={150} placeholder="Opcional. Ex.: Reserva de emergência" />
        </Form.Item>
      </SecaoFormulario>
    </Form>
  );
}

function FormularioDetalhe(props: { transferencia: Transferencia; aoSalvar: () => void }) {
  const { transferencia: t, aoSalvar } = props;
  const [form] = Form.useForm<{ descricao: string | null }>();
  const [estornando, setEstornando] = useState(false);
  const editar = useEditarTransferencia();
  const estornar = useEstornarTransferencia();
  const { data: contas } = useContas();
  const { message } = App.useApp();
  const estornada = !!t.anuladaEm;
  const nomeConta = (id: string) => contas?.find((c) => c.id === id)?.nome ?? "";

  function enviar(valores: { descricao: string | null }) {
    const dados = validarFormulario(form, transferenciaEdicaoSchema, {
      descricao: valores.descricao ?? null,
    });
    if (!dados) return;
    editar.mutate(
      { id: t.id, dados },
      {
        onSuccess: () => {
          message.success("Transferência atualizada.");
          aoSalvar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  async function confirmarEstorno(motivo: string, chave: string) {
    try {
      await estornar.mutateAsync({ chave, id: t.id, motivo });
      message.success("Transferência estornada.");
    } catch (erro) {
      message.error((erro as Error).message);
      throw erro;
    }
  }

  return (
    <>
      {estornada && (
        <Alert
          type="warning"
          showIcon
          className={pagina.aviso}
          message="Transferência estornada"
          description={`Motivo: ${t.motivoAnulacao}`}
        />
      )}
      <Form
        id="form-transferencia"
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={{ descricao: t.descricao }}
        onFinish={enviar}
      >
        <SecaoFormulario
          titulo="Transferência"
          descricao="Contas, valor e data não mudam. Se algo estiver errado, estorne e faça de novo."
        >
          <dl className={pagina.resumo}>
            <div>
              <dt>Sai de</dt>
              <dd>{nomeConta(t.contaOrigemId)}</dd>
            </div>
            <div>
              <dt>Vai para</dt>
              <dd>{nomeConta(t.contaDestinoId)}</dd>
            </div>
            <div>
              <dt>Valor</dt>
              <dd>{formatarReais(t.valor)}</dd>
            </div>
            <div>
              <dt>Data</dt>
              <dd>{formatarData(t.data)}</dd>
            </div>
          </dl>
          <Form.Item label="Descrição" name="descricao">
            <Input maxLength={150} placeholder="Opcional. Ex.: Reserva de emergência" />
          </Form.Item>
        </SecaoFormulario>

        {!estornada && (
          <SecaoFormulario
            titulo="Estornar"
            descricao="O dinheiro volta para a conta de origem. Fica no histórico com o motivo."
          >
            <Button danger onClick={() => setEstornando(true)}>
              Estornar transferência
            </Button>
          </SecaoFormulario>
        )}
      </Form>

      <JanelaMotivo
        pedido={
          estornando
            ? {
                titulo: "Estornar transferência",
                explicacao: `${formatarReais(t.valor)} voltam de ${nomeConta(t.contaDestinoId)} para ${nomeConta(t.contaOrigemId)}.`,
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
