import { ArrowRightOutlined, LockOutlined, MailOutlined, SafetyOutlined } from "@ant-design/icons";
import { type LoginInput, loginSchema } from "@prumo/shared";
import { Alert, Button, ConfigProvider, Form, Input, type ThemeConfig, Typography } from "antd";
import { useState } from "react";
import { BotaoTema } from "../../components/BotaoTema.tsx";
import { Marca } from "../../components/Marca.tsx";
import { validarFormulario } from "../../lib/formulario.ts";
import { useLogin } from "./api.ts";
import estilos from "./LoginPage.module.css";

const TEMA_FORMULARIO: ThemeConfig = {
  token: { controlHeightLG: 48, borderRadiusLG: 12, fontSizeLG: 15 },
};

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
    <main className={estilos.pagina}>
      <section className={estilos.vitrine} aria-hidden="true">
        <div className={estilos.marca}>
          <Marca tamanho={36} />
          <span>Prumo</span>
        </div>

        <div>
          <h1 className={estilos.slogan}>
            Suas finanças,
            <br />
            <span>no eixo.</span>
          </h1>
          <p className={estilos.descricao}>
            Contas, lançamentos e compromissos em um só lugar, com a clareza de saber para onde vai
            cada centavo.
          </p>
        </div>
      </section>

      <section className={estilos.lado}>
        <div className={estilos.acoes}>
          <BotaoTema />
        </div>

        {/* Campos e botão maiores só nesta tela. */}
        <ConfigProvider theme={TEMA_FORMULARIO}>
          <div className={estilos.cartao}>
            <div className={estilos.marcaCartao}>
              <Marca tamanho={40} />
            </div>
            <Typography.Title level={2} className={estilos.titulo}>
              Entrar no Prumo
            </Typography.Title>
            <Typography.Text type="secondary" className={estilos.subtitulo}>
              Que bom te ver por aqui.
            </Typography.Text>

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
            </Form>
          </div>
        </ConfigProvider>

        <Typography.Text type="secondary" className={estilos.rodape}>
          Prumo · finanças pessoais
        </Typography.Text>
      </section>
    </main>
  );
}
