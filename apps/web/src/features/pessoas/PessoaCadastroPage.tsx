import {
  type EmpresaDoCnpj,
  EXEMPLO_CHAVE_PIX,
  NOMES_TIPO_CHAVE_PIX,
  NOMES_TIPO_PESSOA,
  type Pessoa,
  type PessoaInput,
  pessoaSchema,
  TIPOS_CHAVE_PIX,
  TIPOS_PESSOA,
  type TipoChavePix,
} from "@prumo/shared";
import { App, Button, Form, Input, Segmented, Select, Switch } from "antd";
import { Search } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { CamposEndereco, enderecoInicial } from "../../components/CamposEndereco.tsx";
import { PaginaCadastro } from "../../components/PaginaCadastro.tsx";
import { api } from "../../lib/http.ts";
import { formatarDocumento, formatarTelefone } from "../../lib/formatos.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { useExcluirPessoa, usePessoas, useSalvarPessoa } from "./api.ts";
import { GRUPOS_PESSOAS, grupoPessoas } from "./grupos.ts";
import { SecaoFormulario } from "../../components/SecaoFormulario.tsx";
import estilos from "./PessoaCadastroPage.module.css";
import { SeletorRelacionamentos } from "./relacionamentos.tsx";

const NOVA: PessoaInput = {
  tipo: "fisica",
  nome: "",
  documento: null,
  relacionamentos: [],
  telefone: null,
  email: null,
  observacao: null,
  pix: null,
  ativa: true,
};

export function PessoaCadastroPage() {
  const { id } = useParams();
  const { data: pessoas, isPending } = usePessoas();
  const excluir = useExcluirPessoa();
  const navigate = useNavigate();
  const { message, modal } = App.useApp();
  // Volta para o submenu de onde se veio; um cadastro novo já nasce com o relacionamento dele.
  const grupo = grupoPessoas(useSearchParams()[0].get("filtro")) ?? GRUPOS_PESSOAS[0];
  const LISTA = grupo.chave === "todas" ? "/pessoas" : `/pessoas?filtro=${grupo.chave}`;

  const nova = id === "nova";
  const pessoa = pessoas?.find((p) => p.id === id) ?? null;
  const estado = nova || pessoa ? "pronto" : isPending ? "carregando" : "nao-encontrado";

  function confirmarExclusao() {
    if (!pessoa) return;
    modal.confirm({
      title: `Excluir ${pessoa.nome}?`,
      content: "Se ela já tiver lançamentos, desative em vez de excluir.",
      okText: "Excluir",
      okButtonProps: { danger: true },
      cancelText: "Cancelar",
      onOk: () =>
        excluir.mutateAsync(pessoa.id).then(
          () => {
            message.success("Pessoa excluída.");
            navigate(LISTA);
          },
          (erro: Error) => message.error(erro.message),
        ),
    });
  }

  return (
    <PaginaCadastro
      voltar={{ para: LISTA, rotulo: "Pessoas" }}
      titulo={nova ? "Nova pessoa ou empresa" : (pessoa?.nome ?? "Pessoa")}
      formulario="form-pessoa"
      aoExcluir={pessoa ? confirmarExclusao : undefined}
      estado={estado}
    >
      <Formulario
        pessoa={pessoa}
        inicial={{ ...NOVA, relacionamentos: grupo.relacionamentos?.slice(0, 1) ?? [] }}
        aoSalvar={() => navigate(LISTA)}
      />
    </PaginaCadastro>
  );
}

interface FormularioProps {
  pessoa: Pessoa | null;
  /** Valores de um cadastro novo. */
  inicial: PessoaInput;
  aoSalvar: () => void;
}

