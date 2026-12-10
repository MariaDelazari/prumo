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
import { App, Form, Input, Segmented, Select, Switch } from "antd";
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
  const categoria = categorias?.find((c) => c.id === id) ?? null;
  const estado = nova || categoria ? "pronto" : isPending ? "carregando" : "nao-encontrado";
  // Volta para a aba do tipo em que se estava.
  const tipo = categoria?.tipo ?? (busca.get("tipo") === "receita" ? "receita" : "despesa");
  const lista = `${LISTA}?tipo=${tipo}`;

  function confirmarExclusao() {
    if (!categoria) return;
    modal.confirm({
      title: `Excluir ${categoria.nome}?`,
      content: "Se ela já tiver subcategorias ou lançamentos, desative em vez de excluir.",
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
    paiId: busca.get("pai"),
    icone: busca.get("pai") ? null : "outros",
    cor: busca.get("pai") ? null : "verde",
    ativa: true,
  };

  return (
    <PaginaCadastro
      voltar={{ para: lista, rotulo: "Categorias" }}
      titulo={categoria?.nome ?? (inicial.paiId ? "Nova subcategoria" : "Nova categoria")}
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
  const tipo = Form.useWatch("tipo", form);
  const paiId = Form.useWatch("paiId", form);
  const icone = Form.useWatch("icone", form);
  const cor = Form.useWatch("cor", form);
  const salvar = useSalvarCategoria();
  const { message } = App.useApp();

  // Quem já tem subcategorias continua principal e não muda de tipo (só há dois níveis).
  const temFilhas = categorias.some((c) => id && c.paiId === id);
  const mae = categorias.find((c) => c.id === paiId);

  // Mães possíveis: principais, ativas (ou a atual) e do mesmo tipo, menos ela mesma.
  const opcoesMae = categorias
    .filter((c) => !c.paiId && c.id !== id && c.tipo === tipo)
    .filter((c) => c.ativa || c.id === inicial.paiId)
    .toSorted((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
    .map((c) => ({ value: c.id, label: c.nome, icone: c.icone, cor: c.cor }));

  function enviar(valores: CategoriaInput) {
    const principal = !valores.paiId;
    const dados = validarFormulario(form, categoriaSchema, {
      ...valores,
      paiId: valores.paiId ?? null,
      // Subcategoria usa o ícone e a cor da mãe.
      icone: principal ? (valores.icone ?? null) : null,
      cor: principal ? (valores.cor ?? null) : null,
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
      onValuesChange={(mudou: Partial<CategoriaInput>) => {
        // A mãe precisa ser do mesmo tipo: ao trocar o tipo, a escolha é desfeita.
        if (mudou.tipo) form.setFieldValue("paiId", null);
        // Virando principal, precisa de ícone e cor; começa com valores padrão.
        if ("paiId" in mudou && !mudou.paiId && !form.getFieldValue("icone")) {
          form.setFieldsValue({ icone: "outros", cor: "verde" });
        }
      }}
    >
      <Form.Item
        label="Tipo"
        name="tipo"
        extra={temFilhas ? "Para trocar o tipo, mova as subcategorias antes." : undefined}
      >
        <Segmented
          block
          disabled={temFilhas}
          options={TIPOS_CATEGORIA.map((t) => ({ value: t, label: NOMES_TIPO_CATEGORIA[t] }))}
        />
      </Form.Item>

      <div className={estilos.nome}>
        <IconeCategoriaVisual
          icone={mae ? mae.icone : (icone ?? null)}
          cor={mae ? mae.cor : (cor ?? null)}
          tamanho={48}
        />
        <Form.Item label="Nome" name="nome" className={estilos.campoNome}>
          <Input maxLength={60} placeholder="Ex.: Alimentação, Mercado, Salário" />
        </Form.Item>
      </div>

      {!temFilhas && (
        <Form.Item
          label="Dentro de"
          name="paiId"
          extra="Escolha uma categoria para esta ser uma subcategoria dela."
        >
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Nenhuma (categoria principal)"
            options={opcoesMae}
            optionRender={({ data }) => (
              <span className={estilos.opcao}>
                <IconeCategoriaVisual icone={data.icone} cor={data.cor} tamanho={28} />
                {data.label}
              </span>
            )}
          />
        </Form.Item>
      )}

      {/* Só a principal escolhe ícone e cor; a subcategoria herda os da mãe. */}
      {!paiId && (
        <>
          <Form.Item label="Ícone" name="icone">
            <SeletorIcone cor={cor ?? "verde"} />
          </Form.Item>
          <Form.Item label="Cor" name="cor">
            <SeletorCor />
          </Form.Item>
        </>
      )}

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
