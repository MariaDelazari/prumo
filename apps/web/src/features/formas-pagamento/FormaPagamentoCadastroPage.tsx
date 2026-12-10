import {
  detalhesVazios,
  type FormaPagamento,
  type FormaPagamentoInput,
  formaPagamentoSchema,
  NOMES_TIPO_CHAVE_PIX,
  NOMES_TIPO_FORMA_PAGAMENTO,
  TIPOS_CHAVE_PIX,
  type TipoFormaPagamento,
  faturaDaCompra,
} from "@prumo/shared";
import { App, Form, Input, InputNumber, Select, Switch } from "antd";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight } from "lucide-react";
import { useNavigate, useParams } from "react-router";
import { PaginaCadastro } from "../../components/PaginaCadastro.tsx";
import { SecaoFormulario } from "../../components/SecaoFormulario.tsx";
import { SeletorCartoes } from "../../components/SeletorCartoes.tsx";
import { CampoDinheiro } from "../../components/CampoDinheiro.tsx";
import { CampoPercentual } from "../../components/CampoPercentual.tsx";
import { formatarData, hoje } from "../../lib/formatos.ts";
import { Sigla } from "../../components/Sigla.tsx";
import { validarFormulario } from "../../lib/formulario.ts";
import { useContas } from "../contas/api.ts";
import { useInstituicoes } from "../instituicoes/api.ts";
import { useExcluirFormaPagamento, useFormasPagamento, useSalvarFormaPagamento } from "./api.ts";
import estilos from "./FormaPagamentoCadastroPage.module.css";
import { SeletorTipoFormaPagamento } from "./tipos.tsx";

const LISTA = "/configuracoes/formas-pagamento";

const NOVA: Omit<FormaPagamentoInput, "contaId"> & { contaId?: string } = {
  nome: "",
  tipo: "pix",
  uso: "ambos",
  detalhes: { tipoChave: null, chave: null },
  observacao: null,
  ativa: true,
};

const USOS = [
  { valor: "pagamentos", rotulo: "Pagar", icone: <ArrowUpRight /> },
  { valor: "recebimentos", rotulo: "Receber", icone: <ArrowDownLeft /> },
  { valor: "ambos", rotulo: "Pagar e receber", icone: <ArrowLeftRight /> },
] as const;

const PLACEHOLDER_CHAVE: Record<string, string> = {
  cpf: "Só números, 11 dígitos",
  cnpj: "Só números, 14 dígitos",
  email: "voce@exemplo.com",
  telefone: "+5551999998888",
  aleatoria: "Chave de 36 caracteres",
};

export function FormaPagamentoCadastroPage() {
  const { id } = useParams();
  const { data: formas, isPending } = useFormasPagamento();
  const excluir = useExcluirFormaPagamento();
  const navigate = useNavigate();
  const { message, modal } = App.useApp();

  const nova = id === "nova";
  const forma = formas?.find((f) => f.id === id) ?? null;
  const estado = nova || forma ? "pronto" : isPending ? "carregando" : "nao-encontrado";

  function confirmarExclusao() {
    if (!forma) return;
    modal.confirm({
      title: `Excluir ${forma.nome}?`,
      content: "Se ela já tiver sido usada, desative em vez de excluir.",
      okText: "Excluir",
      okButtonProps: { danger: true },
      cancelText: "Cancelar",
      onOk: () =>
        excluir.mutateAsync(forma.id).then(
          () => {
            message.success("Forma de pagamento excluída.");
            navigate(LISTA);
          },
          (erro: Error) => message.error(erro.message),
        ),
    });
  }

  return (
    <PaginaCadastro
      voltar={{ para: LISTA, rotulo: "Formas de pagamento" }}
      titulo={nova ? "Nova forma de pagamento" : (forma?.nome ?? "Forma de pagamento")}
      formulario="form-forma-pagamento"
      aoExcluir={forma ? confirmarExclusao : undefined}
      estado={estado}
    >
      <Formulario forma={forma} aoSalvar={() => navigate(LISTA)} />
    </PaginaCadastro>
  );
}

