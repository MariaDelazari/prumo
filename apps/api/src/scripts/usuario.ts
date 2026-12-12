/**
 * Comando administrativo, executado no servidor:
 *   npm run usuario -- criar --email voce@exemplo.com
 *   npm run usuario -- redefinir-senha --email voce@exemplo.com
 *
 * A senha é pedida no terminal sem aparecer na tela (nunca por argumento,
 * para não ficar no histórico do shell).
 */
import { parseArgs } from "node:util";
import { z } from "@prumo/shared";
import { dataSource } from "../database/data-source.ts";
import { criarUsuario, redefinirSenha } from "../modules/auth/auth.service.ts";
import { AppError } from "../shared/errors.ts";

function perguntarSenha(pergunta: string): Promise<string> {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) {
    throw new Error("Execute este comando em um terminal interativo.");
  }

  return new Promise((resolve) => {
    let senha = "";
    stdout.write(pergunta);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    // Senha colada chega num pedaço só (às vezes com o Enter junto): lê tecla por tecla.
    const aoDigitar = (pedaco: string) => {
      for (const tecla of pedaco) {
        if (tecla === "\u0003") {
          stdout.write("\n");
          process.exit(130);
        } else if (tecla === "\r" || tecla === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", aoDigitar);
          stdout.write("\n");
          resolve(senha);
          return;
        } else if (tecla === "\u007f" || tecla === "\b") {
          senha = senha.slice(0, -1);
        } else {
          senha += tecla;
        }
      }
    };
    stdin.on("data", aoDigitar);
  });
}

async function lerNovaSenha(): Promise<string> {
  const senha = await perguntarSenha("Nova senha: ");
  const confirmacao = await perguntarSenha("Confirme a senha: ");
  if (senha !== confirmacao) throw new AppError("As senhas não conferem.");
  return senha;
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { email: { type: "string" } },
  });
  const comando = positionals[0];
  if (comando !== "criar" && comando !== "redefinir-senha") {
    throw new AppError("Uso: npm run usuario -- <criar|redefinir-senha> --email voce@exemplo.com");
  }
  const email = z.string().trim().toLowerCase().pipe(z.email()).safeParse(values.email);
  if (!email.success) throw new AppError("Informe um e-mail válido com --email.");

  await dataSource.initialize();
  try {
    if (await dataSource.showMigrations()) {
      throw new AppError("Existem migrations pendentes. Rode `npm run migration:run` primeiro.");
    }
    const senha = await lerNovaSenha();
    if (comando === "criar") {
      await criarUsuario(email.data, senha, { categoriasPadrao: true });
      console.log(`Usuário ${email.data} criado.`);
    } else {
      await redefinirSenha(email.data, senha);
      console.log("Senha redefinida. Todas as sessões abertas foram encerradas.");
    }
  } finally {
    await dataSource.destroy();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof AppError ? err.message : err);
  process.exit(1);
});
