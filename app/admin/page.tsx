"use client";
import { AFINIDADES, nomeAfinidade } from "@/lib/afinidades";
import { REDES, nomeConta } from "@/lib/contas";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Pin, Download, Users } from "lucide-react";
import { sb, msgErro } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import type { Celula, Config, Papel, Pedido, Perfil } from "@/lib/types";
import { dataCurta, dataHora, relativo } from "@/lib/format";
import { gerarPix } from "@/lib/pix";
import { baixarCSV } from "@/lib/planilha";
import Crud from "@/components/admin/Crud";
import DizimoAdmin from "@/components/admin/Dizimo";
import EscalasAdmin from "@/components/admin/Escalas";
import EvangelismoAdmin from "@/components/admin/Evangelismo";
import { ITENS_MENU, type ChaveMenu } from "@/components/MenuCards";
import { apagarArquivos, enviarImagemOriginal, enviarMidia } from "@/lib/midia";
import { clarear, tintaSobre } from "@/lib/igreja";
import { Carregando, Campo, Folha, Topo, Vazio, toast } from "@/components/ui";
import InicioAdmin from "@/components/admin/Inicio";
import ParticipeAdmin from "@/components/admin/Participe";
import TelaDoar from "@/components/admin/TelaDoar";
import EvangelismoConfig from "@/components/admin/EvangelismoConfig";
import TextosAdmin from "@/components/admin/Textos";
import CaminhadaAdmin from "@/components/admin/Caminhada";

const ABAS = ["Resumo", "Doações", "Escalas", "Avisos", "Agenda", "Devocionais", "PGs", "Membros", "Oração", "Evangelismo", "Caminhada", "Início", "Participe", "Textos", "Igreja"] as const;
type Aba = (typeof ABAS)[number];

export default function Admin() {
  const { isAdmin, veFinanceiro, carregando } = useAuth();
  const [aba, setAba] = useState<Aba>("Resumo");
  // ?aba=Escalas (link das notificações)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("aba");
    if (q && (ABAS as readonly string[]).includes(q)) setAba(q as Aba);
  }, []);

  if (carregando) return <Carregando />;
  // Tesoureiro: só a parte financeira, sem as demais abas do painel.
  if (veFinanceiro && !isAdmin) {
    return (
      <main className="pagina">
        <Topo titulo="Tesouraria" sub="Doações: dízimos, ofertas, missões e primícias" voltar />
        <DizimoAdmin gerenciarQr={false} />
      </main>
    );
  }
  if (!isAdmin) {
    return (
      <main className="pagina">
        <Topo titulo="Painel" voltar />
        <Vazio>Esta área é só para administradores. <Link href="/inicio" style={{ color: "var(--primaria)" }}>Voltar ao início</Link></Vazio>
      </main>
    );
  }

  return (
    <main className="pagina">
      <Topo titulo="Painel" sub="Administração da igreja" voltar />
      <div className="abas">
        {ABAS.map((a) => <button key={a} className={`aba ${aba === a ? "ativa" : ""}`} onClick={() => setAba(a)}>{a}</button>)}
      </div>
      {aba === "Resumo" && <Resumo ir={setAba} />}
      {aba === "Doações" && <><TelaDoar /><DizimoAdmin gerenciarQr /></>}
      {aba === "Escalas" && <EscalasAdmin />}
      {aba === "Avisos" && <Avisos />}
      {aba === "Agenda" && <Agenda />}
      {aba === "Devocionais" && <Devocionais />}
      {aba === "PGs" && <CelulasAdmin />}
      {aba === "Membros" && <Membros />}
      {aba === "Oração" && <PedidosAdmin />}
      {aba === "Evangelismo" && <><EvangelismoConfig /><EvangelismoAdmin /></>}
      {aba === "Caminhada" && <CaminhadaAdmin />}
      {aba === "Início" && <InicioAdmin />}
      {aba === "Participe" && <ParticipeAdmin />}
      {aba === "Textos" && <TextosAdmin />}
      {aba === "Igreja" && <Igreja />}
    </main>
  );
}

