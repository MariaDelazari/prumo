import { App } from "antd";
import { useNavigate, useParams } from "react-router";
import { PaginaCadastro } from "../../components/PaginaCadastro.tsx";
import { useExcluirInstituicao, useInstituicoes } from "./api.ts";
import { InstituicaoFormulario } from "./InstituicaoFormulario.tsx";

const LISTA = "/configuracoes/instituicoes";

export function InstituicaoCadastroPage() {
  const { id } = useParams();
  const { data: instituicoes, isPending } = useInstituicoes();
  const excluir = useExcluirInstituicao();
  const navigate = useNavigate();
  const { message, modal } = App.useApp();

  const nova = id === "nova";
  const instituicao = instituicoes?.find((i) => i.id === id) ?? null;
  const estado = nova || instituicao ? "pronto" : isPending ? "carregando" : "nao-encontrado";

  function confirmarExclusao() {
    if (!instituicao) return;
    modal.confirm({
      title: `Excluir ${instituicao.nome}?`,
      content: "Se ela já tiver contas, desative em vez de excluir.",
      okText: "Excluir",
      okButtonProps: { danger: true },
      cancelText: "Cancelar",
      onOk: () =>
        excluir.mutateAsync(instituicao.id).then(
          () => {
            message.success("Instituição excluída.");
            navigate(LISTA);
          },
          (erro: Error) => message.error(erro.message),
        ),
    });
  }

  return (
    <PaginaCadastro
      voltar={{ para: LISTA, rotulo: "Instituições" }}
      titulo={nova ? "Nova instituição" : (instituicao?.nome ?? "Instituição")}
      formulario="form-instituicao"
      aoExcluir={instituicao ? confirmarExclusao : undefined}
      estado={estado}
    >
      <InstituicaoFormulario
        id="form-instituicao"
        instituicao={instituicao}
        aoSalvar={() => navigate(LISTA)}
      />
    </PaginaCadastro>
  );
}
