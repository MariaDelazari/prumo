import {
  type Categoria,
  type CategoriaInput,
  categoriaSchema,
  NOMES_TIPO_CATEGORIA,
  TIPOS_CATEGORIA,
} from "@prumo/shared";
import { App, Form, Input, Select, Switch } from "antd";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { PaginaCadastro } from "../../components/PaginaCadastro.tsx";
import { validarFormulario } from "../../lib/formulario.ts";
import { useCategorias, useExcluirCategoria, useSalvarCategoria } from "./api.ts";
import estilos from "./SubcategoriaCadastroPage.module.css";
import { IconeCategoriaVisual } from "./visual.tsx";

const LISTA = "/configuracoes/subcategorias";

export function SubcategoriaCadastroPage() {
  const { id } = useParams();
  const [busca] = useSearchParams();
  const { data: categorias, isPending } = useCategorias();
  const excluir = useExcluirCategoria();
  const navigate = useNavigate();
  const { message, modal } = App.useApp();

  const nova = id === "nova";
  const subcategoria = categorias?.find((c) => c.id === id && c.paiId) ?? null;
  const estado = nova || subcategoria ? "pronto" : isPending ? "carregando" : "nao-encontrado";
  // Volta para o filtro do tipo em que se estava.
  const tipo = subcategoria?.tipo ?? (busca.get("tipo") === "receita" ? "receita" : "despesa");
  const lista = `${LISTA}?tipo=${tipo}`;

  function confirmarExclusao() {
    if (!subcategoria) return;
    modal.confirm({
      title: `Excluir ${subcategoria.nome}?`,
      content: "Se ela já tiver lançamentos, inative em vez de excluir.",
      okText: "Excluir",
      okButtonProps: { danger: true },
      cancelText: "Cancelar",
      onOk: () =>
        excluir.mutateAsync(subcategoria.id).then(
          () => {
            message.success("Subcategoria excluída.");
            navigate(lista);
          },
          (erro: Error) => message.error(erro.message),
        ),
    });
  }

  return (
    <PaginaCadastro
      voltar={{ para: lista, rotulo: "Subcategorias" }}
      titulo={subcategoria?.nome ?? "Nova subcategoria"}
      formulario="form-subcategoria"
      aoExcluir={subcategoria ? confirmarExclusao : undefined}
      estado={estado}
    >
      <Formulario
        subcategoria={subcategoria}
        paiInicial={busca.get("pai")}
        categorias={categorias ?? []}
        aoSalvar={(salva) => navigate(`${LISTA}?tipo=${salva.tipo}`)}
      />
    </PaginaCadastro>
  );
}

interface Valores {
  paiId: string | null;
  nome: string;
  ativa?: boolean;
}

interface FormularioProps {
  subcategoria: Categoria | null;
  paiInicial: string | null;
  categorias: Categoria[];
  aoSalvar: (categoria: Categoria) => void;
}

function Formulario({ subcategoria, paiInicial, categorias, aoSalvar }: FormularioProps) {
  const [form] = Form.useForm<Valores>();
  const salvar = useSalvarCategoria();
  const { message } = App.useApp();

  // Categorias principais ativas (ou a atual), separadas por despesa e receita.
  const atual = subcategoria?.paiId ?? paiInicial;
  const opcoes = TIPOS_CATEGORIA.map((tipo) => ({
    label: NOMES_TIPO_CATEGORIA[tipo],
    options: categorias
      .filter((c) => !c.paiId && c.tipo === tipo && (c.ativa || c.id === atual))
      .toSorted((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
      .map((c) => ({ value: c.id, label: c.nome })),
  }));

  function enviar(valores: Valores) {
    // O tipo vem da categoria; ícone e cor também (a subcategoria não tem os seus).
    const mae = categorias.find((c) => c.id === valores.paiId);
    const dados = validarFormulario(form, categoriaSchema, {
      nome: valores.nome,
      tipo: mae?.tipo ?? "despesa",
      paiId: valores.paiId ?? null,
      icone: null,
      cor: null,
      ativa: valores.ativa ?? true,
    } satisfies CategoriaInput);
    if (!dados) return;
    salvar.mutate(
      { id: subcategoria?.id, dados },
      {
        onSuccess: (salva) => {
          message.success(subcategoria ? "Subcategoria atualizada." : "Subcategoria cadastrada.");
          aoSalvar(salva);
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Form
      id="form-subcategoria"
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={
        subcategoria ?? {
          paiId: paiInicial && categorias.some((c) => c.id === paiInicial) ? paiInicial : null,
          nome: "",
        }
      }
      onFinish={enviar}
    >
      <Form.Item
        label="Categoria"
        name="paiId"
        extra="A subcategoria usa o tipo, o ícone e a cor da categoria."
      >
        <Select
          showSearch
          optionFilterProp="label"
          placeholder="Selecione a categoria"
          options={opcoes}
          optionRender={(opcao) => {
            const mae = categorias.find((c) => c.id === opcao.value);
            return (
              <span className={estilos.opcao}>
                <IconeCategoriaVisual
                  icone={mae?.icone ?? null}
                  cor={mae?.cor ?? null}
                  tamanho={28}
                />
                {opcao.label}
              </span>
            );
          }}
        />
      </Form.Item>

      <Form.Item label="Nome" name="nome">
        <Input maxLength={60} placeholder="Ex.: Mercado, Restaurante, Combustível" />
      </Form.Item>

      {/* Toda subcategoria nova nasce ativa; inativar só faz sentido depois. */}
      {subcategoria && (
        <Form.Item
          name="ativa"
          valuePropName="checked"
          label="Subcategoria ativa"
          extra="Subcategorias inativas não aparecem ao lançar, mas continuam no histórico."
        >
          <Switch />
        </Form.Item>
      )}
    </Form>
  );
}
