import { type Meta, type MetaDados, metaSchema } from "@prumo/shared";
import { App, Form, Input, Select, Switch } from "antd";
import { useNavigate, useParams } from "react-router";
import { CampoDinheiro } from "../../components/CampoDinheiro.tsx";
import { PaginaCadastro } from "../../components/PaginaCadastro.tsx";
import { SecaoFormulario } from "../../components/SecaoFormulario.tsx";
import { validarFormulario } from "../../lib/formulario.ts";
import { IconeCategoriaVisual, SeletorCor, SeletorIcone } from "../categorias/visual.tsx";
import estilosForm from "../lancamentos/formulario.module.css";
import {
  useCompartilharMeta,
  useExcluirMeta,
  useMetas,
  useSalvarMeta,
  useUsuariosParaCompartilhar,
} from "./api.ts";
import estilos from "./MetasPage.module.css";

type Valores = MetaDados & { participantes: string[] };

export function MetaCadastroPage() {
  const { id } = useParams();
  const { data: metas, isPending } = useMetas();
  const excluir = useExcluirMeta();
  const navigate = useNavigate();
  const { message, modal } = App.useApp();

  const nova = !id;
  const meta = metas?.find((m) => m.id === id) ?? null;
  const estado = nova || meta ? "pronto" : isPending ? "carregando" : "nao-encontrado";

  function confirmarExclusao() {
    if (!meta) return;
    modal.confirm({
      title: `Excluir ${meta.nome}?`,
      content: "Os registros de guardado e retirado dela também somem. As contas não mudam.",
      okText: "Excluir",
      okButtonProps: { danger: true },
      cancelText: "Cancelar",
      onOk: () =>
        excluir.mutateAsync(meta.id).then(
          () => {
            message.success("Meta excluída.");
            navigate("/metas");
          },
          (erro: Error) => message.error(erro.message),
        ),
    });
  }

  return (
    <PaginaCadastro
      voltar={
        meta
          ? { para: `/metas/${meta.id}`, rotulo: meta.nome }
          : { para: "/metas", rotulo: "Metas" }
      }
      titulo={nova ? "Nova meta" : "Editar meta"}
      formulario="form-meta"
      aoExcluir={meta?.souDono ? confirmarExclusao : undefined}
      estado={estado}
      // Quem só participa da caixinha guarda e retira, mas não muda a meta.
      somenteLeitura={!!meta && !meta.souDono}
    >
      <Formulario meta={meta} aoSalvar={(salva) => navigate(`/metas/${salva.id}`)} />
    </PaginaCadastro>
  );
}

function Formulario({ meta, aoSalvar }: { meta: Meta | null; aoSalvar: (meta: Meta) => void }) {
  const [form] = Form.useForm<Valores>();
  const salvar = useSalvarMeta();
  const compartilhar = useCompartilharMeta();
  const { data: usuarios = [] } = useUsuariosParaCompartilhar(true);
  const { message } = App.useApp();
  const icone = Form.useWatch("icone", form);
  const cor = Form.useWatch("cor", form);
  const participantesAntes = meta?.participantes.map((p) => p.id) ?? [];

  async function enviar({ participantes, ...valores }: Valores) {
    const dados = validarFormulario(form, metaSchema, {
      ...valores,
      prazo: valores.prazo || null,
      ativa: valores.ativa ?? true,
    });
    if (!dados) return;
    try {
      let salva = await salvar.mutateAsync({ id: meta?.id, dados });
      const mudou =
        participantes.length !== participantesAntes.length ||
        participantes.some((p) => !participantesAntes.includes(p));
      if (mudou)
        salva = await compartilhar.mutateAsync({ id: salva.id, usuarioIds: participantes });
      message.success(meta ? "Meta atualizada." : "Meta criada. Bora guardar!");
      aoSalvar(salva);
    } catch (erro) {
      message.error((erro as Error).message);
    }
  }

  // Quem já participa continua na lista, mesmo se o usuário foi desativado.
  const opcoes = [
    ...(meta?.participantes ?? []).filter((p) => !usuarios.some((u) => u.id === p.id)),
    ...usuarios,
  ];

  return (
    <Form<Valores>
      id="form-meta"
      form={form}
      layout="vertical"
      requiredMark={false}
      onFinish={enviar}
      initialValues={{
        nome: meta?.nome ?? "",
        valorAlvo: meta?.valorAlvo,
        prazo: meta?.prazo ?? null,
        motivo: meta?.motivo ?? "",
        icone: meta?.icone ?? "dinheiro",
        cor: meta?.cor ?? "verde",
        ativa: meta?.ativa ?? true,
        participantes: participantesAntes,
      }}
    >
      <SecaoFormulario titulo="A caixinha" descricao="Dê um nome e um jeito à sua caixinha.">
        <div className={estilos.nomeComIcone}>
          <IconeCategoriaVisual icone={icone ?? "dinheiro"} cor={cor ?? "verde"} tamanho={48} />
          <Form.Item label="Nome" name="nome">
            <Input autoFocus={!meta} maxLength={80} placeholder="Ex.: Viagem para o Chile" />
          </Form.Item>
        </div>
        <Form.Item label="Ícone" name="icone">
          <SeletorIcone cor={cor ?? "verde"} />
        </Form.Item>
        <Form.Item label="Cor" name="cor">
          <SeletorCor />
        </Form.Item>
        <Form.Item
          label="Por que você está guardando?"
          name="motivo"
          extra="Opcional. Aparece na caixinha para lembrar do porquê."
        >
          <Input.TextArea
            maxLength={200}
            autoSize={{ minRows: 2 }}
            placeholder="Ex.: Ver a neve pela primeira vez"
          />
        </Form.Item>
      </SecaoFormulario>

      <SecaoFormulario
        titulo="Objetivo"
        descricao="Com prazo, o Prumo diz quanto guardar por mês para chegar a tempo."
      >
        <div className={estilosForm.linha}>
          <Form.Item
            label="Quanto quer juntar"
            name="valorAlvo"
            extra={
              meta?.partes.length
                ? "É a soma das metas de cada um (mude na caixinha, em Cada um)."
                : undefined
            }
          >
            <CampoDinheiro disabled={!!meta?.partes.length} />
          </Form.Item>
          <Form.Item label="Até quando" name="prazo" extra="Opcional.">
            <Input type="date" />
          </Form.Item>
        </div>
      </SecaoFormulario>

      <SecaoFormulario
        titulo="Compartilhar"
        descricao="Escolha se mais alguém usa esta caixinha com você. Quem estiver aqui vê, guarda e retira; só você edita e exclui."
      >
        <Form.Item name="participantes" noStyle>
          <Select
            mode="multiple"
            allowClear
            aria-label="Compartilhar com"
            className={estilos.selecaoPessoas}
            placeholder={
              opcoes.length
                ? "Só você (não compartilhada)"
                : "Ainda não há outros usuários no Prumo"
            }
            disabled={!opcoes.length}
            options={opcoes.map((u) => ({ value: u.id, label: u.nome }))}
          />
        </Form.Item>
      </SecaoFormulario>

      {meta && (
        <SecaoFormulario titulo="Situação">
          <Form.Item
            name="ativa"
            valuePropName="checked"
            label="Meta ativa"
            extra="Pausada, ela sai do Dashboard e da soma das metas, mas nada se perde."
          >
            <Switch />
          </Form.Item>
        </SecaoFormulario>
      )}
    </Form>
  );
}
