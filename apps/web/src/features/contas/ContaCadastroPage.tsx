import { PlusOutlined } from "@ant-design/icons";
import { type Conta, type ContaInput, contaSchema, NOMES_TIPO_CONTA } from "@prumo/shared";
import { App, Button, Divider, Form, Input, Modal, Select, Switch } from "antd";
import { ListOrdered, Scale } from "lucide-react";
import { useNavigate, useParams } from "react-router";
import { PaginaCadastro } from "../../components/PaginaCadastro.tsx";
import { useState } from "react";
import { CampoDinheiro } from "../../components/CampoDinheiro.tsx";
import { SecaoFormulario } from "../../components/SecaoFormulario.tsx";
import { Sigla } from "../../components/Sigla.tsx";
import { formatarReais, hoje } from "../../lib/formatos.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { useInstituicoes } from "../instituicoes/api.ts";
import { InstituicaoFormulario } from "../instituicoes/InstituicaoFormulario.tsx";
import { useContas, useExcluirConta, useSalvarConta } from "./api.ts";
import estilos from "./ContaCadastroPage.module.css";
import { ICONES_TIPO_CONTA, SeletorTipoConta } from "./tipos.tsx";

const LISTA = "/configuracoes/contas";

const NOVA: ContaInput = {
  nome: "",
  tipo: "corrente",
  instituicaoId: null,
  saldoInicial: 0,
  dataSaldoInicial: hoje(),
  ativa: true,
};

export function ContaCadastroPage() {
  const { id } = useParams();
  const { data: contas, isPending } = useContas();
  const excluir = useExcluirConta();
  const navigate = useNavigate();
  const { message, modal } = App.useApp();

  const nova = id === "nova";
  const conta = contas?.find((c) => c.id === id) ?? null;
  const estado = nova || conta ? "pronto" : isPending ? "carregando" : "nao-encontrado";

  function confirmarExclusao() {
    if (!conta) return;
    modal.confirm({
      title: `Excluir ${conta.nome}?`,
      content: "Se ela já tiver lançamentos, desative em vez de excluir.",
      okText: "Excluir",
      okButtonProps: { danger: true },
      cancelText: "Cancelar",
      onOk: () =>
        excluir.mutateAsync(conta.id).then(
          () => {
            message.success("Conta excluída.");
            navigate(LISTA);
          },
          (erro: Error) => message.error(erro.message),
        ),
    });
  }

  return (
    <PaginaCadastro
      voltar={{ para: LISTA, rotulo: "Contas" }}
      titulo={nova ? "Nova conta" : (conta?.nome ?? "Conta")}
      formulario="form-conta"
      aoExcluir={conta ? confirmarExclusao : undefined}
      estado={estado}
    >
      <Formulario conta={conta} aoSalvar={() => navigate(LISTA)} />
    </PaginaCadastro>
  );
}