/* ───────── Resumo */
function Resumo({ ir }: { ir: (a: Aba) => void }) {
  const [n, setN] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    const conta = (t: string, f?: (q: any) => any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      let q = sb().from(t).select("*", { count: "exact", head: true });
      if (f) q = f(q);
      return q.then((r: { count: number | null }) => r.count || 0);
    };
    const agora = new Date().toISOString();
    const mes = new Date(Date.now() - 30 * 86400e3).toISOString();
    Promise.all([
      conta("profiles"),
      conta("profiles", (q) => q.gte("criado_em", mes)),
      conta("profiles", (q) => q.is("celula_id", null)),
      conta("celulas", (q) => q.eq("ativa", true)),
      conta("eventos", (q) => q.gte("inicio", agora)),
      conta("pedidos_oracao", (q) => q.eq("respondido", false)),
    ]).then(([m, novos, sem, c, e, p]) => setN({ m, novos, sem, c, e, p }));
  }, []);
  if (!n) return <Carregando />;
  const Tile = ({ v, r, a }: { v: number; r: string; a: Aba }) => (
    <button className="card" style={{ textAlign: "left" }} onClick={() => ir(a)}>
      <b style={{ fontFamily: "var(--serif)", fontSize: 30, color: "var(--primaria)" }}>{v}</b>
      <p className="muted peq">{r}</p>
    </button>
  );
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10 }}>
      <Tile v={n.m} r="membros cadastrados" a="Membros" />
      <Tile v={n.novos} r="novos nos últimos 30 dias" a="Membros" />
      <Tile v={n.sem} r="ainda sem PG" a="Membros" />
      <Tile v={n.c} r="PGs ativos" a="PGs" />
      <Tile v={n.e} r="eventos futuros" a="Agenda" />
      <Tile v={n.p} r="pedidos de oração em aberto" a="Oração" />
    </div>
  );
}

/* ───────── Avisos */
function Avisos() {
  return (
    <Crud tabela="avisos" nome="aviso"
      ordem={[{ col: "fixado", asc: false }, { col: "publicado_em", asc: false }]}
      campos={[
        { k: "titulo", rotulo: "Título", obrigatorio: true },
        { k: "corpo", rotulo: "Texto", tipo: "textarea" },
        { k: "link", rotulo: "Link (opcional)", tipo: "url", dica: "Inscrição externa, transmissão, etc." },
        { k: "fixado", rotulo: "Fixar no topo", tipo: "bool" },
        { k: "expira_em", rotulo: "Sai do ar em (opcional)", tipo: "datetime" },
      ]}
      resumo={(l) => (
        <>
          <div className="linha" style={{ gap: 6 }}>{l.fixado ? <Pin size={14} color="var(--ouro)" /> : null}<b>{l.titulo as string}</b></div>
          <p className="muted peq">{relativo(l.publicado_em as string)}{l.expira_em ? ` · expira ${dataCurta(l.expira_em as string)}` : ""}</p>
        </>
      )}
    />
  );
}

/* ───────── Agenda */
function Agenda() {
  const [ver, setVer] = useState<{ id: string; titulo: string } | null>(null);
  return (
    <>
      <Crud tabela="eventos" nome="evento"
        ordem={[{ col: "inicio", asc: false }]}
        campos={[
          { k: "titulo", rotulo: "Título", obrigatorio: true },
          { k: "banner_url", rotulo: "Banner", tipo: "imagem", pasta: "posts/eventos", dica: "Formato recomendado: 1080 × 1350 px (vertical 4:5). Deixe os textos da arte no centro e no alto." },
          { k: "inicio", rotulo: "Início", tipo: "datetime", obrigatorio: true },
          { k: "fim", rotulo: "Término", tipo: "datetime" },
          { k: "local", rotulo: "Local" },
          { k: "descricao", rotulo: "Descrição", tipo: "textarea" },
          { k: "inscricao_aberta", rotulo: "Aceitar inscrições pelo app", tipo: "bool" },
          { k: "vagas", rotulo: "Vagas", tipo: "number", dica: "Deixe vazio para ilimitado" },
          { k: "valor_centavos", rotulo: "Valor da inscrição (R$)", tipo: "dinheiro", dica: "Deixe vazio para inscrição gratuita. Mínimo R$ 5,00." },
          { k: "rede", rotulo: "Rede responsável", tipo: "select", opcoes: REDES.map((r) => ({ v: r, r: nomeConta(r) })), dica: "As inscrições pagas vão para a subconta desta rede. Sem rede, vão para a conta da igreja." },
        ]}
        resumo={(l) => (
          <>
            <b>{l.titulo as string}</b>
            <p className="muted peq">{dataHora(l.inicio as string)}{l.local ? ` · ${l.local}` : ""}
              {l.valor_centavos ? ` · R$ ${(Number(l.valor_centavos) / 100).toFixed(2).replace(".", ",")}` : ""}{l.rede ? ` · ${nomeConta(l.rede as string)}` : ""}</p>
          </>
        )}
        extra={(l) => l.inscricao_aberta ? (
          <button className="btn sec peq" style={{ marginTop: 10 }} onClick={() => setVer({ id: l.id, titulo: l.titulo as string })}>
            <Users size={16} />Ver inscritos
          </button>
        ) : null}
      />
      <Inscritos evento={ver} fechar={() => setVer(null)} />
    </>
  );
}

