import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env.ts";

export interface Email {
  para: string;
  assunto: string;
  texto: string;
}

/** Nos testes nada sai: os e-mails ficam aqui para conferir. */
export const caixaDeTeste: Email[] = [];

let transporte: Transporter | undefined;

/** Sem o SMTP configurado no .env, o Prumo não manda e-mail (e avisa quem chamou). */
export function emailConfigurado(): boolean {
  if (env.NODE_ENV === "test") return true;
  return Boolean(env.SMTP_HOST && env.SMTP_USUARIO && env.SMTP_SENHA && env.EMAIL_REMETENTE);
}

export async function enviarEmail(email: Email): Promise<void> {
  if (env.NODE_ENV === "test") {
    caixaDeTeste.push(email);
    return;
  }
  transporte ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    // 465 já abre cifrado; 587 começa aberto e passa a cifrar (STARTTLS, exigido abaixo).
    secure: env.SMTP_PORT === 465,
    requireTLS: env.SMTP_PORT !== 465,
    auth: { user: env.SMTP_USUARIO, pass: env.SMTP_SENHA },
  });
  await transporte.sendMail({
    from: env.EMAIL_REMETENTE,
    to: email.para,
    subject: email.assunto,
    text: email.texto,
  });
}
