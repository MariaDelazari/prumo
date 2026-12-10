import {
  type Categoria,
  type CategoriaInput,
  CORES_CATEGORIA,
  type CorCategoria,
  categoriaSchema,
  ICONES_CATEGORIA,
  type IconeCategoria,
  NOMES_TIPO_CATEGORIA,
  TIPOS_CATEGORIA,
} from "@prumo/shared";
import { App, Form, Input, Segmented, Switch } from "antd";
import { Check } from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { PaginaCadastro } from "../../components/PaginaCadastro.tsx";
import { validarFormulario } from "../../lib/formulario.ts";
import { useCategorias, useExcluirCategoria, useSalvarCategoria } from "./api.ts";
import estilos from "./CategoriaCadastroPage.module.css";
import { CORES, ICONES, IconeCategoriaVisual } from "./visual.tsx";

const LISTA = "/configuracoes/categorias";

export function CategoriaCadastroPage() {
  const { id } = useParams();
  const [busca] = useSearchParams();
  const { data: categorias, isPending } = useCategorias();
  const excluir = useExcluirCategoria();
  const navigate = useNavigate();
  const { message, modal } = App.useApp();

  const nova = id === "nova";
  // Aqui só as principais; subcategorias têm a tela delas.
  const categoria = categorias?.find((c) => c.id === id && !c.paiId) ?? null;
  const estado = nova || categoria ? "pronto" : isPending ? "carregando" : "nao-encontrado";
  // Volta para a aba do tipo em que se estava.
  const tipo = categoria?.tipo ?? (busca.get("tipo") === "receita" ? "receita" : "despesa");
  const lista = `${LISTA}?tipo=${tipo}`;

  function confirmarExclusao() {
    if (!categoria) return;
    modal.confirm({
      title: `Excluir ${categoria.nome}?`,
      content: "Se ela já tiver subcategorias ou lançamentos, inative em vez de excluir.",
      okText: "Excluir",
      okButtonProps: { danger: true },
      cancelText: "Cancelar",
      onOk: () =>
        excluir.mutateAsync(categoria.id).then(
          () => {
            message.success("Categoria excluída.");
            navigate(lista);
          },
          (erro: Error) => message.error(erro.message),
        ),
    });
  }

  const inicial: CategoriaInput = categoria ?? {
    nome: "",
    tipo,
    paiId: null,
    icone: "outros",
    cor: "verde",
    ativa: true,
  };

  return (
    <PaginaCadastro
      voltar={{ para: lista, rotulo: "Categorias" }}
      titulo={categoria?.nome ?? "Nova categoria"}
      formulario="form-categoria"
      aoExcluir={categoria ? confirmarExclusao : undefined}
      estado={estado}
    >
      <Formulario
        id={categoria?.id}
        inicial={inicial}
        categorias={categorias ?? []}
        aoSalvar={(salva) => navigate(`${LISTA}?tipo=${salva.tipo}`)}
      />
    </PaginaCadastro>
  );
}

interface FormularioProps {
  id?: string;
  inicial: CategoriaInput;
  categorias: Categoria[];
  aoSalvar: (categoria: Categoria) => void;
}

function Formulario({ id, inicial, categorias, aoSalvar }: FormularioProps) {
  const [form] = Form.useForm<CategoriaInput>();
  const icone = Form.useWatch("icone", form);
  const cor = Form.useWatch("cor", form);
  const salvar = useSalvarCategoria();
  const { message } = App.useApp();

  // Com subcategorias, não muda de tipo: elas precisam ser do mesmo tipo da categoria.
  const temFilhas = categorias.some((c) => id && c.paiId === id);

  function enviar(valores: CategoriaInput) {
    const dados = validarFormulario(form, categoriaSchema, {
      ...valores,
      paiId: null,
      ativa: valores.ativa ?? true,
    });
    if (!dados) return;
    salvar.mutate(
      { id, dados },
      {
        onSuccess: (salva) => {
          message.success(id ? "Categoria atualizada." : "Categoria cadastrada.");
          aoSalvar(salva);
        },
        onError: (erro) => message.error(erro.message),
      },
    );
  }

  return (
    <Form
      id="form-categoria"
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={inicial}
      onFinish={enviar}
    >
      <Form.Item
        label="Tipo"
        name="tipo"
        extra={temFilhas ? "Para trocar o tipo, mude as subcategorias antes." : undefined}
      >
        <Segmented
          block
          disabled={temFilhas}
          options={TIPOS_CATEGORIA.map((t) => ({ value: t, label: NOMES_TIPO_CATEGORIA[t] }))}
        />
      </Form.Item>

      <div className={estilos.nome}>
        <IconeCategoriaVisual icone={icone ?? null} cor={cor ?? null} tamanho={48} />
        <Form.Item label="Nome" name="nome" className={estilos.campoNome}>
          <Input maxLength={60} placeholder="Ex.: Alimentação, Mercado, Salário" />
        </Form.Item>
      </div>

      {/* As subcategorias usam o ícone e a cor da categoria. */}
      <Form.Item label="Ícone" name="icone">
        <SeletorIcone cor={cor ?? "verde"} />
      </Form.Item>
      <Form.Item label="Cor" name="cor">
        <SeletorCor />
      </Form.Item>

      {/* Toda categoria nova nasce ativa; desativar só faz sentido depois. */}
      {id && (
        <Form.Item
          name="ativa"
          valuePropName="checked"
          label="Categoria ativa"
          extra="Categorias inativas não aparecem ao lançar, mas continuam no histórico."
        >
          <Switch />
        </Form.Item>
      )}
    </Form>
  );
}

function SeletorIcone({
  value,
  onChange,
  cor,
}: {
  value?: IconeCategoria;
  onChange?: (icone: IconeCategoria) => void;
  cor: CorCategoria;
}) {
  return (
    <div
      className={estilos.icones}
      role="radiogroup"
      style={{ "--cor": CORES[cor].forte } as React.CSSProperties}
    >
      {ICONES_CATEGORIA.map((icone) => (
        <button
          key={icone}
          type="button"
          role="radio"
          aria-checked={value === icone}
          aria-label={ICONES[icone].nome}
          title={ICONES[icone].nome}
          className={value === icone ? estilos.marcado : undefined}
          onClick={() => onChange?.(icone)}
        >
          {ICONES[icone].desenho}
        </button>
      ))}
    </div>
  );
}

function SeletorCor({
  value,
  onChange,
}: {
  value?: CorCategoria;
  onChange?: (cor: CorCategoria) => void;
}) {
  return (
    <div className={estilos.cores} role="radiogroup">
      {CORES_CATEGORIA.map((cor) => (
        <button
          key={cor}
          type="button"
          role="radio"
          aria-checked={value === cor}
          aria-label={CORES[cor].nome}
          title={CORES[cor].nome}
          style={{ background: CORES[cor].forte }}
          onClick={() => onChange?.(cor)}
        >
          {value === cor && <Check />}
        </button>
      ))}
    </div>
  );
}