const SIT_INSC: Record<string, string> = { confirmada: "Confirmada", aguardando_pagamento: "Aguardando pagamento", cancelada: "Cancelada" };
function Inscritos({ evento, fechar }: { evento: { id: string; titulo: string } | null; fechar: () => void }) {
  type L = { nome: string; telefone: string | null; email: string | null; status: string; valor: number; pago_em: string | null };
  const [lista, setLista] = useState<L[] | null>(null);
  useEffect(() => {
    if (!evento) return;
    setLista(null);
    sb().from("inscricoes").select("criado_em, status, valor_centavos, pago_em, profiles(nome, telefone, email)").eq("evento_id", evento.id).order("criado_em")
      .then(({ data }) => setLista(((data || []) as unknown as { status: string; valor_centavos: number; pago_em: string | null; profiles: { nome: string; telefone: string | null; email: string | null } }[])
        .map((r) => ({ ...r.profiles, status: r.status, valor: r.valor_centavos, pago_em: r.pago_em }))));
  }, [evento]);
  const confirmados = lista?.filter((p) => p.status === "confirmada") || [];
  const arrecadado = confirmados.reduce((t, p) => t + (p.valor || 0), 0);
  return (
    <Folha aberta={!!evento} fechar={fechar} titulo={`Inscritos · ${evento?.titulo || ""}`}>
      {lista === null ? <Carregando /> : lista.length === 0 ? <Vazio>Ninguém inscrito ainda.</Vazio> : (
        <>
          <p className="peq" style={{ marginBottom: 8 }}>{confirmados.length} confirmados{arrecadado ? ` · R$ ${(arrecadado / 100).toFixed(2).replace(".", ",")} pagos` : ""}</p>
          <button className="btn sec peq" style={{ marginBottom: 12 }}
            onClick={() => baixarCSV(`inscritos-${evento!.titulo}.csv`, [["Nome", "Telefone", "E-mail", "Situação", "Valor", "Pago em"],
              ...lista.map((p) => [p.nome, p.telefone || "", p.email || "", SIT_INSC[p.status] || p.status, p.valor ? (p.valor / 100).toFixed(2).replace(".", ",") : "", p.pago_em ? dataHora(p.pago_em) : ""])])}>
            <Download size={16} />Baixar planilha ({lista.length})
          </button>
          <table className="tabela"><tbody>
            {lista.map((p, i) => (
              <tr key={i}>
                <td>{i + 1}. {p.nome}</td>
                <td><span className={`selo ${p.status === "confirmada" ? "verde" : p.status === "cancelada" ? "vermelho" : "amarelo"}`}>{SIT_INSC[p.status] || p.status}</span></td>
              </tr>
            ))}
          </tbody></table>
        </>
      )}
    </Folha>
  );
}

/* ───────── Devocionais */
function Devocionais() {
  return (
    <Crud tabela="devocionais" nome="devocional"
      ordem={[{ col: "data", asc: false }]}
      campos={[
        { k: "data", rotulo: "Data", tipo: "date", obrigatorio: true, dica: "Um devocional por dia" },
        { k: "titulo", rotulo: "Título", obrigatorio: true },
        { k: "referencia", rotulo: "Referência bíblica", obrigatorio: true, dica: "Ex.: Salmos 23:1-3" },
        { k: "texto_biblico", rotulo: "Texto bíblico", tipo: "textarea", obrigatorio: true },
        { k: "reflexao", rotulo: "Reflexão", tipo: "textarea", obrigatorio: true },
        { k: "oracao", rotulo: "Oração (opcional)", tipo: "textarea" },
      ]}
      resumo={(l) => (
        <>
          <b>{l.titulo as string}</b>
          <p className="muted peq">{dataCurta((l.data as string) + "T12:00:00-03:00")} · {l.referencia as string}</p>
        </>
      )}
    />
  );
}