function Formulario({ forma, aoSalvar }: { forma: FormaPagamento | null; aoSalvar: () => void }) {
  const [form] = Form.useForm<FormaPagamentoInput>();
  const tipo: TipoFormaPagamento | undefined = Form.useWatch("tipo", form);
  const uso = Form.useWatch("uso", form);
  const tipoChave = Form.useWatch(["detalhes", "tipoChave"], form);
  const salvar = useSalvarFormaPagamento();
  const { data: contas = [] } = useContas();
  const { data: instituicoes = [] } = useInstituicoes();
  const { message } = App.useApp();

  // Dados de PIX e boleto servem para receber; quem só paga não precisa deles.
  const recebe = uso !== "pagamentos";
  const credito = tipo === "credito";
  const diaFechamento = Form.useWatch(["detalhes", "diaFechamento"], form);
  const diaVencimento = Form.useWatch(["detalhes", "diaVencimento"], form);
  // Exemplo com uma compra feita hoje, para conferir os dias antes de salvar.
  const exemplo =
    credito && diaFechamento && diaVencimento
      ? faturaDaCompra({ diaFechamento, diaVencimento }, hoje())
      : null;

  // Só contas ativas, mais a atual da forma (que pode ter sido desativada depois).
  const opcoesConta = contas
    .filter((c) => c.ativa || c.id === forma?.contaId)
    .map((c) => {
      const instituicao = instituicoes.find((i) => i.id === c.instituicaoId);
      return { value: c.id, label: c.nome, banco: instituicao?.nome, ispb: instituicao?.ispb };
    });

  function enviar(valores: FormaPagamentoInput) {
    // Campos escondidos não chegam em `valores`: completa com os vazios do tipo.
    const detalhes =
      recebe || valores.tipo === "credito"
        ? { ...detalhesVazios(valores.tipo), ...valores.detalhes }
        : detalhesVazios(valores.tipo);
    const dados = validarFormulario(form, formaPagamentoSchema, {
      ...valores,
      contaId: valores.contaId ?? null,
      observacao: valores.observacao || null,
      detalhes,
      ativa: valores.ativa ?? true,
    });
    if (!dados) return;
    salvar.mutate(
      { id: forma?.id, dados },
      {
        onSuccess: () => {
          message.success(
            forma ? "Forma de pagamento atualizada." : "Forma de pagamento cadastrada.",
          );
          aoSalvar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Form
      id="form-forma-pagamento"
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={forma ?? NOVA}
      onFinish={enviar}
      onValuesChange={(mudou: Partial<FormaPagamentoInput>) => {
        if (!mudou.tipo) return;
        form.setFieldValue("detalhes", detalhesVazios(mudou.tipo));
        // Cartão de crédito só serve para pagar.
        if (mudou.tipo === "credito") form.setFieldValue("uso", "pagamentos");
        // Sem nome ainda, sugere o do tipo escolhido.
        if (!form.getFieldValue("nome")) {
          form.setFieldValue("nome", NOMES_TIPO_FORMA_PAGAMENTO[mudou.tipo]);
        }
      }}
    >
      <SecaoFormulario titulo="Tipo" descricao="Como o dinheiro se move nesta forma.">
        <Form.Item name="tipo">
          <SeletorTipoFormaPagamento />
        </Form.Item>
      </SecaoFormulario>

      <SecaoFormulario
        titulo="Identificação"
        descricao="Como ela aparece nas listas e nos lançamentos."
      >
        <Form.Item label="Nome" name="nome">
          <Input maxLength={60} placeholder="Ex.: Boleto Sicredi, PIX Nubank" />
        </Form.Item>
        <Form.Item label="Usar para" name="uso" hidden={credito}>
          <SeletorCartoes opcoes={USOS} colunas={3} />
        </Form.Item>
      </SecaoFormulario>

      <SecaoFormulario
        titulo={credito ? "Conta que paga a fatura" : "Conta"}
        descricao={
          credito
            ? "Vem escolhida ao pagar a fatura; dá para trocar na hora. O banco vem dela."
            : "Por onde o dinheiro entra ou sai. O banco ou a cooperativa vem dela."
        }
      >
        <Form.Item name="contaId">
          <Select
            showSearch
            size="large"
            optionFilterProp="label"
            placeholder="Selecione a conta"
            options={opcoesConta}
            optionRender={({ data }) => <OpcaoConta {...data} />}
            labelRender={({ value }) => {
              const opcao = opcoesConta.find((o) => o.value === value);
              return opcao ? <OpcaoConta {...opcao} /> : null;
            }}
            notFoundContent="Cadastre uma conta antes, na aba Contas."
          />
        </Form.Item>
      </SecaoFormulario>

      {credito && (
        <SecaoFormulario
          titulo="Cartão"
          descricao="Compra antes do fechamento entra na fatura daquele mês; no dia ou depois, na seguinte."
        >
          <div className={estilos.linha}>
            <Form.Item
              label="Final"
              name={["detalhes", "final"]}
              extra="Os 4 últimos números. Opcional."
              normalize={(valor: string) => valor.replace(/\D/g, "").slice(0, 4) || null}
            >
              <Input inputMode="numeric" placeholder="0000" />
            </Form.Item>
            <Form.Item
              label="Limite"
              name={["detalhes", "limite"]}
              extra="Opcional. Mostra quanto ainda dá para gastar."
            >
              <CampoDinheiro />
            </Form.Item>
          </div>
          <div className={estilos.linha}>
            <Form.Item label="Dia do fechamento" name={["detalhes", "diaFechamento"]}>
              <InputNumber min={1} max={31} precision={0} style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item label="Dia do vencimento" name={["detalhes", "diaVencimento"]}>
              <InputNumber min={1} max={31} precision={0} style={{ width: "100%" }} />
            </Form.Item>
          </div>
          {exemplo && (
            <p className={estilos.nota}>
              Uma compra hoje entra na fatura que fecha em {formatarData(exemplo.fechamento)} e
              vence em {formatarData(exemplo.vencimento)}.
            </p>
          )}
        </SecaoFormulario>
      )}

      {tipo === "pix" && recebe && (
        <SecaoFormulario
          titulo="Recebimento por PIX"
          descricao="A chave que você passa para quem vai te pagar."
        >
          <div className={estilos.linha}>
            <Form.Item label="Tipo da chave" name={["detalhes", "tipoChave"]}>
              <Select
                allowClear
                placeholder="Selecione"
                options={TIPOS_CHAVE_PIX.map((t) => ({
                  value: t,
                  label: NOMES_TIPO_CHAVE_PIX[t],
                }))}
              />
            </Form.Item>
            <Form.Item label="Chave" name={["detalhes", "chave"]}>
              <Input maxLength={77} placeholder={PLACEHOLDER_CHAVE[tipoChave] ?? "Sua chave PIX"} />
            </Form.Item>
          </div>
        </SecaoFormulario>
      )}

      {tipo === "boleto" && recebe && (
        <>
          <SecaoFormulario
            titulo="Beneficiário"
            descricao="Os seus dados no banco para emitir boletos (estão no contrato de cobrança)."
          >
            <div className={estilos.tres}>
              <Form.Item label="Agência / cooperativa" name={["detalhes", "agencia"]}>
                <Input inputMode="numeric" maxLength={5} placeholder="Ex.: 0100" />
              </Form.Item>
              <Form.Item label="Posto" name={["detalhes", "posto"]}>
                <Input inputMode="numeric" maxLength={2} placeholder="Ex.: 02" />
              </Form.Item>
              <Form.Item label="Código do beneficiário" name={["detalhes", "codigoBeneficiario"]}>
                <Input inputMode="numeric" maxLength={12} placeholder="Convênio" />
              </Form.Item>
            </div>
            <p className={estilos.nota}>
              Chaves, senhas e certificado da integração com o banco nunca ficam aqui: são
              configurados no servidor quando a integração for ligada.
            </p>
          </SecaoFormulario>

          <SecaoFormulario
            titulo="Cobrança padrão"
            descricao="Valem para todo boleto emitido; dá para mudar em cada um."
          >
            <div className={estilos.linha}>
              <Form.Item label="Juros ao mês" name={["detalhes", "juros"]}>
                <CampoPercentual placeholder="Ex.: 1" />
              </Form.Item>
              <Form.Item label="Multa por atraso" name={["detalhes", "multa"]}>
                <CampoPercentual placeholder="Ex.: 2" />
              </Form.Item>
              <Form.Item label="Protestar após" name={["detalhes", "diasProtesto"]}>
                <InputNumber
                  min={0}
                  max={90}
                  suffix="dias"
                  placeholder="Não protestar"
                  style={{ width: "100%" }}
                />
              </Form.Item>
              <Form.Item label="Aceitar após vencer" name={["detalhes", "diasValidade"]}>
                <InputNumber
                  min={0}
                  max={60}
                  suffix="dias"
                  placeholder="Não aceitar"
                  style={{ width: "100%" }}
                />
              </Form.Item>
            </div>
            <Form.Item
              name={["detalhes", "comPix"]}
              valuePropName="checked"
              label="Boleto com QR Code PIX"
              extra="O pagador escolhe entre o código de barras e o PIX."
            >
              <Switch />
            </Form.Item>
          </SecaoFormulario>
        </>
      )}

      <SecaoFormulario titulo="Observações">
        <Form.Item name="observacao">
          <Input.TextArea
            maxLength={500}
            autoSize={{ minRows: 2, maxRows: 5 }}
            placeholder="Opcional. Ex.: tarifa de R$ 2,50 por boleto pago."
          />
        </Form.Item>

        {/* Toda forma nova nasce ativa; desativar só faz sentido depois. */}
        {forma && (
          <Form.Item
            name="ativa"
            valuePropName="checked"
            label="Forma de pagamento ativa"
            extra="Formas inativas não aparecem ao lançar, mas continuam no histórico."
          >
            <Switch />
          </Form.Item>
        )}
      </SecaoFormulario>
    </Form>
  );
}

/** Conta com o logo do banco, na lista e no campo já escolhido. */
function OpcaoConta({
  label,
  banco,
  ispb,
}: {
  label: string;
  banco?: string;
  ispb?: string | null;
}) {
  return (
    <span className={estilos.opcao}>
      <Sigla nome={banco ?? label} ispb={ispb} />
      <span>
        {label}
        {banco && <small>{banco}</small>}
      </span>
    </span>
  );
}
