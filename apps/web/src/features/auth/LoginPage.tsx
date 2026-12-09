import {
  CalendarOutlined,
  LockOutlined,
  MailOutlined,
  SafetyOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import { type LoginInput, loginSchema } from "@prumo/shared";
import { Alert, Button, Form, Input, Typography } from "antd";
import { BotaoTema } from "../../components/BotaoTema.tsx";
import { Marca } from "../../components/Marca.tsx";
import { useLogin } from "./api.ts";
import estilos from "./LoginPage.module.css";

const DESTAQUES = [
  { icone: <WalletOutlined />, texto: "Contas, cartões e saldos em um só lugar" },
  { icone: <CalendarOutlined />, texto: "Parcelas e compromissos sempre à vista" },
  { icone: <SafetyOutlined />, texto: "Seus dados no seu próprio servidor" },
];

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
            A clareza de saber de onde vem e para onde vai cada centavo.
          </p>
          <ul className={estilos.destaques}>
            {DESTAQUES.map(({ icone, texto }) => (
              <li key={texto}>
                <span className={estilos.icone}>{icone}</span>
                {texto}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={estilos.lado}>
        <div className={estilos.acoes}>
          <BotaoTema />
        </div>

        <div className={estilos.formulario}>
          <div className={estilos.marcaCompacta}>
            <Marca tamanho={40} />
          </div>
          <Typography.Title level={2} className={estilos.titulo}>
            Entrar no Prumo
          </Typography.Title>
          <Typography.Text type="secondary">Que bom te ver por aqui.</Typography.Text>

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
                placeholder="voce@exemplo.com"
                prefix={<MailOutlined className={estilos.prefixo} />}
              />
            </Form.Item>
            <Form.Item label="Senha" name="senha">
              <Input.Password
                autoComplete="current-password"
                size="large"
                placeholder="Sua senha"
                prefix={<LockOutlined className={estilos.prefixo} />}
              />
            </Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              block
              loading={login.isPending}
              className={estilos.botao}
            >
              Entrar
            </Button>
          </Form>
        </div>

        <Typography.Text type="secondary" className={estilos.rodape}>
          Prumo · finanças pessoais
        </Typography.Text>
      </section>
    </main>
  );
}
