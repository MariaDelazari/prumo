import { type LoginInput, loginSchema } from "@prumo/shared";
import { Alert, Button, Form, Input, Typography } from "antd";
import { Marca } from "../../components/Marca.tsx";
import { useLogin } from "./api.ts";
import estilos from "./LoginPage.module.css";

export function LoginPage() {
  const [form] = Form.useForm<LoginInput>();
  const login = useLogin();

  // Valida com o mesmo schema usado pela API.
  function entrar(valores: LoginInput) {
    const resultado = loginSchema.safeParse(valores);
    if (!resultado.success) {
      form.setFields(
        resultado.error.issues.map((issue) => ({
          name: issue.path[0] as keyof LoginInput,
          errors: [issue.message],
        })),
      );
      return;
    }
    login.mutate(resultado.data);
  }

  return (
    <main className={estilos.pagina}>
      <section className={estilos.cartao}>
        <header className={estilos.cabecalho}>
          <Marca tamanho={40} />
          <Typography.Title level={3}>Entrar no Prumo</Typography.Title>
          <Typography.Text type="secondary">Suas finanças, no eixo.</Typography.Text>
        </header>

        {login.isError && (
          <Alert type="error" showIcon title={login.error.message} className={estilos.alerta} />
        )}

        <Form form={form} layout="vertical" requiredMark={false} onFinish={entrar}>
          <Form.Item label="E-mail" name="email">
            <Input type="email" autoComplete="username" autoFocus size="large" />
          </Form.Item>
          <Form.Item label="Senha" name="senha">
            <Input.Password autoComplete="current-password" size="large" />
          </Form.Item>
          <Button type="primary" htmlType="submit" size="large" block loading={login.isPending}>
            Entrar
          </Button>
        </Form>
      </section>
    </main>
  );
}
