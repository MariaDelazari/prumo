import { type ThemeConfig, theme } from "antd";

/**
 * Paleta do Prumo: esmeralda sobre neutros quase pretos.
 * As mesmas cores existem como variáveis CSS em `global.css`, para os CSS Modules.
 */
const CORES = {
  claro: {
    primaria: "#059669",
    fundo: "#f6f8f7",
    superficie: "#ffffff",
    borda: "#e3e8e5",
    texto: "#0a0f0d",
    textoSecundario: "#5f6b66",
  },
  escuro: {
    primaria: "#10b981",
    fundo: "#09090b",
    superficie: "#18181b",
    borda: "#27272a",
    texto: "#fafafa",
    textoSecundario: "#a1a1aa",
  },
};

const FONTE =
  "'Inter Variable', system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

export function criarTema(escuro: boolean): ThemeConfig {
  const cor = escuro ? CORES.escuro : CORES.claro;
  return {
    algorithm: escuro ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      colorPrimary: cor.primaria,
      colorInfo: cor.primaria,
      colorSuccess: cor.primaria,
      colorError: "#f43f5e",
      colorWarning: "#f59e0b",
      colorText: cor.texto,
      colorTextSecondary: cor.textoSecundario,
      colorBorder: cor.borda,
      colorBorderSecondary: cor.borda,
      colorBgLayout: cor.fundo,
      colorBgContainer: cor.superficie,
      colorBgElevated: cor.superficie,
      // No escuro, texto escuro sobre o esmeralda claro fica mais legível que branco.
      ...(escuro && { colorTextLightSolid: "#04120c" }),
      borderRadius: 10,
      fontFamily: FONTE,
      controlHeight: 38,
    },
    components: {
      // Botões grandes (ações principais das telas) um pouco mais arredondados e firmes.
      Button: {
        controlHeightLG: 44,
        borderRadiusLG: 12,
        contentFontSizeLG: 15,
        fontWeight: 600,
        primaryShadow: "0 4px 14px rgba(16, 185, 129, 0.3)",
      },
      // O menu lateral é sempre escuro, nos dois temas.
      Menu: {
        darkItemBg: "#09090b",
        darkSubMenuItemBg: "#09090b",
        darkItemColor: "#a1a1aa",
        darkGroupTitleColor: "#71717a",
        darkItemHoverColor: "#fafafa",
        darkItemSelectedBg: "rgba(16, 185, 129, 0.16)",
        darkItemSelectedColor: "#34d399",
        itemHeight: 38,
        itemMarginInline: 0,
        itemBorderRadius: 8,
      },
    },
  };
}
