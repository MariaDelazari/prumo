import {
  type Acao,
  ACOES_DA_AREA,
  type Area,
  GRUPOS_DE_AREAS,
  NOMES_AREA,
  type Permissao,
  type Permissoes,
  TODAS_AS_PERMISSOES,
} from "@prumo/shared";
import { Button, Checkbox, Select } from "antd";
import estilos from "./usuarios.module.css";

const chave = (area: Area, acao: Acao) => `${area}.${acao}` as Permissao;
const daArea = (area: Area) => ACOES_DA_AREA[area].map(({ acao }) => chave(area, acao));
const VER_TUDO = TODAS_AS_PERMISSOES.filter((p) => p.endsWith(".ver"));

/**
 * As permissões do grupo: uma caixinha por ação, um cartão por tela (como no LookOS e no
 * Arena Fácil). Nada é liberado sem marcar. Marcar uma ação marca "ver" a tela; desmarcar
 * "ver" tira a tela inteira.
 */
export function CampoPermissoes(props: {
  value?: Permissoes;
  onChange?: (valor: Permissoes) => void;
  disabled?: boolean;
  /** Outros grupos, para começar com as permissões de um deles. */
  modelos?: { id: string; nome: string; permissoes: Permissoes }[];
}) {
  const valor = props.value ?? [];
  const tem = (p: Permissao) => valor.includes(p);
  const total = TODAS_AS_PERMISSOES.length;

  // Sempre na ordem do catálogo, sem repetir.
  const mudar = (novas: Permissao[]) =>
    props.onChange?.(TODAS_AS_PERMISSOES.filter((p) => novas.includes(p)));
  const sem = (tirar: Permissao[]) => valor.filter((p) => !tirar.includes(p));

  function marcar(area: Area, acao: Acao, marcado: boolean) {
    if (!marcado) mudar(acao === "ver" ? sem(daArea(area)) : sem([chave(area, acao)]));
    else mudar([...valor, chave(area, acao), chave(area, "ver")]);
  }
  const marcarArea = (area: Area, marcado: boolean) =>
    mudar(marcado ? [...valor, ...daArea(area)] : sem(daArea(area)));

  return (
    <div className={estilos.permissoes}>
      <div className={estilos.contagem}>
        <span>
          <strong>{valor.length}</strong> de {total} ações liberadas
        </span>
        {!props.disabled && (
          <span className={estilos.atalhos}>
            {!!props.modelos?.length && (
              <Select
                size="small"
                value={null}
                placeholder="Copiar de outro grupo"
                aria-label="Copiar as permissões de outro grupo"
                className={estilos.copiarDe}
                popupMatchSelectWidth={false}
                options={props.modelos.map((g) => ({ value: g.id, label: g.nome }))}
                onChange={(id: string) =>
                  mudar(props.modelos?.find((g) => g.id === id)?.permissoes ?? valor)
                }
              />
            )}
            <Button size="small" onClick={() => mudar(VER_TUDO)}>
              Só consultar
            </Button>
            <Button size="small" onClick={() => mudar(TODAS_AS_PERMISSOES)}>
              Liberar tudo
            </Button>
            <Button size="small" type="text" disabled={!valor.length} onClick={() => mudar([])}>
              Limpar
            </Button>
          </span>
        )}
      </div>
      {GRUPOS_DE_AREAS.map((grupo) => (
        <section key={grupo.nome} className={estilos.grupoAreas}>
          <h3>{grupo.nome}</h3>
          <div className={estilos.cartoesPermissao}>
            {grupo.areas.map((area) => {
              const acoes = ACOES_DA_AREA[area];
              const feitos = acoes.filter(({ acao }) => tem(chave(area, acao))).length;
              return (
                <fieldset key={area} className={feitos ? estilos.comPermissao : undefined}>
                  <legend>
                    <Checkbox
                      disabled={props.disabled}
                      checked={feitos === acoes.length}
                      indeterminate={feitos > 0 && feitos < acoes.length}
                      onChange={(e) => marcarArea(area, e.target.checked)}
                    >
                      <strong>{NOMES_AREA[area].nome}</strong>
                    </Checkbox>
                    <small className={estilos.feitos}>
                      {feitos}/{acoes.length}
                    </small>
                  </legend>
                  <p className={estilos.descricaoArea}>{NOMES_AREA[area].descricao}</p>
                  <div className={estilos.acoesArea}>
                    {acoes.map(({ acao, nome }) => (
                      <Checkbox
                        key={acao}
                        disabled={props.disabled}
                        checked={tem(chave(area, acao))}
                        onChange={(e) => marcar(area, acao, e.target.checked)}
                      >
                        {nome}
                      </Checkbox>
                    ))}
                  </div>
                </fieldset>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
