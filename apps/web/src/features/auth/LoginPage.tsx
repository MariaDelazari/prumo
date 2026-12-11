import { ArrowRightOutlined, LockOutlined, MailOutlined, SafetyOutlined } from "@ant-design/icons";
import { type LoginInput, loginSchema } from "@prumo/shared";
import { Alert, Button, Form, Input } from "antd";
import { useState } from "react";
import { Link } from "react-router";
import { validarFormulario } from "../../lib/formulario.ts";
import { useLogin } from "./api.ts";
import estilos from "./LoginPage.module.css";
import { TelaEntrada } from "./TelaEntrada.tsx";

export function LoginPage() {
  const [form] = Form.useForm<LoginInput>();
  const login = useLogin();
  // Senha certa com 2FA ativo: o mesmo formulário passa a pedir o código (e continua pedindo).
  const [pedeCodigo, setPedeCodigo] = useState(false);

  function entrar(valores: LoginInput) {
    const dados = validarFormulario(form, loginSchema, {
      ...valores,
      codigo: valores.codigo || undefined,
    });
    if (dados) {
      login.mutate(dados, { onSuccess: (r) => r.precisaCodigo && setPedeCodigo(true) });
    }
  }

  return (
    <TelaEntrada titulo="Entrar no Prumo" subtitulo="Que bom te ver por aqui.">
      {login.isError && (
        <Alert type="error" showIcon title={login.error.message} className={estilos.alerta} />
      )}

      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={entrar}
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
        <Form.Item label="Senha" name="senha">
          <Input.Password
            autoComplete="current-password"
            size="large"
            variant="filled"
            placeholder="Sua senha"
            prefix={<LockOutlined className={estilos.prefixo} />}
          />
        </Form.Item>
        {pedeCodigo && (
          <Form.Item
            label="Código do aplicativo"
            name="codigo"
            extra="Os 6 números do autenticador. Sem o celular? Use um código de recuperação."
          >
            <Input
              autoFocus
              autoComplete="one-time-code"
              inputMode="numeric"
              size="large"
              variant="filled"
              placeholder="000000"
              prefix={<SafetyOutlined className={estilos.prefixo} />}
            />
          </Form.Item>
        )}
        <Button
          type="primary"
          htmlType="submit"
          size="large"
          block
          loading={login.isPending}
          icon={<ArrowRightOutlined />}
          iconPlacement="end"
          className={estilos.botao}
        >
          Entrar
        </Button>
        <Link to="/esqueci-senha" className={estilos.link}>
          Esqueci minha senha
        </Link>
      </Form>
    </TelaEntrada>
  );
}
