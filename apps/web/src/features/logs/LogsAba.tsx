import { type FiltroLogs, type ItemLog, NOMES_ACAO, NOMES_ENTIDADE } from "@prumo/shared";
import { Button, Input, Select } from "antd";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { AvatarUsuario } from "../../components/AvatarUsuario.tsx";
import { EtiquetaTabela, NomeTabela, TabelaCadastro } from "../../components/TabelaCadastro.tsx";
import { LISTA_LOGS, useLogs } from "./api.ts";
import estilos from "./logs.module.css";
import { frase } from "./valores.tsx";

const opcoes = (nomes: Record<string, string>) =>
  Object.entries(nomes)
    .map(([value, label]) => ({ value, label }))
    .toSorted((a, b) => a.label.localeCompare(b.label, "pt-BR"));

const CHAVES = ["de", "ate", "usuarioId", "entidade", "acao", "busca"] as const;

/**
 * Configurações › Logs: tudo o que foi feito no Prumo, por todos, com filtros.
 * Os filtros ficam no endereço: voltar do detalhe mantém a tela como estava.
 */
export function LogsAba() {
  const [parametros, setParametros] = useSearchParams();
  const navigate = useNavigate();
  const filtro: FiltroLogs = {
    ...Object.fromEntries(CHAVES.map((c) => [c, parametros.get(c) ?? undefined])),
    pagina: Number(parametros.get("pagina")) || 1,
  };
  const { data, isError, refetch } = useLogs(filtro);
  // A busca vai para a API só quando a pessoa para de digitar.
  const [busca, setBusca] = useState(filtro.busca ?? "");
  const filtrado = CHAVES.some((c) => parametros.get(c));

  function mudar(novos: Partial<Record<(typeof CHAVES)[number] | "pagina", string | undefined>>) {
    const proximo = new URLSearchParams(parametros);
    for (const [chave, valor] of Object.entries(novos)) {
      if (valor) proximo.set(chave, valor);
      else proximo.delete(chave);
    }
    // Filtro novo volta para a primeira página.
    if (!("pagina" in novos)) proximo.delete("pagina");
    setParametros(proximo, { replace: true });
  }

  useEffect(() => {
    // Compara sem os espaços das pontas: a URL guarda o termo já aparado.
    if (busca.trim() === (parametros.get("busca") ?? "")) return;
    const espera = setTimeout(() => mudar({ busca: busca.trim() || undefined }), 400);
    return () => clearTimeout(espera);
  });

  return (
    <TabelaCadastro<ItemLog>
      extra={
        <div className={estilos.filtros}>
          <Input
            type="date"
            aria-label="De"
            className={estilos.data}
            value={filtro.de ?? ""}
            onChange={(e) => mudar({ de: e.target.value || undefined })}
          />
          <span className={estilos.ate}>até</span>
          <Input
            type="date"
            aria-label="Até"
            className={estilos.data}
            value={filtro.ate ?? ""}
            onChange={(e) => mudar({ ate: e.target.value || undefined })}
          />
          <Select
            allowClear
            className={estilos.select}
            placeholder="Quem"
            aria-label="Quem"
            value={filtro.usuarioId}
            onChange={(v?: string) => mudar({ usuarioId: v })}
            options={data?.usuarios.map((u) => ({ value: u.id, label: u.nome }))}
            popupMatchSelectWidth={false}
          />
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            className={estilos.select}
            placeholder="Onde"
            aria-label="Onde"
            value={filtro.entidade}
            onChange={(v?: string) => mudar({ entidade: v })}
            options={opcoes(NOMES_ENTIDADE)}
            popupMatchSelectWidth={false}
          />
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            className={estilos.select}
            placeholder="Ação"
            aria-label="Ação"
            value={filtro.acao}
            onChange={(v?: string) => mudar({ acao: v })}
            options={opcoes(NOMES_ACAO)}
            popupMatchSelectWidth={false}
          />
          {filtrado && (
            <Button
              type="link"
              onClick={() => {
                setBusca("");
                setParametros(new URLSearchParams(), { replace: true });
              }}
            >
              Limpar filtros
            </Button>
          )}
        </div>
      }
      busca={{ valor: busca, aoMudar: setBusca, placeholder: "Buscar nome, valor, IP..." }}
      dados={data?.itens}
      erro={
        isError ? { titulo: "Não foi possível carregar os logs", aoTentarDeNovo: refetch } : null
      }
      vazio={filtrado ? "Nada encontrado com esses filtros." : "Nada registrado ainda."}
      contagem={["registro", "registros"]}
      paginas={
        data && {
          atual: filtro.pagina,
          total: data.total,
          porPagina: data.porPagina,
          aoMudar: (pagina) => mudar({ pagina: String(pagina) }),
        }
      }
      // Os filtros vão junto, para o "← Logs" do detalhe voltar à mesma lista.
      aoAbrir={(item) => navigate(`${LISTA_LOGS}/${item.id}?${parametros}`)}
      colunas={[
        {
          title: "Quando",
          key: "quando",
          width: 150,
          render: (_, item) => {
            const data = new Date(item.quando);
            return (
              <NomeTabela
                nome={data.toLocaleDateString("pt-BR")}
                detalhe={data.toLocaleTimeString("pt-BR")}
              />
            );
          },
        },
        {
          title: "Quem",
          key: "quem",
          responsive: ["sm"],
          render: (_, item) => (
            <span className={estilos.quem}>
              <AvatarUsuario usuario={item.quem} tamanho={30} />
              {item.quem.nome}
            </span>
          ),
        },
        {
          title: "O quê",
          key: "acao",
          render: (_, item) => (
            <NomeTabela nome={frase(item.acao, item.entidade)} detalhe={item.resumo || undefined} />
          ),
        },
        {
          title: "Onde",
          key: "entidade",
          responsive: ["md"],
          render: (_, item) => (
            <EtiquetaTabela>{NOMES_ENTIDADE[item.entidade] ?? item.entidade}</EtiquetaTabela>
          ),
        },
        {
          title: "IP",
          key: "ip",
          responsive: ["xl"],
          render: (_, item) => <code className={estilos.ip}>{item.ip ?? "—"}</code>,
        },
      ]}
    />
  );
}