function Formulario({ pessoa, inicial, aoSalvar }: FormularioProps) {
  const [form] = Form.useForm<PessoaInput>();
  const tipo = Form.useWatch("tipo", form);
  const tipoChave: TipoChavePix | null | undefined = Form.useWatch(["pix", "tipoChave"], form);
  const salvar = useSalvarPessoa();
  const { message } = App.useApp();
  const empresa = tipo === "juridica";
  const [buscandoCnpj, setBuscandoCnpj] = useState(false);

  /**
   * Busca o CNPJ na Receita (API Minha Receita, pela nossa API) e preenche razão social,
   * contato e endereço. Telefone, e-mail e observação só são preenchidos se estiverem vazios.
   */
  async function buscarCnpj() {
    const digitos = String(form.getFieldValue("documento") ?? "").replace(/\D/g, "");
    if (digitos.length !== 14) {
      message.warning("Digite o CNPJ com 14 números.");
      return;
    }
    setBuscandoCnpj(true);
    try {
      const empresa = await api<EmpresaDoCnpj>(`/consultas/cnpj/${digitos}`);
      const atual = form.getFieldsValue();
      form.setFieldsValue({
        nome: empresa.razaoSocial || atual.nome,
        telefone: atual.telefone || formatarTelefone(empresa.telefone),
        email: atual.email || empresa.email,
        observacao:
          atual.observacao ||
          (empresa.nomeFantasia ? `Nome fantasia: ${empresa.nomeFantasia}` : atual.observacao),
        ...(empresa.endereco && { endereco: enderecoInicial(empresa.endereco) }),
      });
      if (empresa.situacao && empresa.situacao !== "ATIVA") {
        message.warning(`Atenção: na Receita, a empresa está ${empresa.situacao.toLowerCase()}.`);
      } else {
        message.success("Dados da Receita preenchidos. Confira antes de salvar.");
      }
    } catch (erro) {
      message.error((erro as Error).message);
    } finally {
      setBuscandoCnpj(false);
    }
  }

  function enviar(valores: PessoaInput) {
    // Campos opcionais vazios chegam como "" ou undefined; a API espera null.
    const dados = validarFormulario(form, pessoaSchema, {
      ...valores,
      documento: valores.documento || null,
      telefone: valores.telefone || null,
      email: valores.email || null,
      observacao: valores.observacao || null,
      pix: valores.pix?.chave
        ? { tipoChave: valores.pix.tipoChave ?? null, chave: valores.pix.chave }
        : null,
      ativa: valores.ativa ?? true,
    });
    if (!dados) return;
    salvar.mutate(
      { id: pessoa?.id, dados },
      {
        onSuccess: () => {
          message.success(pessoa ? "Cadastro atualizado." : "Cadastro criado.");
          aoSalvar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Form
      id="form-pessoa"
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={
        pessoa
          ? {
              ...pessoa,
              documento: formatarDocumento(pessoa.documento),
              telefone: formatarTelefone(pessoa.telefone),
              endereco: enderecoInicial(pessoa.endereco),
            }
          : { ...inicial, endereco: enderecoInicial(null) }
      }
      onFinish={enviar}
      // O documento de um tipo não serve para o outro (CPF × CNPJ).
      onValuesChange={(mudou: Partial<PessoaInput>) => {
        if (mudou.tipo) form.setFieldValue("documento", null);
      }}
    >
      <SecaoFormulario titulo="Identificação" descricao="Quem é e como aparece nos lançamentos.">
        <Form.Item name="tipo">
          <Segmented
            block
            size="large"
            options={TIPOS_PESSOA.map((t) => ({ value: t, label: NOMES_TIPO_PESSOA[t] }))}
          />
        </Form.Item>

        <div className={estilos.linha}>
          <Form.Item label={empresa ? "Razão social ou nome" : "Nome"} name="nome">
            <Input
              maxLength={150}
              placeholder={empresa ? "Ex.: Omega Sistemas" : "Ex.: Ana Souza"}
            />
          </Form.Item>
          <Form.Item
            label={empresa ? "CNPJ" : "CPF"}
            extra={
              empresa
                ? "Opcional. Com o CNPJ, Buscar traz os dados da Receita."
                : "Opcional. Evita cadastrar a mesma pessoa duas vezes."
            }
          >
            <div className={estilos.documento}>
              <Form.Item
                name="documento"
                noStyle
                normalize={(valor: string) => formatarDocumento(valor) || null}
              >
                <Input
                  inputMode="numeric"
                  placeholder={empresa ? "00.000.000/0000-00" : "000.000.000-00"}
                />
              </Form.Item>
              {empresa && (
                <Button
                  icon={<Search aria-hidden />}
                  loading={buscandoCnpj}
                  onClick={() => void buscarCnpj()}
                >
                  Buscar
                </Button>
              )}
            </div>
          </Form.Item>
        </div>
      </SecaoFormulario>

      <SecaoFormulario
        titulo="Relacionamento"
        descricao="Marque todos que valem: uma empresa pode ser fornecedora e também te dever."
      >
        <Form.Item name="relacionamentos">
          <SeletorRelacionamentos />
        </Form.Item>
      </SecaoFormulario>

      <SecaoFormulario titulo="Contato" descricao="Opcional. Para achar rápido quando precisar.">
        <div className={estilos.linha}>
          <Form.Item
            label="Telefone"
            name="telefone"
            normalize={(valor: string) => formatarTelefone(valor) || null}
          >
            <Input inputMode="tel" placeholder="(00) 00000-0000" />
          </Form.Item>
          <Form.Item label="E-mail" name="email">
            <Input inputMode="email" maxLength={254} placeholder="Opcional" />
          </Form.Item>
        </div>

        <Form.Item label="Observação" name="observacao">
          <Input.TextArea
            maxLength={1000}
            autoSize={{ minRows: 2, maxRows: 6 }}
            placeholder="Ex.: fornece o sistema de gestão; contrato renova em março."
          />
        </Form.Item>
      </SecaoFormulario>

      <SecaoFormulario titulo="Endereço" descricao="Opcional. O CEP busca a rua e a cidade.">
        <CamposEndereco />
      </SecaoFormulario>

      <SecaoFormulario
        titulo="PIX"
        descricao="Opcional. A chave para pagar a pessoa (ou para lembrar a quem cobrar). Aparece no relatório de quem deve."
      >
        <div className={estilos.linha}>
          <Form.Item label="Tipo da chave" name={["pix", "tipoChave"]}>
            <Select
              allowClear
              placeholder="Selecione"
              options={TIPOS_CHAVE_PIX.map((t) => ({ value: t, label: NOMES_TIPO_CHAVE_PIX[t] }))}
            />
          </Form.Item>
          <Form.Item label="Chave" name={["pix", "chave"]}>
            <Input
              maxLength={77}
              placeholder={tipoChave ? EXEMPLO_CHAVE_PIX[tipoChave] : "Chave PIX da pessoa"}
            />
          </Form.Item>
        </div>
      </SecaoFormulario>

      {/* Todo cadastro novo nasce ativo; desativar só faz sentido depois. */}
      {pessoa && (
        <SecaoFormulario
          titulo="Situação"
          descricao="Cadastros inativos não aparecem ao lançar, mas continuam no histórico."
        >
          <Form.Item name="ativa" valuePropName="checked" label="Cadastro ativo">
            <Switch />
          </Form.Item>
        </SecaoFormulario>
      )}
    </Form>
  );
}
