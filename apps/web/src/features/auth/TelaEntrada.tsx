import { ConfigProvider, type ThemeConfig, Typography } from "antd";
import type { ReactNode } from "react";
import { BotaoTema } from "../../components/BotaoTema.tsx";
import { Marca } from "../../components/Marca.tsx";
import estilos from "./LoginPage.module.css";

const TEMA_FORMULARIO: ThemeConfig = {
  token: { controlHeightLG: 48, borderRadiusLG: 12, fontSizeLG: 15 },
};

/** Moldura das telas de fora do sistema: entrar, esqueci a senha e nova senha. */
export function TelaEntrada(props: { titulo: string; subtitulo: string; children: ReactNode }) {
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

        {/* Campos e botão maiores só nestas telas. */}
        <ConfigProvider theme={TEMA_FORMULARIO}>
          <div className={estilos.cartao}>
            <div className={estilos.marcaCartao}>
              <Marca tamanho={40} />
            </div>
            <Typography.Title level={2} className={estilos.titulo}>
              {props.titulo}
            </Typography.Title>
            <Typography.Text type="secondary" className={estilos.subtitulo}>
              {props.subtitulo}
            </Typography.Text>
            {props.children}
          </div>
        </ConfigProvider>

        <Typography.Text type="secondary" className={estilos.rodape}>
          Prumo · finanças pessoais
        </Typography.Text>
      </section>
    </main>
  );
}
