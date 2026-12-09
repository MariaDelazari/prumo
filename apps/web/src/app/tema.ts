import type { ThemeConfig } from "antd";

/** Tokens visuais do Prumo. Toda cor da interface parte daqui. */
export const tema: ThemeConfig = {
  token: {
    colorPrimary: "#1f5c4d",
    colorInfo: "#1f5c4d",
    colorSuccess: "#2f7d4f",
    colorWarning: "#b7791f",
    colorError: "#b42318",
    colorText: "#17211d",
    colorTextSecondary: "#5b6661",
    colorBorder: "#dfe4e1",
    colorBorderSecondary: "#eceff0",
    colorBgLayout: "#f6f7f5",
    borderRadius: 8,
    fontFamily:
      "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    controlHeight: 38,
  },
  components: {
    Layout: { siderBg: "#14312a", headerBg: "#ffffff", headerHeight: 56, headerPadding: "0 24px" },
    Menu: {
      darkItemBg: "#14312a",
      darkItemSelectedBg: "#1f5c4d",
      darkItemColor: "#b9c8c1",
      darkItemHoverColor: "#ffffff",
    },
  },
};
