import {
  AREAS,
  NOMES_AREA,
  ACOES_DA_AREA,
  pode,
  perfilSchema,
  type PerfilInput,
  type Situacao2fa,
  type UsuarioSessao,
} from "@prumo/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { App, Button, Form, Input, Segmented, Skeleton, Switch } from "antd";
import {
  Armchair,
  CalendarHeart,
  Camera,
  Check,
  CircleCheck,
  CirclePlus,
  DatabaseBackup,
  ImagePlus,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MonitorSmartphone,
  Moon,
  Palette,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Type,
  UserRound,
  Wind,
  X,
} from "lucide-react";
import { type CSSProperties, type ReactNode, useState } from "react";
import { type EscolhaTema, type TamanhoTexto, useTema, ZOOM_TEXTO } from "../../app/modo-tema.tsx";
import { estiloDaCapa } from "../../components/CapaPerfil.ts";
import { useSearchParams } from "react-router";
import { formatarTelefone } from "../../lib/formatos.ts";
import { api } from "../../lib/http.ts";
import { validarFormulario } from "../../lib/formulario.ts";
import { CHAVE_SESSAO, useLogout, useSessao } from "../auth/api.ts";
import { SegurancaAba } from "../auth/SegurancaAba.tsx";
import { Aparelhos } from "./Aparelhos.tsx";
import { CamposEndereco, enderecoInicial } from "../../components/CamposEndereco.tsx";
import { Backup } from "./Backup.tsx";
import { EscolherAvatar } from "./EscolherAvatar.tsx";
import { EscolherCapa } from "./EscolherCapa.tsx";
import { AvatarUsuario } from "../../components/AvatarUsuario.tsx";
import estilos from "./PerfilPage.module.css";

type Secao = "dados" | "seguranca" | "aparelhos" | "conforto" | "acesso" | "backup";

const SECOES: { chave: Secao; rotulo: string; icone: ReactNode }[] = [
  { chave: "dados", rotulo: "Dados pessoais", icone: <UserRound aria-hidden /> },
  { chave: "seguranca", rotulo: "Senha e 2FA", icone: <KeyRound aria-hidden /> },
  { chave: "aparelhos", rotulo: "Aparelhos", icone: <MonitorSmartphone aria-hidden /> },
  { chave: "conforto", rotulo: "Conforto", icone: <Armchair aria-hidden /> },
  { chave: "acesso", rotulo: "O que eu acesso", icone: <ShieldCheck aria-hidden /> },
  { chave: "backup", rotulo: "Backup", icone: <DatabaseBackup aria-hidden /> },
];

/** "2026-12-09T..." → "dezembro de 2026". */
const membroDesde = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

/** "1998-04-12" → "12 de abril". */
const aniversario = (data: string) =>
  new Date(`${data}T12:00:00`).toLocaleDateString("pt-BR", { day: "numeric", month: "long" });

/**
 * Quanto do perfil está preenchido, num anel, e a lista do que falta (cada item leva aonde
 * se resolve). Lembra o 2FA junto: é o que mais protege a conta.
 */
