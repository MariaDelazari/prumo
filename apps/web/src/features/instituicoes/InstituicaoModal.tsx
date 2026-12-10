import { type Instituicao, type InstituicaoInput, instituicaoSchema } from "@prumo/shared";
import { useQuery } from "@tanstack/react-query";
import { App, Form, Input, Modal, Select, Switch } from "antd";
import { Sigla } from "../../components/Sigla.tsx";
import { carregarBancos, logoDoBanco } from "../../lib/bancos.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { useSalvarInstituicao } from "./api.ts";
import estilos from "./InstituicaoModal.module.css";

interface Props {
  /** Instituição em edição; null para cadastrar uma nova. */
  instituicao: Instituicao | null;
  onFechar: () => void;
  /** Chamado com a instituição salva (ex.: para selecioná-la no cadastro de conta). */
  aoSalvar?: (instituicao: Instituicao) => void;
}

/** Busca sem diferenciar maiúsculas nem acentos: "itau" encontra "Itaú". */
function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/**
 * Ordem dos resultados da busca: nome que começa com o texto, depois palavra que começa
 * com ele, depois o resto; em cada grupo, bancos com logo (os mais conhecidos) primeiro.
 */
function relevancia(opcao: { busca: string; temLogo: boolean }, texto: string): number {
  const busca = normalizar(texto);
  const posicao = opcao.busca.startsWith(busca) ? 0 : opcao.busca.includes(` ${busca}`) ? 1 : 2;
  return posicao * 2 + (opcao.temLogo ? 0 : 1);
}

export function InstituicaoModal({ instituicao, onFechar, aoSalvar }: Props) {
  const [form] = Form.useForm<InstituicaoInput>();
  const salvar = useSalvarInstituicao();
  const { message } = App.useApp();
  const bancos = useQuery({
    queryKey: ["bancos-oficiais"],
    queryFn: carregarBancos,
    staleTime: Infinity,
  });

  const opcoes = (bancos.data ?? []).map((banco) => ({
    value: banco.ispb,
    label: banco.nome,
    busca: normalizar(`${banco.nome} ${banco.compe ?? ""}`),
    compe: banco.compe,
    temLogo: logoDoBanco(banco.ispb) !== undefined,
  }));

  function enviar(valores: InstituicaoInput) {
    // Campo de banco limpo chega como undefined; a API espera null.
    const dados = validarFormulario(form, instituicaoSchema, {
      ...valores,
      ispb: valores.ispb ?? null,
    });
    if (!dados) return;
    salvar.mutate(
      { id: instituicao?.id, dados },
      {
        onSuccess: (salva) => {
          message.success(instituicao ? "Instituição atualizada." : "Instituição cadastrada.");
          aoSalvar?.(salva);
          onFechar();
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Modal
      open
      title={instituicao ? "Editar instituição" : "Nova instituição"}
      okText="Salvar"
      cancelText="Cancelar"
      confirmLoading={salvar.isPending}
      onOk={() => form.submit()}
      onCancel={onFechar}
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        style={{ marginTop: 20 }}
        initialValues={instituicao ?? { nome: "", ispb: null, ativa: true }}
        onFinish={enviar}
      >
        <Form.Item
          label="Banco"
          name="ispb"
          extra="Escolha da lista oficial do Banco Central para usar o logo. Se não encontrar, deixe em branco e preencha só o nome."
        >
          <Select
            showSearch
            allowClear
            autoFocus
            loading={bancos.isPending}
            placeholder="Busque pelo nome ou número do banco"
            options={opcoes}
            filterOption={(texto, opcao) => opcao?.busca.includes(normalizar(texto)) ?? false}
            filterSort={(a, b, { searchValue }) =>
              relevancia(a, searchValue) - relevancia(b, searchValue)
            }
            notFoundContent={bancos.isError ? "Não foi possível carregar a lista." : undefined}
            optionRender={({ data }) => (
              <span className={estilos.opcao}>
                <Sigla nome={data.label} ispb={data.value} />
                <span>{data.label}</span>
                {data.compe && <span className={estilos.compe}>{data.compe}</span>}
              </span>
            )}
            onChange={(_ispb, opcao) => {
              // Preenche o nome com o do banco escolhido; ele continua editável.
              if (opcao && !Array.isArray(opcao)) form.setFieldValue("nome", opcao.label);
            }}
          />
        </Form.Item>
        <Form.Item label="Nome" name="nome">
          <Input maxLength={100} placeholder="Ex.: Nubank, Itaú, Corretora X" />
        </Form.Item>
        <Form.Item
          label="Ativa"
          name="ativa"
          valuePropName="checked"
          extra="Instituições inativas continuam no histórico, mas não aparecem em novos cadastros."
        >
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
}