function Formulario({ conta, aoSalvar }: { conta: Conta | null; aoSalvar: () => void }) {
  const [form] = Form.useForm<ContaInput>();
  const tipo = Form.useWatch("tipo", form);
  const salvar = useSalvarConta();
  const { data: instituicoes = [] } = useInstituicoes();
  const { message } = App.useApp();
  const [cadastrandoInstituicao, setCadastrandoInstituicao] = useState(false);

  // Só instituições ativas, mais a atual da conta (que pode ter sido desativada depois).
  const opcoesInstituicao = instituicoes
    .filter((i) => i.ativa || i.id === conta?.instituicaoId)
    .map((i) => ({ value: i.id, label: i.nome, ispb: i.ispb }));

  function enviar(valores: ContaInput) {
    // Campo limpo ou escondido (carteira) chega como undefined; a API espera null.
    const dados = validarFormulario(form, contaSchema, {
      ...valores,
      instituicaoId: valores.instituicaoId ?? null,
      ativa: valores.ativa ?? true,
    });
    if (!dados) return;
    salvar.mutate(
      { id: conta?.id, dados },
      {
        onSuccess: () => {
          message.success(conta ? "Conta atualizada." : "Conta cadastrada.");
          aoSalvar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <>
      <Form
        id="form-conta"
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={conta ?? NOVA}
        onFinish={enviar}
        // Carteira não pertence a banco: ao escolher esse tipo, a instituição é limpa.
        onValuesChange={(mudou: Partial<ContaInput>) => {
          if (mudou.tipo === "carteira") form.setFieldValue("instituicaoId", null);
        }}
      >
        {conta && <ResumoConta conta={conta} />}

        <SecaoFormulario titulo="Tipo" descricao="Onde o dinheiro fica.">
          <Form.Item name="tipo">
            <SeletorTipoConta />
          </Form.Item>
        </SecaoFormulario>

        <SecaoFormulario
          titulo="Identificação"
          descricao={
            tipo === "carteira"
              ? "Carteira é o dinheiro em espécie: não tem banco."
              : "Como a conta aparece nos lançamentos e de qual banco é."
          }
        >
          <div className={tipo === "carteira" ? undefined : estilos.linha}>
            <Form.Item label="Nome" name="nome">
              <Input maxLength={100} placeholder="Ex.: Nubank, Poupança Caixa, Carteira" />
            </Form.Item>
            {tipo !== "carteira" && (
              <Form.Item label="Instituição" name="instituicaoId">
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder="Selecione o banco"
                  options={opcoesInstituicao}
                  optionRender={({ data }) => (
                    <span className={estilos.opcao}>
                      <Sigla nome={data.label} ispb={data.ispb} />
                      {data.label}
                    </span>
                  )}
                  notFoundContent="Nenhuma instituição cadastrada."
                  popupRender={(lista) => (
                    <>
                      {lista}
                      <Divider className={estilos.divisor} />
                      <Button
                        type="text"
                        block
                        icon={<PlusOutlined />}
                        className={estilos.novaInstituicao}
                        onClick={() => setCadastrandoInstituicao(true)}
                      >
                        Nova instituição
                      </Button>
                    </>
                  )}
                />
              </Form.Item>
            )}
          </div>
        </SecaoFormulario>

        <SecaoFormulario
          titulo="Saldo inicial"
          descricao="Quanto havia na conta no dia em que você começou a usar o Prumo. Daí em diante, o saldo vem dos lançamentos."
        >
          <div className={estilos.linha}>
            <Form.Item label="Valor" name="saldoInicial" extra="Pode ser negativo.">
              <CampoDinheiro />
            </Form.Item>
            <Form.Item label="Em qual data" name="dataSaldoInicial">
              <Input type="date" />
            </Form.Item>
          </div>
        </SecaoFormulario>

        {/* Toda conta nova nasce ativa; desativar só faz sentido depois. */}
        {conta && (
          <SecaoFormulario
            titulo="Situação"
            descricao="Inativa, a conta sai do saldo total e das listas, mas continua no histórico."
          >
            <Form.Item name="ativa" valuePropName="checked" label="Conta ativa">
              <Switch />
            </Form.Item>
          </SecaoFormulario>
        )}
      </Form>

      {/* Atalho: cadastra a instituição numa janela, sem perder o que já foi preenchido. */}
      <Modal
        open={cadastrandoInstituicao}
        destroyOnHidden
        title="Nova instituição"
        onCancel={() => setCadastrandoInstituicao(false)}
        footer={[
          <Button key="cancelar" onClick={() => setCadastrandoInstituicao(false)}>
            Cancelar
          </Button>,
          <Button key="salvar" type="primary" htmlType="submit" form="form-instituicao-rapida">
            Salvar
          </Button>,
        ]}
      >
        <div className={estilos.janela}>
          <InstituicaoFormulario
            id="form-instituicao-rapida"
            instituicao={null}
            aoSalvar={(nova) => {
              form.setFieldValue("instituicaoId", nova.id);
              setCadastrandoInstituicao(false);
            }}
          />
        </div>
      </Modal>
    </>
  );
}

/** Na edição: a conta como ela está hoje, com o saldo atual e os atalhos do dia a dia. */
function ResumoConta({ conta }: { conta: Conta }) {
  const { data: instituicoes = [] } = useInstituicoes();
  const navigate = useNavigate();
  const banco = instituicoes.find((i) => i.id === conta.instituicaoId);
  return (
    <section className={estilos.resumo}>
      <Sigla
        nome={banco?.nome ?? conta.nome}
        ispb={banco?.ispb}
        icone={banco ? undefined : ICONES_TIPO_CONTA[conta.tipo]}
      />
      <div className={estilos.quem}>
        <strong>{conta.nome}</strong>
        <small>
          {NOMES_TIPO_CONTA[conta.tipo]}
          {banco && ` · ${banco.nome}`}
        </small>
      </div>
      <div className={estilos.saldo}>
        <small>Saldo atual</small>
        <strong className={conta.saldoAtual < 0 ? estilos.negativo : undefined}>
          {formatarReais(conta.saldoAtual)}
        </strong>
      </div>
      <div className={estilos.atalhos}>
        {conta.ativa && (
          <Button
            icon={<Scale aria-hidden />}
            onClick={() => navigate(`/lancamentos/ajustes/novo?conta=${conta.id}`)}
          >
            Ajustar saldo
          </Button>
        )}
        <Button
          icon={<ListOrdered aria-hidden />}
          onClick={() =>
            navigate(`/lancamentos?filtro=todos&busca=${encodeURIComponent(conta.nome)}`)
          }
        >
          Ver lançamentos
        </Button>
      </div>
    </section>
  );
}