function Completo(props: {
  usuario: UsuarioSessao;
  sem2fa: boolean;
  aoIr: (s: Secao | "foto" | "capa") => void;
}) {
  const { usuario, sem2fa, aoIr } = props;
  const itens: { feito: boolean; rotulo: string; secao: Secao | "foto" | "capa" }[] = [
    { feito: !!usuario.avatar, rotulo: "Foto do perfil", secao: "foto" },
    { feito: !!usuario.capa, rotulo: "Capa", secao: "capa" },
    { feito: !!usuario.apelido, rotulo: "Apelido", secao: "dados" },
    { feito: !!usuario.telefone, rotulo: "Telefone", secao: "dados" },
    { feito: !!usuario.nascimento, rotulo: "Aniversário", secao: "dados" },
    { feito: !!usuario.endereco, rotulo: "Endereço", secao: "dados" },
    { feito: !sem2fa, rotulo: "Verificação em duas etapas", secao: "seguranca" },
  ];
  const feitos = itens.filter((i) => i.feito).length;
  const percentual = Math.round((feitos / itens.length) * 100);

  return (
    <section className={estilos.completo}>
      <header>
        <span
          className={estilos.anel}
          style={{ "--parte": `${percentual * 3.6}deg` } as CSSProperties}
          aria-hidden
        >
          <b>{percentual}%</b>
        </span>
        <div>
          <strong>{percentual === 100 ? "Perfil completo" : "Complete seu perfil"}</strong>
          <small>
            {feitos} de {itens.length} itens
          </small>
        </div>
      </header>
      <ul>
        {itens.map((i) => (
          <li key={i.rotulo} className={i.feito ? estilos.feito : undefined}>
            {i.feito ? (
              <>
                <CircleCheck aria-hidden />
                {i.rotulo}
              </>
            ) : (
              <button
                type="button"
                className={i.secao === "seguranca" ? estilos.importante : undefined}
                onClick={() => aoIr(i.secao)}
              >
                {i.secao === "seguranca" ? <ShieldAlert aria-hidden /> : <CirclePlus aria-hidden />}
                {i.rotulo}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * O seu perfil: a capa com a foto e quem você é em cima, as seções em abas logo abaixo e,
 * nos dados pessoais, o quanto falta para completar ao lado.
 */
export function PerfilPage() {
  const { data: usuario } = useSessao();
  const [parametros, setParametros] = useSearchParams();
  const secao: Secao = SECOES.find((s) => s.chave === parametros.get("secao"))?.chave ?? "dados";
  const { data: doisFatores } = useQuery({
    queryKey: ["2fa"],
    queryFn: () => api<Situacao2fa>("/auth/2fa"),
  });
  const logout = useLogout();
  const [trocando, setTrocando] = useState<"foto" | "capa" | null>(null);

  if (!usuario) return <Skeleton active />;
  const sem2fa = !!doisFatores && !doisFatores.ativo;
  const ir = (s: Secao) => setParametros(s === "dados" ? {} : { secao: s });

  return (
    <div className={estilos.pagina}>
      <header className={estilos.topo}>
        <div className={estilos.capa} style={estiloDaCapa(usuario)}>
          <Button
            className={estilos.trocarCapa}
            icon={<ImagePlus aria-hidden />}
            onClick={() => setTrocando("capa")}
          >
            Editar capa
          </Button>
        </div>

        <div className={estilos.identidade}>
          <button
            type="button"
            className={estilos.avatar}
            aria-label="Trocar a foto do perfil"
            title="Trocar a foto"
            onClick={() => setTrocando("foto")}
          >
            <AvatarUsuario usuario={usuario} tamanho={132} />
            <span className={estilos.camera} aria-hidden>
              <Camera />
            </span>
          </button>
          <div className={estilos.quem}>
            <h1>
              {usuario.apelido || usuario.nome}
              <span className={estilos.grupo}>
                {usuario.administrador && <Lock aria-hidden />}
                {usuario.grupo}
              </span>
            </h1>
            {usuario.apelido && <p className={estilos.nomeCompleto}>{usuario.nome}</p>}
            <ul className={estilos.contatos}>
              <li>
                <Mail aria-hidden /> {usuario.email}
              </li>
              {usuario.telefone && (
                <li>
                  <Phone aria-hidden /> {formatarTelefone(usuario.telefone)}
                </li>
              )}
              {usuario.nascimento && (
                <li>
                  <CalendarHeart aria-hidden /> {aniversario(usuario.nascimento)}
                </li>
              )}
              {usuario.endereco?.cidade && (
                <li>
                  <MapPin aria-hidden /> {usuario.endereco.cidade}
                  {usuario.endereco.uf && ` · ${usuario.endereco.uf}`}
                </li>
              )}
              <li>
                <Sparkles aria-hidden /> No Prumo desde {membroDesde(usuario.membroDesde)}
              </li>
            </ul>
          </div>
          <Button
            className={estilos.sair}
            icon={<LogOut aria-hidden />}
            onClick={() => logout.mutate()}
            loading={logout.isPending}
          >
            Sair
          </Button>
        </div>

        <nav className={estilos.abas} aria-label="Seções do perfil">
          {SECOES.map((s) => (
            <button
              key={s.chave}
              type="button"
              aria-current={s.chave === secao ? "page" : undefined}
              className={s.chave === secao ? estilos.ativa : undefined}
              onClick={() => ir(s.chave)}
            >
              {s.icone}
              {s.rotulo}
              {s.chave === "seguranca" && sem2fa && <i className={estilos.ponto} aria-hidden />}
            </button>
          ))}
        </nav>
      </header>

      {trocando === "foto" && (
        <EscolherAvatar usuario={usuario} aoFechar={() => setTrocando(null)} />
      )}
      {trocando === "capa" && <EscolherCapa usuario={usuario} aoFechar={() => setTrocando(null)} />}

      <div className={secao === "dados" ? estilos.comLado : estilos.corpo}>
        <div className={estilos.conteudo}>
          {secao === "dados" && <DadosPessoais usuario={usuario} />}
          {secao === "seguranca" && (
            <Painel
              titulo="Senha e verificação em duas etapas"
              descricao="O que protege a sua conta."
            >
              <SegurancaAba />
            </Painel>
          )}
          {secao === "aparelhos" && (
            <Painel
              titulo="Aparelhos conectados"
              descricao="Onde a sua conta está aberta. Não reconhece algum? Tire ele e troque a senha."
            >
              <div className={estilos.caixa}>
                <Aparelhos />
              </div>
            </Painel>
          )}
          {secao === "conforto" && <ConfortoAba />}
          {secao === "acesso" && <Acesso usuario={usuario} />}
          {secao === "backup" && (
            <Painel
              titulo="Backup dos seus dados"
              descricao="Uma cópia de tudo o que é seu, para guardar ou levar para outro servidor."
            >
              <Backup />
            </Painel>
          )}
        </div>
        {secao === "dados" && (
          <aside className={estilos.lado}>
            <Completo
              usuario={usuario}
              sem2fa={sem2fa}
              aoIr={(s) => (s === "foto" || s === "capa" ? setTrocando(s) : ir(s))}
            />
          </aside>
        )}
      </div>
    </div>
  );
}

function Painel(props: { titulo: string; descricao: string; children: ReactNode }) {
  return (
    <section className={estilos.painel}>
      <header>
        <h2>{props.titulo}</h2>
        <p>{props.descricao}</p>
      </header>
      {props.children}
    </section>
  );
}

function DadosPessoais({ usuario }: { usuario: UsuarioSessao }) {
  const [form] = Form.useForm<PerfilInput>();
  const queryClient = useQueryClient();
  const { message } = App.useApp();
  const email = Form.useWatch("email", form);
  const trocandoEmail = !!email && email.trim().toLowerCase() !== usuario.email;

  const salvar = useMutation({
    mutationFn: (dados: PerfilInput) =>
      api<{ usuario: UsuarioSessao }>("/auth/perfil", { method: "PUT", corpo: dados }),
    onSuccess: ({ usuario: novo }) => {
      queryClient.setQueryData(CHAVE_SESSAO, novo);
      form.setFieldValue("senha", "");
      message.success("Seus dados foram salvos.");
    },
    onError: (erro) => message.error(erro.message),
  });

  const endereco = usuario.endereco;
  return (
    <Painel
      titulo="Dados pessoais"
      descricao="Como você aparece no Prumo. Só o nome e o e-mail são obrigatórios."
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        className={estilos.blocos}
        initialValues={{
          nome: usuario.nome,
          apelido: usuario.apelido ?? "",
          email: usuario.email,
          telefone: formatarTelefone(usuario.telefone),
          nascimento: usuario.nascimento ?? "",
          senha: "",
          endereco: enderecoInicial(endereco),
        }}
        onFinish={(valores) => {
          const dados = validarFormulario(form, perfilSchema, {
            ...valores,
            apelido: valores.apelido || null,
            telefone: valores.telefone || null,
            nascimento: valores.nascimento || null,
            senha: trocandoEmail ? valores.senha : null,
          });
          if (dados) salvar.mutate(dados);
        }}
      >
        <Bloco icone={<UserRound aria-hidden />} titulo="Sobre você">
          <div className={estilos.grade}>
            <Form.Item label="Nome completo" name="nome">
              <Input maxLength={100} />
            </Form.Item>
            <Form.Item label="Apelido" name="apelido" extra="Como você quer ser chamada.">
              <Input maxLength={40} placeholder="Ex.: Duda" />
            </Form.Item>
            <Form.Item label="Data de nascimento" name="nascimento">
              <Input type="date" />
            </Form.Item>
          </div>
        </Bloco>

        <Bloco icone={<Mail aria-hidden />} titulo="Contato">
          <div className={estilos.grade}>
            <Form.Item label="E-mail" name="email" extra="É o que você usa para entrar.">
              <Input type="email" autoComplete="email" />
            </Form.Item>
            <Form.Item
              label="Telefone"
              name="telefone"
              normalize={(valor: string) => formatarTelefone(valor)}
            >
              <Input inputMode="tel" placeholder="(00) 00000-0000" />
            </Form.Item>
            {trocandoEmail && (
              <Form.Item
                label="Sua senha atual"
                name="senha"
                extra="Para trocar o e-mail de acesso, confirme que é você."
              >
                <Input.Password autoComplete="current-password" />
              </Form.Item>
            )}
          </div>
        </Bloco>

        <Bloco icone={<MapPin aria-hidden />} titulo="Endereço" descricao="Opcional.">
          <CamposEndereco />
        </Bloco>

        <footer className={estilos.salvarFixo}>
          <Button type="primary" size="large" htmlType="submit" loading={salvar.isPending}>
            Salvar alterações
          </Button>
        </footer>
      </Form>
    </Painel>
  );
}

function Bloco(props: {
  icone: ReactNode;
  titulo: string;
  descricao?: string;
  children: ReactNode;
}) {
  return (
    <section className={estilos.bloco}>
      <h3>
        {props.icone}
        {props.titulo}
        {props.descricao && <small>{props.descricao}</small>}
      </h3>
      {props.children}
    </section>
  );
}

/** O que o grupo libera, em lista de "pode" e "não pode", com as palavras de cada permissão. */
function Acesso({ usuario }: { usuario: UsuarioSessao }) {
  return (
    <Painel
      titulo="O que eu acesso"
      descricao={
        usuario.administrador
          ? "Você é administradora: acesso total, inclusive usuários e permissões."
          : `Definido pelo grupo ${usuario.grupo}. Para mudar, fale com quem administra o Prumo.`
      }
    >
      <div className={estilos.acessos}>
        {AREAS.map((area) => {
          const liberada = pode(usuario.permissoes, area);
          return (
            <section key={area} className={liberada ? estilos.liberada : undefined}>
              <h3>{NOMES_AREA[area].nome}</h3>
              <ul>
                {ACOES_DA_AREA[area].map(({ acao, nome }) => {
                  const liberado = pode(usuario.permissoes, area, acao);
                  return (
                    <li key={acao} className={liberado ? undefined : estilos.negada}>
                      {liberado ? <Check aria-label="Pode" /> : <X aria-label="Não pode" />}
                      {nome}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </Painel>
  );
}

/** O jeito de ver o Prumo neste aparelho: tema, tamanho do texto e movimento. */
function ConfortoAba() {
  const conforto = useTema();
  const temas: { valor: EscolhaTema; rotulo: string; icone: ReactNode }[] = [
    { valor: "claro", rotulo: "Claro", icone: <Sun aria-hidden /> },
    { valor: "escuro", rotulo: "Escuro", icone: <Moon aria-hidden /> },
    { valor: "sistema", rotulo: "Igual ao aparelho", icone: <MonitorSmartphone aria-hidden /> },
  ];
  return (
    <Painel
      titulo="Conforto"
      descricao="Deixe o Prumo do jeito que é bom para os seus olhos. Vale para este aparelho."
    >
      <div className={estilos.blocos}>
        <Bloco icone={<Palette aria-hidden />} titulo="Tema">
          <div className={estilos.temas} role="radiogroup" aria-label="Tema">
            {temas.map((t) => (
              <button
                key={t.valor}
                type="button"
                role="radio"
                aria-checked={conforto.tema === t.valor}
                className={conforto.tema === t.valor ? estilos.escolhido : undefined}
                onClick={() => conforto.definirTema(t.valor)}
              >
                <span className={`${estilos.miniatura} ${estilos[t.valor]}`} aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
                <span className={estilos.rotuloTema}>
                  {t.icone}
                  {t.rotulo}
                </span>
              </button>
            ))}
          </div>
        </Bloco>

        <Bloco icone={<Type aria-hidden />} titulo="Tamanho do texto">
          <Segmented<TamanhoTexto>
            value={conforto.texto}
            onChange={conforto.definirTexto}
            options={[
              { value: "normal", label: "Normal" },
              { value: "grande", label: "Grande" },
              { value: "maior", label: "Maior" },
            ]}
          />
          <p className={estilos.exemploTexto} style={{ zoom: ZOOM_TEXTO[conforto.texto] }}>
            Aluguel vence amanhã · <strong>R$ 1.800,00</strong>
          </p>
        </Bloco>

        <Bloco icone={<Wind aria-hidden />} titulo="Movimento">
          <label className={estilos.opcao}>
            <span>
              <strong>Menos animações</strong>
              <small>Janelas e menus aparecem na hora, sem deslizar.</small>
            </span>
            <Switch checked={conforto.menosMovimento} onChange={conforto.definirMenosMovimento} />
          </label>
        </Bloco>
      </div>
    </Painel>
  );
}
