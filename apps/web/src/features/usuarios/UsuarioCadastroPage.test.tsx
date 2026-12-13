// @vitest-environment jsdom
import { cleanup, screen } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderizar, sessaoCom, simularApi } from "../../test/tela.tsx";
import { UsuarioCadastroPage } from "./UsuarioCadastroPage.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const carla = {
  id: "carla",
  nome: "Carla",
  email: "carla@exemplo.com",
  grupoId: "familia",
  ativo: true,
  apelido: null,
  telefone: null,
  nascimento: null,
  endereco: null,
  avatar: null,
};
const grupos = [
  { id: "familia", nome: "Família", administrador: false, permissoes: [], usuarios: 1 },
];

function abrirCadastroDaCarla(administrador: boolean) {
  const sessao = sessaoCom("usuarios.ver", "usuarios.editar");
  simularApi({
    "/auth/sessao": { usuario: { ...sessao.usuario, administrador } },
    "/usuarios/grupos": grupos,
    "/usuarios": [carla],
  });
  renderizar(
    <Routes>
      <Route path="/configuracoes/usuarios/:id" element={<UsuarioCadastroPage />} />
    </Routes>,
    "/configuracoes/usuarios/carla",
  );
}

describe("cadastro de usuário: acesso de outra pessoa", () => {
  it("quem gerencia usuários sem ser administrador não troca e-mail nem senha", async () => {
    abrirCadastroDaCarla(false);
    expect(await screen.findByText(/Só um administrador troca o e-mail ou a senha/)).toBeTruthy();
    expect((screen.getByLabelText("E-mail") as HTMLInputElement).disabled).toBe(true);
    expect(screen.queryByLabelText("Nova senha")).toBeNull();
  });

  it("o administrador troca os dois", async () => {
    abrirCadastroDaCarla(true);
    expect(await screen.findByLabelText("Nova senha")).toBeTruthy();
    expect((screen.getByLabelText("E-mail") as HTMLInputElement).disabled).toBe(false);
  });
});
