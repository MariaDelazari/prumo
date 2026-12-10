import {
  detalhesVazios,
  type FormaPagamento,
  type FormaPagamentoInput,
  formaPagamentoSchema,
  NOMES_TIPO_CHAVE_PIX,
  NOMES_TIPO_FORMA_PAGAMENTO,
  TIPOS_CHAVE_PIX,
  type TipoFormaPagamento,
} from "@prumo/shared";
import { App, Form, Input, InputNumber, Segmented, Select, Switch } from "antd";
import { useNavigate, useParams } from "react-router";
import { PaginaCadastro } from "../../components/PaginaCadastro.tsx";
import { CampoPercentual } from "../../components/CampoPercentual.tsx";
import { Sigla } from "../../components/Sigla.tsx";
import { validarFormulario } from "../../lib/formulario.ts";
import { useContas } from "../contas/api.ts";
import { useInstituicoes } from "../instituicoes/api.ts";
import { useExcluirFormaPagamento, useFormasPagamento, useSalvarFormaPagamento } from "./api.ts";
import estilos from "./FormaPagamentoCadastroPage.module.css";
import { SeletorTipoFormaPagamento } from "./tipos.tsx";

const LISTA = "/configuracoes/formas-pagamento";

const NOVA: FormaPagamentoInput = {
  nome: "",
  tipo: "pix",
  uso: "ambos",
  contaId: null,
  detalhes: { tipoChave: null, chave: null },
  observacao: null,
  ativa: true,
};

const USOS = [
  { value: "pagamentos", label: "Pagar" },
  { value: "recebimentos", label: "Receber" },
  { value: "ambos", label: "Os dois" },
];

const PLACEHOLDER_CHAVE: Record<string, string> = {
  cpf: "Só números, 11 dígitos",
  cnpj: "Só números, 14 dígitos",
  email: "voce@exemplo.com",
  telefone: "+5551999998888",
  aleatoria: "Chave de 36 caracteres",
};

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className={estilos.secao}>
      <h3>{titulo}</h3>
      {children}
    </section>
  );
}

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

  // Só contas ativas, mais a atual da forma (que pode ter sido desativada depois).
  const opcoesConta = contas
    .filter((c) => c.ativa || c.id === forma?.contaId)
    .map((c) => {
      const instituicao = instituicoes.find((i) => i.id === c.instituicaoId);
      return { value: c.id, label: c.nome, banco: instituicao?.nome, ispb: instituicao?.ispb };
    });

  function enviar(valores: FormaPagamentoInput) {
    // Campos escondidos não chegam em `valores`: completa com os vazios do tipo.
    const detalhes = recebe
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
        if (mudou.tipo === "credito") form.setFieldValue("contaId", null);
        // Sem nome ainda, sugere o do tipo escolhido.
        if (!form.getFieldValue("nome")) {
          form.setFieldValue("nome", NOMES_TIPO_FORMA_PAGAMENTO[mudou.tipo]);
        }
      }}
    >
      <Form.Item label="Tipo" name="tipo">
        <SeletorTipoFormaPagamento />
      </Form.Item>

      <div className={estilos.linha}>
        <Form.Item label="Nome" name="nome">
          <Input maxLength={60} placeholder="Ex.: Boleto Sicredi, PIX Nubank" />
        </Form.Item>
        <Form.Item label="Usar para" name="uso">
          <Segmented block options={USOS} />
        </Form.Item>
      </div>

      {tipo === "credito" ? (
        <p className={estilos.aviso}>
          O cartão e a fatura são ligados a esta forma quando chegarmos aos cartões de crédito.
        </p>
      ) : (
        <Form.Item label="Conta" name="contaId" extra="Por onde o dinheiro entra ou sai.">
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Selecione a conta"
            options={opcoesConta}
            optionRender={({ data }) => (
              <span className={estilos.opcao}>
                <Sigla nome={data.banco ?? data.label} ispb={data.ispb} />
                <span>
                  {data.label}
                  {data.banco && <small>{data.banco}</small>}
                </span>
              </span>
            )}
            notFoundContent="Cadastre uma conta antes, em Contas."
          />
        </Form.Item>
      )}

      {tipo === "pix" && recebe && (
        <Secao titulo="Para receber por PIX">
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
        </Secao>
      )}

      {tipo === "boleto" && recebe && (
        <Secao titulo="Para emitir boletos">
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
          <p className={estilos.nota}>
            As credenciais de integração com o banco (chaves, senhas e certificado) nunca ficam
            aqui: são configuradas no servidor quando a integração for ligada.
          </p>
        </Secao>
      )}

      <Form.Item label="Observação" name="observacao">
        <Input.TextArea
          maxLength={500}
          autoSize={{ minRows: 2, maxRows: 5 }}
          placeholder="Opcional"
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
    </Form>
  );
}
