import { ArrowRightOutlined, LockOutlined, MailOutlined } from "@ant-design/icons";
import { esqueciSenhaSchema } from "@prumo/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Form, Input } from "antd";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../lib/http.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { CHAVE_SESSAO } from "./api.ts";
import estilos from "./LoginPage.module.css";
import { TelaEntrada } from "./TelaEntrada.tsx";

const voltar = (
  <Link to="/login" className={estilos.link}>
    Voltar para entrar
  </Link>
);

/** Pede o link por e-mail. A resposta é sempre a mesma, exista ou não o e-mail. */
export function EsqueciSenhaPage() {
  const [form] = Form.useForm<{ email: string }>();
  const pedir = useMutation({
    mutationFn: (dados: { email: string }) =>
      api<void>("/auth/esqueci-senha", { method: "POST", corpo: dados }),
  });

  function enviar(valores: { email: string }) {
    const dados = validarFormulario(form, esqueciSenhaSchema, valores);
    if (dados) pedir.mutate(dados);
  }

  return (
    <TelaEntrada
      titulo="Esqueci minha senha"
      subtitulo="Mandamos um link para você criar uma senha nova."
    >
      {pedir.isSuccess ? (
        <>
          <Alert
            type="success"
            showIcon
            className={estilos.alerta}
            title="Se o e-mail estiver cadastrado, o link chega em instantes."
            description="Ele vale por 30 minutos. Confira também a caixa de spam."
          />
          {voltar}
        </>
      ) : (
        <>
          {pedir.isError && (
            <Alert type="error" showIcon title={pedir.error.message} className={estilos.alerta} />
          )}
          <Form
            form={form}
            layout="vertical"
            requiredMark={false}
            onFinish={enviar}
            className={estilos.campos}
          >
            <Form.Item label="E-mail" name="email">
              <Input
                type="email"
                autoComplete="username"
                autoFocus
                size="large"
                variant="filled"
                placeholder="voce@exemplo.com"
                prefix={<MailOutlined className={estilos.prefixo} />}
              />
            </Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              block
              loading={pedir.isPending}
              icon={<ArrowRightOutlined />}
              iconPlacement="end"
              className={estilos.botao}
            >
              Enviar link
            </Button>
            {voltar}
          </Form>
        </>
      )}
    </TelaEntrada>
  );
}

interface NovaSenha {
  senha: string;
  confirmacao: string;
}

/** Aberta pelo link do e-mail: o token vem depois do "#", que não vai para o servidor. */
export function RecuperarSenhaPage() {
  const [token] = useState(() => window.location.hash.slice(1));
  const [form] = Form.useForm<NovaSenha>();
  const queryClient = useQueryClient();
  const recuperar = useMutation({
    mutationFn: (senha: string) =>
      api<void>("/auth/recuperar-senha", { method: "POST", corpo: { token, senha } }),
    // A troca encerra todas as sessões, inclusive uma aberta neste navegador.
    onSuccess: () => queryClient.setQueryData(CHAVE_SESSAO, null),
  });

  // Tira o token da barra de endereço (e do histórico) assim que a tela abre.
  useEffect(() => {
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  return (
    <TelaEntrada titulo="Nova senha" subtitulo="Escolha uma senha que você não usa em outro lugar.">
      {recuperar.isSuccess ? (
        <>
          <Alert
            type="success"
            showIcon
            className={estilos.alerta}
            title="Senha trocada."
            description="Por segurança, todas as sessões abertas foram encerradas."
          />
          <Link to="/login" className={estilos.link}>
            Entrar com a senha nova
          </Link>
        </>
      ) : !token ? (
        <>
          <Alert
            type="error"
            showIcon
            className={estilos.alerta}
            title="Link incompleto. Abra o link do e-mail de novo ou peça outro."
          />
          <Link to="/esqueci-senha" className={estilos.link}>
            Pedir outro link
          </Link>
        </>
      ) : (
        <>
          {recuperar.isError && (
            <Alert
              type="error"
              showIcon
              title={recuperar.error.message}
              className={estilos.alerta}
            />
          )}
          <Form
            form={form}
            layout="vertical"
            requiredMark={false}
            onFinish={(v) => recuperar.mutate(v.senha)}
            className={estilos.campos}
          >
            <Form.Item
              label="Nova senha"
              name="senha"
              rules={[{ required: true, message: "Informe a nova senha." }]}
              extra="Ao menos 8 caracteres. Uma frase com palavras soltas é fácil de lembrar."
            >
              <Input.Password
                autoComplete="new-password"
                autoFocus
                size="large"
                variant="filled"
                prefix={<LockOutlined className={estilos.prefixo} />}
              />
            </Form.Item>
            <Form.Item
              label="Repita a senha"
              name="confirmacao"
              dependencies={["senha"]}
              rules={[
                { required: true, message: "Repita a senha." },
                ({ getFieldValue }) => ({
                  validator: (_, valor) =>
                    !valor || valor === getFieldValue("senha")
                      ? Promise.resolve()
                      : Promise.reject(new Error("As senhas não são iguais.")),
                }),
              ]}
            >
              <Input.Password
                autoComplete="new-password"
                size="large"
                variant="filled"
                prefix={<LockOutlined className={estilos.prefixo} />}
              />
            </Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              block
              loading={recuperar.isPending}
              className={estilos.botao}
            >
              Trocar senha
            </Button>
          </Form>
        </>
      )}
    </TelaEntrada>
  );
}
