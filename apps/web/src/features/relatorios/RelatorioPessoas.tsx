import { NOMES_TIPO_CHAVE_PIX, type Pessoa } from "@prumo/shared";
import { Button, Empty, Segmented, Select, Skeleton } from "antd";
import { Copy, HandCoins, Scale, Users, Wallet } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { BotaoPdf } from "../../components/BotaoPdf.tsx";
import { CartaoMetrica, GradeMetricas } from "../../components/CartaoMetrica.tsx";
import { useCopiar } from "../../lib/copiar.ts";
import { diasEntre, formatarData, formatarReais, hoje } from "../../lib/formatos.ts";
import { useParcelas } from "../lancamentos/api.ts";
import { usePessoas } from "../pessoas/api.ts";
import { type DividaPessoa, dividasPorPessoa, faltaDa, meDeve } from "../pessoas/dividas.ts";
import estilos from "./RelatoriosPage.module.css";

type Lado = "todos" | "meDevem" | "devo";
const ROTULO_LADO: Record<Lado, string> = {
  todos: "Todos",
  meDevem: "Me devem",
  devo: "Eu devo",
};

/** Quem te deve e a quem você deve: por pessoa, com a chave PIX e o que está em aberto. */
export function RelatorioPessoas() {
  const { data: parcelas, isPending } = useParcelas({ pendentes: "true" });
  const { data: pessoas = [] } = usePessoas();
  const [lado, setLado] = useState<Lado>("todos");
  const [pessoaId, setPessoaId] = useState<string | null>(null);
  const [soVencidas, setSoVencidas] = useState(false);
  const dia = hoje();

  // Filtra as parcelas antes de somar: os totais batem com o que aparece.
  const filtradas = (parcelas ?? []).filter(
    (p) =>
      (lado === "todos" || (lado === "meDevem") === meDeve(p)) &&
      (!pessoaId || p.pessoaId === pessoaId) &&
      (!soVencidas || p.vencimento < dia),
  );
  const dividas = dividasPorPessoa(filtradas);
  const meDevem = dividas.reduce((s, d) => s + d.meDeve, 0);
  const devo = dividas.reduce((s, d) => s + d.devo, 0);
  const pessoa = (id: string) => pessoas.find((p) => p.id === id);
  const filtros = [
    ROTULO_LADO[lado],
    pessoaId && pessoa(pessoaId)?.nome,
    soVencidas && "só vencidas",
  ].filter(Boolean);

  return (
    <div className={estilos.relatorio}>
      <div className={estilos.filtros}>
        <Segmented<Lado>
          value={lado}
          onChange={setLado}
          options={(Object.keys(ROTULO_LADO) as Lado[]).map((l) => ({
            value: l,
            label: ROTULO_LADO[l],
          }))}
        />
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Todas as pessoas"
          className={estilos.filtroSelect}
          value={pessoaId}
          onChange={(v) => setPessoaId(v ?? null)}
          options={pessoas.map((p) => ({ value: p.id, label: p.nome }))}
        />
        <Segmented
          value={soVencidas ? "vencidas" : "abertas"}
          onChange={(v) => setSoVencidas(v === "vencidas")}
          options={[
            { value: "abertas", label: "Tudo em aberto" },
            { value: "vencidas", label: "Só vencidas" },
          ]}
        />
        <span className={estilos.espaco} />
        <BotaoPdf titulo="Quem deve" />
      </div>
      <p className="so-impressao">
        Quem deve · {filtros.join(" · ")} · gerado em {formatarData(dia)}
      </p>

      {isPending ? (
        <Skeleton active />
      ) : (
        <>
          <GradeMetricas>
            <CartaoMetrica
              tom="entrada"
              icone={<HandCoins aria-hidden />}
              rotulo="Me devem"
              valor={formatarReais(meDevem)}
              detalhe="O que falta receber das pessoas"
            />
            <CartaoMetrica
              tom="saida"
              icone={<Wallet aria-hidden />}
              rotulo="Eu devo"
              valor={formatarReais(devo)}
              detalhe="O que falta pagar às pessoas"
            />
            <CartaoMetrica
              tom={meDevem - devo < 0 ? "saida" : "entrada"}
              icone={<Scale aria-hidden />}
              rotulo="Saldo"
              valor={formatarReais(meDevem - devo)}
              detalhe="Me devem menos eu devo"
            />
            <CartaoMetrica
              tom="neutro"
              icone={<Users aria-hidden />}
              rotulo="Pessoas"
              valor={String(dividas.length)}
              detalhe={dividas.length === 1 ? "com conta em aberto" : "com contas em aberto"}
            />
          </GradeMetricas>
          {!dividas.length ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Nada em aberto com ninguém por aqui."
            />
          ) : (
            <div className={estilos.pessoas}>
              {dividas.map((d) => (
                <CartaoPessoa key={d.pessoaId} divida={d} pessoa={pessoa(d.pessoaId)} dia={dia} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function CartaoPessoa(props: { divida: DividaPessoa; pessoa?: Pessoa; dia: string }) {
  const { divida, pessoa, dia } = props;
  const copiar = useCopiar();
  const pix = pessoa?.pix;

  return (
    <section className={estilos.cartaoPessoa}>
      <header>
        <div>
          <h3>
            <Link to={`/pessoas/${divida.pessoaId}`}>{pessoa?.nome ?? "Pessoa"}</Link>
          </h3>
          {pix ? (
            <span className={estilos.pix}>
              PIX ({pix.tipoChave ? NOMES_TIPO_CHAVE_PIX[pix.tipoChave] : "chave"}):{" "}
              <b>{pix.chave}</b>
              <Button
                type="text"
                size="small"
                aria-label="Copiar a chave PIX"
                icon={<Copy aria-hidden />}
                onClick={() => copiar(pix.chave ?? "", "Chave PIX copiada.")}
              />
            </span>
          ) : (
            <span className={estilos.semPix}>
              Sem chave PIX. <Link to={`/pessoas/${divida.pessoaId}`}>Cadastrar</Link>
            </span>
          )}
        </div>
        <div className={estilos.valoresPessoa}>
          {divida.meDeve > 0 && (
            <span>
              <small>Me deve</small>
              <strong className={estilos.positivo}>{formatarReais(divida.meDeve)}</strong>
            </span>
          )}
          {divida.devo > 0 && (
            <span>
              <small>Eu devo</small>
              <strong className={estilos.negativo}>{formatarReais(divida.devo)}</strong>
            </span>
          )}
        </div>
      </header>
      <table className={estilos.tabela}>
        <thead>
          <tr>
            <th>Vencimento</th>
            <th>Descrição</th>
            <th>Quem paga</th>
            <th className={estilos.numero}>Falta</th>
          </tr>
        </thead>
        <tbody>
          {divida.parcelas.map((p) => {
            const atraso = diasEntre(p.vencimento, dia);
            return (
              <tr key={p.id}>
                <td>
                  {formatarData(p.vencimento)}
                  {atraso > 0 && <small className={estilos.atraso}> {atraso} dias atrasada</small>}
                </td>
                <td>
                  <Link to={`/lancamentos/${p.lancamentoId}`}>{p.descricao}</Link>
                  {p.totalParcelas > 1 && (
                    <small>
                      {" "}
                      {p.numero}/{p.totalParcelas}
                    </small>
                  )}
                </td>
                <td>{meDeve(p) ? "Me paga" : "Eu pago"}</td>
                <td
                  className={`${estilos.numero} ${meDeve(p) ? estilos.positivo : estilos.negativo}`}
                >
                  {formatarReais(faltaDa(p))}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
