/**
 * O que o jsdom não tem e o Prumo usa (o tema segue o modo do sistema; o antd mede a tela).
 * Importado antes de qualquer tela, para valer já no carregamento dos módulos.
 */

// Tela de computador, tema claro: "(min-width: ...)" vale; "prefers-color-scheme: dark", não.
window.matchMedia ??= (consulta: string) =>
  ({
    matches: consulta.includes("min-width"),
    media: consulta,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }) as MediaQueryList;

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