/* ───────── Células */
function CelulasAdmin() {
  const [lideres, setLideres] = useState<{ v: string; r: string }[] | null>(null);
  useEffect(() => {
    sb().from("profiles").select("id,nome").in("papel", ["lider", "admin"]).order("nome")
      .then(({ data }) => setLideres(((data as { id: string; nome: string }[]) || []).map((p) => ({ v: p.id, r: p.nome }))));
  }, []);
  if (!lideres) return <Carregando />;
  return (
    <>
      {lideres.length === 0 && <p className="muted peq">Dica: na aba Membros, mude o papel de alguém para “Líder” para poder escolher como líder de PG.</p>}
      <Crud tabela="celulas" nome="PG"
        ordem={[{ col: "ativa", asc: false }, { col: "nome", asc: true }]}
        campos={[
          { k: "nome", rotulo: "Nome", obrigatorio: true },
          { k: "afinidade", rotulo: "Para quem é", tipo: "select", padrao: "todos", opcoes: AFINIDADES.map((a) => ({ v: a.id, r: a.nome })) },
          { k: "lider_id", rotulo: "Líder", tipo: "select", opcoes: lideres },
          { k: "dia_semana", rotulo: "Dia da semana", tipo: "select", opcoes: ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"].map((d) => ({ v: d, r: d })) },
          { k: "horario", rotulo: "Horário", dica: "Ex.: 19h30" },
          { k: "bairro", rotulo: "Bairro" },
          { k: "endereco", rotulo: "Endereço" },
          { k: "descricao", rotulo: "Descrição", tipo: "textarea" },
          { k: "ativa", rotulo: "Ativa (aparece para os membros)", tipo: "bool", padrao: true },
        ]}
        resumo={(l) => (
          <>
            <b>{l.nome as string}</b>{!l.ativa && <span className="selo" style={{ marginLeft: 6 }}>Inativa</span>}
            <p className="muted peq">{[nomeAfinidade(l.afinidade as string), l.dia_semana, l.horario, l.bairro].filter(Boolean).join(" · ")}
              {l.lider_id ? ` · Líder: ${lideres.find((x) => x.v === l.lider_id)?.r || "—"}` : ""}</p>
          </>
        )}
      />
    </>
  );
}

/* ───────── Membros */
function Membros() {
  const { perfil: eu } = useAuth();
  const [membros, setMembros] = useState<Perfil[] | null>(null);
  const [celulas, setCelulas] = useState<Celula[]>([]);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<"todos" | "sem" | "lider" | "nao">("todos");
  // Pessoas do evangelismo que se tornaram membros e ainda não têm conta no app.
  const [semConta, setSemConta] = useState<{ id: string; quem: string | null; whatsapp: string | null; rua: string; data_decisao: string | null; email: string | null }[]>([]);

  const carregar = useCallback(async () => {
    const [m, c] = await Promise.all([
      sb().from("profiles").select("*").order("nome"),
      sb().from("celulas").select("*").order("nome"),
    ]);
    setMembros((m.data as Perfil[]) || []);
    setCelulas((c.data as Celula[]) || []);
    const { data: fs } = await sb().from("evangelismo_fichas").select("id, quem, whatsapp, rua, data_decisao, email").eq("membro", true).is("membro_user_id", null).order("data_decisao", { ascending: false });
    setSemConta((fs as typeof semConta) || []);
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  async function mudar(p: Perfil, dados: Partial<Perfil>) {
    if (p.id === eu?.id && dados.papel && dados.papel !== "admin" && !confirm("Você vai perder o acesso ao painel. Continuar?")) return;
    const { error } = await sb().from("profiles").update(dados).eq("id", p.id);
    if (error) return toast(msgErro(error));
    toast("Atualizado");
    carregar();
  }

  if (!membros) return <Carregando />;
  const nomeCel = (id: string | null) => celulas.find((c) => c.id === id)?.nome || "";
  const lista = membros.filter((m) =>
    (filtro === "todos" || (filtro === "sem" && !m.celula_id) || (filtro === "lider" && m.papel !== "membro") || (filtro === "nao" && m.vinculo === "nao_membro")) &&
    (!busca || `${m.nome} ${m.email} ${m.telefone} ${m.bairro}`.toLowerCase().includes(busca.toLowerCase())));

  return (
    <div className="secao">
      <label className="campo"><span className="sr">Buscar</span>
        <input placeholder="Buscar por nome, e-mail, telefone ou bairro" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </label>
      <div className="linha" style={{ flexWrap: "wrap" }}>
        {([["todos", "Todos"], ["nao", "Não membros"], ["sem", "Sem PG"], ["lider", "Liderança e tesouraria"]] as const).map(([v, r]) => (
          <button key={v} className={`aba ${filtro === v ? "ativa" : ""}`} onClick={() => setFiltro(v)}>{r}</button>
        ))}
        <button className="btn sec peq" style={{ marginLeft: "auto" }} onClick={() => baixarCSV("membros-eklesia.csv", [
          ["Nome", "E-mail", "Telefone", "Nascimento", "Bairro", "Vínculo", "Data de decisão", "Papel", "PG", "Membro desde", "Cadastro"],
          ...lista.map((m) => [m.nome, m.email || "", m.telefone || "", m.nascimento || "", m.bairro || "", m.vinculo === "nao_membro" ? "Não membro" : "Membro", m.data_decisao || "", m.papel, nomeCel(m.celula_id), m.membro_desde || "", m.criado_em.slice(0, 10)]),
        ])}><Download size={16} />Planilha</button>
      </div>
      <p className="muted peq">{lista.length} de {membros.length} pessoas com conta no app</p>
      {semConta.length > 0 && (
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <b>Novos membros do evangelismo, ainda sem conta no app ({semConta.length})</b>
          <p className="muted peq">Para dar acesso, abra a pessoa em Visitas → Cadastro, informe o e-mail e marque “Criar usuário”.</p>
          {semConta.map((f) => (
            <p key={f.id} className="peq" style={{ borderTop: "1px solid var(--linha)", paddingTop: 6 }}>
              <b>{f.quem || "(sem nome)"}</b> · {f.rua}{f.whatsapp ? ` · (${f.whatsapp.slice(0, 2)}) ${f.whatsapp.slice(2)}` : ""}
              {f.data_decisao ? ` · decisão em ${new Date(`${f.data_decisao}T12:00:00`).toLocaleDateString("pt-BR")}` : ""}
            </p>
          ))}
          <Link className="btn sec peq" href="/visitas?aba=membros" style={{ alignSelf: "flex-start" }}>Abrir em Visitas</Link>
        </div>
      )}
      <div className="lista">
        {lista.map((m) => (
          <div key={m.id} className="card">
            <div className="linha" style={{ justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <b>{m.nome || "(sem nome)"}</b>
              <span className={`selo ${m.vinculo === "nao_membro" ? "amarelo" : "verde"}`}>{m.vinculo === "nao_membro" ? "Não membro" : "Membro"}</span>
            </div>
            <p className="muted peq">{[m.email, m.telefone, m.bairro, m.data_decisao ? `decisão em ${new Date(`${m.data_decisao}T12:00:00`).toLocaleDateString("pt-BR")}` : ""].filter(Boolean).join(" · ")}</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 10 }}>
              <select className="btn sec peq" value={m.vinculo || "membro"} onChange={(e) => mudar(m, { vinculo: e.target.value as "membro" | "nao_membro" })} aria-label="Vínculo">
                <option value="membro">Membro</option><option value="nao_membro">Não membro</option>
              </select>
              <label className="btn sec peq" style={{ gap: 6 }}><span className="muted">Decisão</span>
                <input type="date" value={m.data_decisao || ""} onChange={(e) => mudar(m, { data_decisao: e.target.value || null })}
                  style={{ background: "none", border: 0, color: "inherit", minHeight: 0, padding: 0, width: "100%", fontSize: 14 }} aria-label="Data de decisão" />
              </label>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 8, marginTop: 8 }}>
              <select className="btn sec peq" value={m.papel} onChange={(e) => mudar(m, { papel: e.target.value as Papel })} aria-label="Papel">
                <option value="membro">Membro</option><option value="lider">Líder</option><option value="tesoureiro">Tesoureiro</option><option value="admin">Admin</option>
              </select>
              <select className="btn sec peq" value={m.celula_id || ""} onChange={(e) => mudar(m, { celula_id: e.target.value || null })} aria-label="PG">
                <option value="">Sem PG</option>
                {celulas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ───────── Pedidos de oração */
function PedidosAdmin() {
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [soAbertos, setSoAbertos] = useState(true);
  const carregar = useCallback(async () => {
    let q = sb().from("pedidos_oracao").select("*").order("criado_em", { ascending: false }).limit(200);
    if (soAbertos) q = q.eq("respondido", false);
    const { data } = await q;
    setPedidos((data as Pedido[]) || []);
  }, [soAbertos]);
  useEffect(() => { carregar(); }, [carregar]);

  async function acao(p: Pedido, tipo: "respondido" | "ocultar" | "apagar") {
    const r = tipo === "apagar"
      ? (confirm("Apagar este pedido?") ? await sb().from("pedidos_oracao").delete().eq("id", p.id) : null)
      : await sb().from("pedidos_oracao").update(tipo === "respondido" ? { respondido: true } : { publico: false }).eq("id", p.id);
    if (!r) return;
    if (r.error) return toast(msgErro(r.error));
    carregar();
  }

  return (
    <div className="secao">
      <label className="check"><input type="checkbox" checked={soAbertos} onChange={(e) => setSoAbertos(e.target.checked)} />Só pedidos em aberto</label>
      {pedidos === null ? <Carregando /> : pedidos.length === 0 ? <Vazio>Nenhum pedido.</Vazio> : (
        <div className="lista">
          {pedidos.map((p) => (
            <div key={p.id} className="card">
              <div className="linha entre peq">
                <b>{p.autor_nome || "Anônimo"}</b>
                <span className="linha" style={{ gap: 6 }}>
                  <span className={`selo ${p.publico ? "azul" : ""}`}>{p.publico ? "Mural" : "Só liderança"}</span>
                  <span className="muted">{relativo(p.criado_em)}</span>
                </span>
              </div>
              <p className="quebra" style={{ marginTop: 6 }}>{p.pedido}</p>
              {p.testemunho && <p className="ok quebra" style={{ marginTop: 6 }}>Testemunho: {p.testemunho}</p>}
              <div className="linha" style={{ marginTop: 10, flexWrap: "wrap" }}>
                {!p.respondido && <button className="btn sec peq" onClick={() => acao(p, "respondido")}>Marcar respondido</button>}
                {p.publico && <button className="btn sec peq" onClick={() => acao(p, "ocultar")}>Tirar do mural</button>}
                <button className="btn perigo peq" onClick={() => acao(p, "apagar")}>Apagar</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ───────── Dados da igreja + Pix */
function Igreja() {
  const { config, recarregar } = useAuth();
  const [f, setF] = useState<Partial<Config>>({});
  const [salvando, setSalvando] = useState(false);
  useEffect(() => { if (config) setF(config); }, [config]);

  const set = (k: keyof Config) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const v = (k: keyof Config) => (f[k] as string) ?? "";

  let pixTeste = "";
  try { if (f.pix_chave) pixTeste = gerarPix({ chave: f.pix_chave, recebedor: f.pix_recebedor || f.nome_igreja || "", cidade: f.pix_cidade || "" }); } catch {}

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    const { id: _id, capas: _capas, video_tipos: _vt, inicio: _ini, participe: _par, doacoes: _doa, evangelismo: _ev, textos: _tx, trilha: _tr, ...resto } = f as Config; // eslint-disable-line @typescript-eslint/no-unused-vars
    const dados = Object.fromEntries(Object.entries(resto).map(([k, val]) => [k, typeof val === "string" ? val.trim() || null : val]));
    const { error } = await sb().from("config").update({
      ...dados, nome_igreja: f.nome_igreja?.trim() || "Igreja",
      cor_primaria: f.cor_primaria || "#c94a14", icone_fundo: f.icone_fundo || "#faf6ec",
      atualizado_em: new Date().toISOString(),
    }).eq("id", 1);
    setSalvando(false);
    if (error) return toast(msgErro(error));
    await recarregar();
    // Nome, ícones e manifest do app instalado se atualizam no servidor.
    const { data: ses } = await sb().auth.getSession();
    fetch("/api/admin/revalidar", { method: "POST", headers: { Authorization: `Bearer ${ses.session?.access_token || ""}` } }).catch(() => {});
    toast("Dados da igreja salvos");
  }

  return (
    <form className="form" onSubmit={salvar}>
      <div className="card form">
        <h3>Igreja</h3>
        <Campo rotulo="Nome completo"><input value={v("nome_igreja")} onChange={set("nome_igreja")} required placeholder="Ex.: Igreja Batista Central" /></Campo>
        <Campo rotulo="Nome curto (usado nos textos e no ícone do app)"><input value={v("nome_curto")} onChange={set("nome_curto")} maxLength={30} placeholder="Ex.: Central" /></Campo>
        <Campo rotulo="Slogan"><input value={v("slogan")} onChange={set("slogan")} /></Campo>
        <Campo rotulo="Endereço"><input value={v("endereco")} onChange={set("endereco")} /></Campo>
        <Campo rotulo="Link do Google Maps"><input value={v("maps_url")} onChange={set("maps_url")} type="url" placeholder="https://maps.app.goo.gl/…" /></Campo>
        <Campo rotulo="Horários dos cultos"><textarea value={v("horarios_culto")} onChange={set("horarios_culto")} rows={3} /></Campo>
        <Campo rotulo="Quem somos (aparece no perfil da igreja)"><textarea value={v("bio")} onChange={set("bio")} rows={4} maxLength={1500} /></Campo>
      </div>
      <Aparencia f={f} setF={setF} />
      <CapasMenu />
      <div className="card form">
        <h3>Transmissão ao vivo</h3>
        <Campo rotulo="Link da transmissão (YouTube)"><input value={v("ao_vivo_url")} onChange={set("ao_vivo_url")} type="url" placeholder="https://youtube.com/live/…" /></Campo>
        <label className="check">
          <input type="checkbox" checked={!!f.ao_vivo} onChange={(e) => setF({ ...f, ao_vivo: e.target.checked })} />
          Estamos ao vivo agora (mostra a bolinha “Ao vivo” nos stories)
        </label>
        <p className="muted peq">Lembre de desmarcar quando o culto terminar.</p>
      </div>
      <div className="card form">
        <h3>Redes</h3>
        <Campo rotulo="Instagram"><input value={v("instagram")} onChange={set("instagram")} placeholder="@igrejaeklesia" /></Campo>
        <Campo rotulo="YouTube (link)"><input value={v("youtube")} onChange={set("youtube")} type="url" /></Campo>
        <Campo rotulo="WhatsApp da secretaria"><input value={v("whatsapp")} onChange={set("whatsapp")} inputMode="tel" placeholder="5585999999999" /></Campo>
        <Campo rotulo="Facebook (link)"><input value={v("facebook")} onChange={set("facebook")} type="url" placeholder="https://facebook.com/…" /></Campo>
        <Campo rotulo="Site"><input value={v("site")} onChange={set("site")} type="url" placeholder="https://…" /></Campo>
        <Campo rotulo="E-mail de contato"><input value={v("email_contato")} onChange={set("email_contato")} type="email" /></Campo>
      </div>
      <div className="card form">
        <h3>Dados da instituição</h3>
        <Campo rotulo="CNPJ"><input value={v("cnpj")} onChange={set("cnpj")} inputMode="numeric" placeholder="00.000.000/0000-00" /></Campo>
        <Campo rotulo="E-mail do PayPal (doações do exterior)"><input value={v("paypal_email")} onChange={set("paypal_email")} type="email" placeholder="Deixe vazio para não oferecer PayPal" /></Campo>
      </div>
      <div className="card form">
        <h3>Pix para dízimos e ofertas</h3>
        <Campo rotulo="Chave Pix"><input value={v("pix_chave")} onChange={set("pix_chave")} placeholder="CNPJ, e-mail, telefone (+55…) ou chave aleatória" /></Campo>
        <Campo rotulo="Nome do recebedor (até 25 letras)"><input value={v("pix_recebedor")} onChange={set("pix_recebedor")} maxLength={25} /></Campo>
        <Campo rotulo="Cidade (até 15 letras)"><input value={v("pix_cidade")} onChange={set("pix_cidade")} maxLength={15} /></Campo>
        {pixTeste && <p className="copia">{pixTeste}</p>}
        <p className="muted peq">Telefone como chave precisa do +55 (ex.: +5585999999999). CNPJ só com números. Teste pagando R$ 1 antes de divulgar.</p>
      </div>
      <button className="btn bloco" disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</button>
    </form>
  );
}

/* ───────── Aparência: logotipo, ícone do app e cores */
function Aparencia({ f, setF }: { f: Partial<Config>; setF: (c: Partial<Config>) => void }) {
  const [enviando, setEnviando] = useState<"logo_url" | "icone_url" | null>(null);
  async function enviar(k: "logo_url" | "icone_url", e: React.ChangeEvent<HTMLInputElement>) {
    const arq = e.target.files?.[0];
    e.target.value = "";
    if (!arq) return;
    setEnviando(k);
    try {
      const r = await enviarImagemOriginal(arq, "posts/marca");
      if (k === "icone_url" && r.w && (r.w < 512 || Math.abs(r.w - r.h) > 4)) toast("Dica: o ícone fica melhor quadrado e com pelo menos 512 × 512 px.");
      setF({ ...f, [k]: r.url });
      toast("Imagem enviada. Toque em Salvar para aplicar.");
    } catch (err) { toast(msgErro(err)); }
    finally { setEnviando(null); }
  }
  const cor = f.cor_primaria || "#c94a14";
  const corEsc = f.cor_primaria_escuro || clarear(cor);
  return (
    <div className="card form">
      <h3>Aparência</h3>
      <p className="muted peq">Logotipo, ícone do app instalado e a cor principal (botões, destaques e abas).</p>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {([["logo_url", "Logotipo", "PNG com fundo transparente"], ["icone_url", "Ícone do app", "Quadrado, 512 × 512 px ou maior"]] as const).map(([k, titulo, dica]) => (
          <div key={k} className="card" style={{ padding: 10, display: "flex", flexDirection: "column", gap: 8, alignItems: "center", textAlign: "center" }}>
            <b className="peq">{titulo}</b>
            <div style={{ width: 96, height: 96, borderRadius: k === "icone_url" ? 22 : 12, background: k === "icone_url" ? f.icone_fundo || "#faf6ec" : "var(--cinza)", display: "grid", placeItems: "center", overflow: "hidden" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={(f[k] as string) || (k === "logo_url" ? "/logo.svg" : "/icones/192.png")} alt="" style={{ maxWidth: k === "icone_url" ? "100%" : 80, maxHeight: k === "icone_url" ? "100%" : 80, objectFit: "contain" }} />
            </div>
            <label className="btn sec peq" style={{ cursor: "pointer" }}>
              {enviando === k ? "Enviando…" : "Trocar"}
              <input type="file" accept="image/png,image/webp,image/jpeg" hidden onChange={(e) => enviar(k, e)} />
            </label>
            {f[k] && <button type="button" className="muted peq" style={{ background: "none", border: 0, textDecoration: "underline", cursor: "pointer" }} onClick={() => setF({ ...f, [k]: null })}>usar o padrão</button>}
            <span className="muted peq">{dica}</span>
          </div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, alignItems: "end" }}>
        <Campo rotulo="Cor principal"><input type="color" value={cor} onChange={(e) => setF({ ...f, cor_primaria: e.target.value })} style={{ height: 44, padding: 4 }} /></Campo>
        <Campo rotulo="Modo escuro"><input type="color" value={corEsc} onChange={(e) => setF({ ...f, cor_primaria_escuro: e.target.value })} style={{ height: 44, padding: 4 }} /></Campo>
        <Campo rotulo="Fundo ícone"><input type="color" value={f.icone_fundo || "#faf6ec"} onChange={(e) => setF({ ...f, icone_fundo: e.target.value })} style={{ height: 44, padding: 4 }} /></Campo>
      </div>
      <div className="linha" style={{ gap: 8, flexWrap: "wrap" }}>
        <span className="btn peq" style={{ background: cor, color: tintaSobre(cor), pointerEvents: "none" }}>Botão (claro)</span>
        <span className="btn peq" style={{ background: corEsc, color: tintaSobre(corEsc), pointerEvents: "none" }}>Botão (escuro)</span>
        {f.cor_primaria_escuro && <button type="button" className="muted peq" style={{ background: "none", border: 0, textDecoration: "underline", cursor: "pointer" }} onClick={() => setF({ ...f, cor_primaria_escuro: null })}>escuro automático</button>}
      </div>
      <p className="muted peq">Depois de salvar, quem tem o app instalado vê o ícone e o nome novos na próxima vez que o celular atualizar o app (pode levar alguns dias no iPhone; reinstalar aplica na hora).</p>
    </div>
  );
}

/* ───────── Fotos dos cards do menu */
function CapasMenu() {
  const { config, recarregar } = useAuth();
  const [enviando, setEnviando] = useState<string | null>(null);
  const capas = config?.capas || {};

  async function salvar(k: ChaveMenu, url: string | null) {
    const novas = { ...capas, [k]: url || undefined };
    const { error } = await sb().from("config").update({ capas: JSON.parse(JSON.stringify(novas)) }).eq("id", 1);
    if (error) throw error;
    await recarregar();
  }

  async function trocar(k: ChaveMenu, e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) return toast("Escolha uma foto.");
    setEnviando(k);
    try {
      const antiga = capas[k];
      const m = await enviarMidia(f, "posts/capas");
      await salvar(k, m.url);
      await apagarArquivos([antiga]);
      toast("Foto do card atualizada");
    } catch (err) {
      toast(msgErro(err));
    } finally {
      setEnviando(null);
    }
  }

  async function remover(k: ChaveMenu) {
    try { const antiga = capas[k]; await salvar(k, null); await apagarArquivos([antiga]); toast("Foto removida"); }
    catch (err) { toast(msgErro(err)); }
  }

  return (
    <div className="card form">
      <h3>Fotos dos cards do menu</h3>
      <p className="muted peq">Aparecem no Início e no Explorar. Use fotos em pé (formato retrato). Sem foto, o card usa as cores da igreja.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 10 }}>
        {ITENS_MENU.map(({ k, titulo, Icone, fundo }) => (
          <div key={k} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label className="menu-card" style={{ background: fundo, flex: "none", width: "100%", cursor: "pointer" }}>
              {capas[k] ? <img src={capas[k]} alt="" /> : <Icone className="menu-card-icone" size={40} strokeWidth={1.2} />}
              <div className="menu-card-texto"><b style={{ fontSize: 13 }}>{titulo}</b></div>
              {enviando === k && <div style={{ position: "absolute", inset: 0, zIndex: 2, display: "grid", placeItems: "center", background: "rgba(0,0,0,.4)" }}><div className="girando" /></div>}
              <input type="file" accept="image/*" hidden onChange={(e) => trocar(k, e)} disabled={!!enviando} />
            </label>
            {capas[k] && <button type="button" className="btn perigo peq" onClick={() => remover(k)} disabled={!!enviando}>Remover</button>}
          </div>
        ))}
      </div>
    </div>
  );
}
