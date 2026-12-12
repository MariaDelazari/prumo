import { NOMES_ENTIDADE } from "@prumo/shared";
import { App, Button, Empty, Result, Skeleton, Tooltip } from "antd";
import { Clock, Copy, ExternalLink, Globe, Hash, ScrollText } from "lucide-react";
import { Link, useLocation, useParams } from "react-router";
import { LinkVoltar } from "../../components/PaginaCadastro.tsx";
import { Sigla } from "../../components/Sigla.tsx";
import { useSessao } from "../auth/api.ts";
import { LISTA_LOGS, useLog } from "./api.ts";
import estilos from "./logs.module.css";
import { dataHora, frase, nomeDoCampo, Valor } from "./valores.tsx";

/** Um registro dos logs: quem, quando, de onde e, campo a campo, o antes e o depois. */
export function LogDetalhePage() {
  const { id = "" } = useParams();
  const { data: log, isPending, isError } = useLog(id);
  const { message } = App.useApp();
  const { data: eu } = useSessao();
  // Volta para a lista com os mesmos filtros (vieram no endereço de onde se clicou).
  const voltar = { para: `${LISTA_LOGS}${useLocation().search}`, rotulo: "Logs" };

  if (isPending) return <Skeleton active />;
  if (isError || !log) {
    return (
      <Result
        status="404"
        title="Registro não encontrado"
        extra={
          <Link to={LISTA_LOGS}>
            <Button type="primary">Voltar para Logs</Button>
          </Link>
        }
      />
    );
  }

  // Numa edição, antes e depois sempre aparecem (mesmo se o campo estava em branco).
  const editou = log.acao === "editar";
  const soDepois = !editou && log.mudancas.every((m) => m.antes === null);
  const soAntes = !editou && log.mudancas.every((m) => m.depois === null);
  // Cada um só abre os próprios registros: o de outra pessoa daria "não encontrado"
  // (usuários e grupos são de todos, abrem sempre).
  const deTodos = log.entidade === "usuario" || log.entidade === "grupo_permissao";
  const podeAbrir = log.link && log.acao !== "excluir" && (deTodos || log.quem.id === eu?.id);
  const copiar = (texto: string) =>
    void navigator.clipboard.writeText(texto).then(() => message.success("Copiado."));

  return (
    <>
      <LinkVoltar {...voltar} />
      <header className={estilos.topo}>
        <Sigla nome={log.quem.nome} />
        <div>
          <h1>
            {log.quem.nome} · {frase(log.acao, log.entidade).toLowerCase()}
          </h1>
          {log.resumo && <p>{log.resumo}</p>}
        </div>
        {podeAbrir && log.link && (
          <Link to={log.link}>
            <Button icon={<ExternalLink aria-hidden />}>
              Abrir {(NOMES_ENTIDADE[log.entidade] ?? "registro").toLowerCase()}
            </Button>
          </Link>
        )}
      </header>

      <dl className={estilos.fatos}>
        <div>
          <dt>
            <Clock aria-hidden /> Quando
          </dt>
          <dd>{dataHora(log.quando)}</dd>
        </div>
        <div>
          <dt>
            <ScrollText aria-hidden /> Quem
          </dt>
          <dd>
            {log.quem.nome}
            <small>{log.email}</small>
          </dd>
        </div>
        <div>
          <dt>
            <Globe aria-hidden /> De onde (IP)
          </dt>
          <dd>
            <code>{log.ip ?? "—"}</code>
          </dd>
        </div>
        <div>
          <dt>
            <Hash aria-hidden /> Requisição
          </dt>
          <dd className={estilos.requisicao}>
            <code>{log.requestId ?? "—"}</code>
            {log.requestId && (
              <Tooltip title="Copiar">
                <Button
                  type="text"
                  size="small"
                  aria-label="Copiar o id da requisição"
                  icon={<Copy aria-hidden />}
                  onClick={() => copiar(log.requestId ?? "")}
                />
              </Tooltip>
            )}
          </dd>
        </div>
      </dl>

      <section className={estilos.painel}>
        <h2>{soDepois ? "O que foi gravado" : soAntes ? "O que havia" : "O que mudou"}</h2>
        {log.mudancas.length ? (
          <table className={estilos.mudancas}>
            <thead>
              <tr>
                <th>Campo</th>
                {!soDepois && <th>Antes</th>}
                {!soAntes && <th>Depois</th>}
              </tr>
            </thead>
            <tbody>
              {log.mudancas.map((m) => (
                <tr key={m.campo}>
                  <th scope="row">{nomeDoCampo(m.campo)}</th>
                  {!soDepois && (
                    <td className={soAntes ? undefined : estilos.antes}>
                      <Valor campo={m.campo} valor={m.antes} nomes={log.nomes} />
                    </td>
                  )}
                  {!soAntes && (
                    <td className={soDepois ? undefined : estilos.depois}>
                      <Valor campo={m.campo} valor={m.depois} nomes={log.nomes} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Sem detalhes gravados." />
        )}
      </section>
    </>
  );
}
