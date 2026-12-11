import {
  AREAS,
  NOMES_AREA,
  NOMES_NIVEL,
  perfilSchema,
  type PerfilInput,
  type UsuarioSessao,
} from "@prumo/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { App, Avatar, Button, Form, Input, Skeleton } from "antd";
import { Lock } from "lucide-react";
import { SecaoFormulario } from "../../components/SecaoFormulario.tsx";
import { EtiquetaTabela } from "../../components/TabelaCadastro.tsx";
import { api } from "../../lib/http.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { CHAVE_SESSAO, useSessao } from "../auth/api.ts";
import { SegurancaAba } from "../auth/SegurancaAba.tsx";
import { Aparelhos } from "./Aparelhos.tsx";
import estilos from "./PerfilPage.module.css";

/** O próprio usuário: quem é, o que o grupo libera, nome e e-mail, senha e 2FA. */
export function PerfilPage() {
  const { data: usuario } = useSessao();
  if (!usuario) return <Skeleton active />;

  return (
    <div className={estilos.pagina}>
      <section className={estilos.cartaoTopo}>
        <Avatar size={72} className={estilos.avatar}>
          {usuario.nome.charAt(0).toUpperCase()}
        </Avatar>
        <div className={estilos.quem}>
          <h1>{usuario.nome}</h1>
          <span>{usuario.email}</span>
          <span className={estilos.grupo}>
            {usuario.administrador && <Lock aria-hidden />}
            Grupo {usuario.grupo}
          </span>
        </div>
      </section>

      <div className={estilos.cartao}>
        <DadosPessoais usuario={usuario} />
        <SecaoFormulario
          titulo="O que você acessa"
          descricao={
            usuario.administrador
              ? "Administrador: acesso total, inclusive usuários e permissões."
              : "Definido pelo seu grupo de permissões. Para mudar, fale com quem administra o Prumo."
          }
        >
          <div className={estilos.areas}>
            {AREAS.map((area) => {
              const nivel = usuario.permissoes[area];
              return (
                <EtiquetaTabela key={area}>
                  {NOMES_AREA[area].nome} · {nivel ? NOMES_NIVEL[nivel] : "Sem acesso"}
                </EtiquetaTabela>
              );
            })}
          </div>
        </SecaoFormulario>
      </div>

      <SegurancaAba />

      <div className={estilos.cartao}>
        <Aparelhos />
      </div>
    </div>
  );
}

function DadosPessoais({ usuario }: { usuario: UsuarioSessao }) {
  const [form] = Form.useForm<PerfilInput>();
  const queryClient = useQueryClient();
  const { message } = App.useApp();
  const email = Form.useWatch("email", form);
  const trocandoEmail = !!email && email.trim().toLowerCase() !== usuario.email;

  const salvar = useMutation({
    mutationFn: (dados: PerfilInput) =>
      api<{ usuario: UsuarioSessao }>("/auth/perfil", { method: "PUT", corpo: dados }),
    onSuccess: ({ usuario: novo }) => {
      queryClient.setQueryData(CHAVE_SESSAO, novo);
      form.setFieldValue("senha", "");
      message.success("Seus dados foram salvos.");
    },
    onError: (erro) => message.error(erro.message),
  });

  return (
    <SecaoFormulario titulo="Seus dados" descricao="O e-mail é o que você usa para entrar.">
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={{ nome: usuario.nome, email: usuario.email, senha: "" }}
        onFinish={(valores) => {
          const dados = validarFormulario(form, perfilSchema, {
            ...valores,
            senha: trocandoEmail ? valores.senha : null,
          });
          if (dados) salvar.mutate(dados);
        }}
      >
        <div className={estilos.linha}>
          <Form.Item label="Nome" name="nome">
            <Input maxLength={100} />
          </Form.Item>
          <Form.Item label="E-mail" name="email">
            <Input type="email" autoComplete="email" />
          </Form.Item>
        </div>
        {trocandoEmail && (
          <Form.Item
            label="Sua senha atual"
            name="senha"
            extra="Para trocar o e-mail de acesso, confirme que é você."
            className={estilos.senha}
          >
            <Input.Password autoComplete="current-password" />
          </Form.Item>
        )}
        <Button type="primary" htmlType="submit" loading={salvar.isPending}>
          Salvar
        </Button>
      </Form>
    </SecaoFormulario>
  );
}
