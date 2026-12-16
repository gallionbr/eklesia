"use client";
// Visitas do evangelismo — só líderes e administradores.
// Pessoas que, na ficha da casa, aceitaram uma nova visita: a liderança agenda (data, hora e
// responsável), vai, marca como feita e anota o que aconteceu. As fichas chegam pela página
// pública /evangelismo; o banco só deixa líderes e administradores lerem (RLS).
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, CalendarX, Check, ClipboardList, Copy, FileDown, FileText, MapPin, MessageCircle, NotebookPen, UserCog, UserX } from "lucide-react";
import { sb, msgErro } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { dataHora } from "@/lib/format";
import { setorDe, linkConvite, evCfg, type Ficha } from "@/lib/evangelismo";
import { paraISO, diaLocal, hora } from "@/lib/escala/texto";
import AdicionarAgenda from "@/components/AdicionarAgenda";
import { baixarPdfVisitas, baixarRelatorioCompleto, type Encontro } from "@/lib/visitas-pdf";
import { Campo, Carregando, Folha, Topo, Vazio, toast } from "@/components/ui";
import { logoDe, nomeCompleto, nomeCurto } from "@/lib/igreja";

type Aba = "aguardando" | "agendadas" | "feitas" | "membros";
const CAMPOS = "id, criado_em, setor, trio, rua, quem, whatsapp, pedido, aceita_voltar, consentiu, convite_enviado, status, obs_lideranca, visita_em, visita_resp, visita_resp_ids, visitado_em, email, membro, data_decisao, membro_user_id";
const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Fortaleza" }).replace(".", "");
const mapa = (rua: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${rua}, Vila Apaco, São Luís - MA`)}`;
const primeiro = (n?: string | null) => (n || "").trim().split(/\s+/)[0];

export default function Visitas() {
  const { carregando, isLider, perfil, config } = useAuth();
  const [fichas, setFichas] = useState<Ficha[] | null>(null);
  const [aba, setAba] = useState<Aba>("aguardando");
  useEffect(() => {   // ?aba=agendadas (link das notificações)
    const q = new URLSearchParams(window.location.search).get("aba");
    if (q === "agendadas" || q === "feitas" || q === "aguardando" || q === "membros") setAba(q);
  }, []);
  const [agendar, setAgendar] = useState<Ficha | null>(null);
  const [concluir, setConcluir] = useState<Ficha | null>(null);
  const [cadastro, setCadastro] = useState<Ficha | null>(null);
  const [registrar, setRegistrar] = useState<Ficha | null>(null);
  const [historico, setHistorico] = useState<Record<string, Encontro[]>>({});
  const [aberto, setAberto] = useState<Set<string>>(new Set());
  const [acesso, setAcesso] = useState<{ f: Ficha; link: string } | null>(null);

  const carregar = useCallback(async () => {
    const { data, error } = await sb().from("evangelismo_fichas").select(CAMPOS)
      .eq("aceita_voltar", true).order("criado_em", { ascending: false }).limit(1000);
    if (error) { toast(msgErro(error)); setFichas([]); return; }
    setFichas((data as Ficha[]) || []);
    const { data: enc } = await sb().from("evangelismo_visitas").select("id, ficha_id, visita_em, acompanhantes, relato").order("visita_em", { ascending: false }).limit(5000);
    const h: Record<string, Encontro[]> = {};
    for (const e of (enc as Encontro[]) || []) (h[e.ficha_id] ||= []).push(e);
    setHistorico(h);
  }, []);
  useEffect(() => { if (isLider) carregar(); }, [isLider, carregar]);

  const grupos = useMemo(() => {
    const l = fichas || [];
    return {
      aguardando: l.filter((f) => f.status === "novo"),
      agendadas: l.filter((f) => f.status === "agendado").sort((a, b) => (a.visita_em || "").localeCompare(b.visita_em || "")),
      feitas: l.filter((f) => f.status === "retorno_feito").sort((a, b) => (b.visitado_em || "").localeCompare(a.visitado_em || "")),
      membros: l.filter((f) => f.membro).sort((a, b) => (b.data_decisao || "").localeCompare(a.data_decisao || "")),
    };
  }, [fichas]);

  async function salvar(f: Ficha, mud: Partial<Ficha>, ok: string) {
    const { error } = await sb().from("evangelismo_fichas").update(mud).eq("id", f.id);
    if (error) { toast(msgErro(error)); return false; }
    setFichas((l) => (l || []).map((x) => (x.id === f.id ? { ...x, ...mud } : x)));
    toast(ok);
    return true;
  }
  async function token() { const { data } = await sb().auth.getSession(); return data.session?.access_token || ""; }
  async function cancelar(f: Ficha) {
    if (!window.confirm(`Cancelar a visita a ${f.quem || f.rua}${f.visita_em ? ` (${quando(f.visita_em)})` : ""}? Os líderes escolhidos serão avisados e a pessoa volta para "aguardam visita".`)) return;
    const r = await fetch(`/api/evangelismo/visita?id=${f.id}`, { method: "DELETE", headers: { Authorization: `Bearer ${await token()}` } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return toast(j.erro || "Não foi possível cancelar.");
    toast("Visita cancelada"); carregar();
  }
  async function naoQuer(f: Ficha) {
    if (!window.confirm(`Marcar que ${f.quem || "esta casa"} não quer mais visita?`)) return;
    await salvar(f, { status: "nao_voltar" }, "Anotado: não visitar");
  }

  if (carregando) return <Carregando />;
  if (!isLider) return (
    <main className="pagina"><Topo titulo="Visitas" voltar />
      <Vazio>Esta área é só para líderes e administradores.</Vazio>
    </main>
  );

  const lista = grupos[aba];
  return (
    <main className="pagina">
      <Topo titulo="Visitas do evangelismo" sub="Quem aceitou receber uma nova visita" voltar />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 6, marginBottom: 12 }}>
        {([["aguardando", "aguardam"], ["agendadas", "agendadas"], ["feitas", "visitadas"], ["membros", "membros"]] as [Aba, string][]).map(([k, r]) => (
          <button key={k} type="button" onClick={() => setAba(k)} className="card" aria-pressed={aba === k}
            style={{ textAlign: "left", cursor: "pointer", padding: 10, borderColor: aba === k ? "var(--primaria)" : undefined, boxShadow: aba === k ? "0 0 0 2px var(--primaria)" : undefined }}>
            <b style={{ fontFamily: "var(--serif)", fontSize: 28, color: "var(--primaria)" }}>{fichas ? grupos[k].length : "–"}</b>
            <p className="muted peq">{r}</p>
          </button>
        ))}
      </div>

      <div className="linha" style={{ justifyContent: "flex-end", marginBottom: 10 }}>
        <button className="btn sec peq" disabled={!fichas} onClick={() => baixarRelatorioCompleto(fichas || [], historico, perfil?.nome || "", nomeCurto(config), evCfg(config).setores).catch(() => toast("Não foi possível gerar o PDF."))}>
          <FileText size={16} />Relatório completo (PDF)
        </button>
      </div>
      {aba === "agendadas" && !!lista.length && (
        <div className="linha" style={{ justifyContent: "flex-end", marginBottom: 10 }}>
          <button className="btn sec peq" onClick={() => baixarPdfVisitas(lista, perfil?.nome || "", nomeCurto(config), evCfg(config).setores).catch(() => toast("Não foi possível gerar o PDF."))}>
            <FileDown size={16} />Relatório em PDF
          </button>
        </div>
      )}

      {!fichas ? <Carregando /> : !lista.length ? (
        <Vazio>{aba === "aguardando" ? "Ninguém aguardando visita agora. As fichas preenchidas em eklesia.international/evangelismo com “aceita nova visita” aparecem aqui."
          : aba === "agendadas" ? "Nenhuma visita agendada." : aba === "membros" ? "Ninguém marcado como membro ainda. Use “Cadastro” numa ficha para registrar a decisão."
          : "Nenhuma visita feita ainda."}</Vazio>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {lista.map((f) => {
            const x = setorDe(f.setor, evCfg(config).setores);
            const zap = f.whatsapp ? linkConvite(f.whatsapp, `Olá${f.quem ? `, ${primeiro(f.quem)}` : ""}! Aqui é ${primeiro(perfil?.nome) || "da liderança"}, da ${nomeCurto(config)}. Estivemos na sua casa e você aceitou receber uma nova visita. `) : "";
            return (
              <article key={f.id} className="card" style={{ borderLeft: `4px solid ${x?.cor || "var(--linha)"}`, display: "flex", flexDirection: "column", gap: 6 }}>
                <div className="linha" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
                  <b style={{ fontSize: 17 }}>{f.quem || "Morador(a)"}</b>
                  <span className="muted peq">{f.setor === 0 ? "Outro setor" : `Setor ${f.setor} ${x.nome}`}</span>
                </div>
                <p className="linha" style={{ gap: 6 }}><MapPin size={15} className="muted" />{f.rua}</p>
                {f.whatsapp && <p className="muted peq">WhatsApp ({f.whatsapp.slice(0, 2)}) {f.whatsapp.slice(2)}</p>}
                {f.pedido && <p style={{ whiteSpace: "pre-wrap" }}><span className="muted peq">Pedido de oração: </span>{f.pedido}</p>}
                <p className="muted peq">Ficha de {dataHora(f.criado_em)}{f.trio ? ` · Trio: ${f.trio}` : ""}{f.convite_enviado ? " · convite enviado" : ""}</p>

                {f.status === "agendado" && f.visita_em && (
                  <p className="selo amarelo" style={{ alignSelf: "flex-start" }}><CalendarClock size={13} /> {quando(f.visita_em)}{f.visita_resp ? ` · ${f.visita_resp}` : ""}</p>
                )}
                {f.status === "retorno_feito" && (
                  <p className="selo verde" style={{ alignSelf: "flex-start" }}>Visitado{f.visitado_em ? ` em ${new Date(f.visitado_em).toLocaleDateString("pt-BR", { timeZone: "America/Fortaleza" })}` : ""}{f.visita_resp ? ` · ${f.visita_resp}` : ""}</p>
                )}
                {f.obs_lideranca && <p style={{ whiteSpace: "pre-wrap" }}><span className="muted peq">Anotações: </span>{f.obs_lideranca}</p>}
                {!!historico[f.id]?.length && (
                  <div className="card" style={{ padding: 10, background: "var(--fundo-2, rgba(127,127,127,.08))" }}>
                    <button type="button" className="linha" onClick={() => setAberto((a) => { const n = new Set(a); n.has(f.id) ? n.delete(f.id) : n.add(f.id); return n; })}
                      style={{ background: "none", border: 0, color: "inherit", padding: 0, width: "100%", justifyContent: "space-between", cursor: "pointer" }} aria-expanded={aberto.has(f.id)}>
                      <b className="peq">{historico[f.id].length} visita{historico[f.id].length > 1 ? "s" : ""} registrada{historico[f.id].length > 1 ? "s" : ""} · última {quando(historico[f.id][0].visita_em)}</b>
                      <span className="muted peq">{aberto.has(f.id) ? "fechar" : "ver"}</span>
                    </button>
                    {aberto.has(f.id) && historico[f.id].map((e) => (
                      <div key={e.id} style={{ borderTop: "1px solid var(--linha)", marginTop: 8, paddingTop: 8 }}>
                        <p className="peq"><b>{quando(e.visita_em)}</b> · <span className="muted">{e.acompanhantes}</span></p>
                        <p className="peq" style={{ whiteSpace: "pre-wrap", marginTop: 4 }}>{e.relato}</p>
                      </div>
                    ))}
                  </div>
                )}
                {(f.membro || f.membro_user_id || f.email) && (
                  <p className="linha" style={{ gap: 6, flexWrap: "wrap" }}>
                    {f.membro && <span className="selo verde">Membro{f.data_decisao ? ` · decisão em ${new Date(`${f.data_decisao}T12:00:00`).toLocaleDateString("pt-BR")}` : ""}</span>}
                    {f.membro_user_id && <span className="selo azul">Tem acesso ao app</span>}
                    {f.email && <span className="muted peq">{f.email}</span>}
                  </p>
                )}

                <div className="linha" style={{ flexWrap: "wrap", gap: 6, marginTop: 2 }}>
                  <button className="btn peq" onClick={() => setRegistrar(f)}><NotebookPen size={16} />Registrar visita</button>
                  <button className="btn sec peq" onClick={() => setAgendar(f)}><CalendarClock size={16} />{f.status === "agendado" ? "Remarcar" : f.status === "retorno_feito" ? "Agendar nova" : "Agendar visita"}</button>
                  <button className="btn sec peq" onClick={() => setConcluir(f)}><Check size={16} />Anotações</button>
                  {zap && <a className="btn sec peq" href={zap} target="_blank" rel="noreferrer"><MessageCircle size={16} />WhatsApp</a>}
                  <a className="btn sec peq" href={mapa(f.rua)} target="_blank" rel="noreferrer"><MapPin size={16} />Mapa</a>
                  <button className="btn sec peq" onClick={() => setCadastro(f)}><UserCog size={16} />Cadastro</button>
                  {f.status === "agendado" && <button className="btn sec peq" onClick={() => cancelar(f)}><CalendarX size={16} />Cancelar visita</button>}
                  {f.status === "novo" && <button className="btn sec peq" onClick={() => naoQuer(f)} aria-label="Não quer mais visita"><UserX size={16} /></button>}
                </div>
                {f.status === "agendado" && f.visita_em && (
                  <AdicionarAgenda pequeno c={{ uid: `visita-${f.id}`, titulo: `Visita — ${f.quem || f.rua}`, inicio: f.visita_em,
                    fim: new Date(new Date(f.visita_em).getTime() + 3600e3).toISOString(), local: `${f.rua}, Vila Apaco, São Luís - MA`,
                    descricao: [f.pedido ? `Pedido de oração: ${f.pedido}` : "", f.whatsapp ? `WhatsApp: ${f.whatsapp}` : ""].filter(Boolean).join("\n") || null }} />
                )}
              </article>
            );
          })}
        </div>
      )}

      <p className="muted peq" style={{ textAlign: "center", margin: "18px 0" }}>
        <Link href="/evangelismo/fichas" style={{ color: "var(--primaria)" }}><ClipboardList size={14} /> Todas as fichas do evangelismo</Link>
        {" · "}<Link href="/evangelismo" style={{ color: "var(--primaria)" }}>Mapa e ficha da casa</Link>
      </p>

      {agendar && <Agendar f={agendar} eu={perfil?.id || ""} fechar={() => setAgendar(null)}
        salvar={async (iso, ids) => {
          const { data } = await sb().auth.getSession();
          const r = await fetch("/api/evangelismo/visita", {
            method: "POST", headers: { Authorization: `Bearer ${data.session?.access_token || ""}`, "Content-Type": "application/json" },
            body: JSON.stringify({ id: agendar.id, inicio: iso, resp_ids: ids }),
          });
          const j = await r.json().catch(() => ({}));
          if (!r.ok) { toast(j.erro || "Não foi possível agendar."); return; }
          toast(`Visita agendada${j.aparelhos ? " · líderes avisados no celular" : j.avisados ? " · os escolhidos ainda não ativaram as notificações" : ""}`);
          setAgendar(null); carregar();
        }} />}
      {registrar && <RegistrarVisita f={registrar} eu={perfil?.id || ""} fechar={() => setRegistrar(null)}
        salvar={async (iso, ids, nomes, relato) => {
          const { error } = await sb().from("evangelismo_visitas").insert({ ficha_id: registrar.id, visita_em: iso, acompanhantes_ids: ids, acompanhantes: nomes, relato });
          if (error) { toast(msgErro(error)); return; }
          const ultima = !registrar.visitado_em || iso > registrar.visitado_em ? iso : registrar.visitado_em;
          const mud: Partial<Ficha> = { visitado_em: ultima };
          // A visita agendada foi feita (ou a pessoa foi visitada sem agendamento): vai para "visitadas".
          if (registrar.status !== "nao_voltar") Object.assign(mud, { status: "retorno_feito" });
          await salvar(registrar, mud, "Relatório da visita salvo");
          setRegistrar(null); carregar();
        }} />}
      {cadastro && <Cadastro f={cadastro} fechar={() => setCadastro(null)}
        salvar={async (dados) => {
          const r = await fetch("/api/evangelismo/membro", {
            method: "POST", headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
            body: JSON.stringify({ id: cadastro.id, ...dados }),
          });
          const j = await r.json().catch(() => ({}));
          if (!r.ok) { toast(j.erro || "Não foi possível salvar."); return; }
          toast(j.ja_tinha_conta ? "Salvo · esse e-mail já tinha conta no app, a ficha foi ligada a ela" : j.link ? "Acesso criado" : "Cadastro salvo");
          const f = cadastro; setCadastro(null); carregar();
          if (j.link) setAcesso({ f: { ...f, quem: dados.nome, whatsapp: dados.whatsapp }, link: j.link });
        }} />}
      {acesso && <Acesso f={acesso.f} link={acesso.link} fechar={() => setAcesso(null)} />}
      {concluir && <Concluir f={concluir} fechar={() => setConcluir(null)}
        salvar={async (obs, feita) => {
          void feita;
          if (await salvar(concluir, { obs_lideranca: obs || null }, "Anotações salvas")) setConcluir(null);
        }} />}
    </main>
  );
}

function Agendar({ f, eu, fechar, salvar }: { f: Ficha; eu: string; fechar: () => void; salvar: (iso: string, ids: string[]) => Promise<void> }) {
  const amanha = diaLocal(new Date(Date.now() + 86400e3));
  const [data, setData] = useState(f.visita_em ? diaLocal(f.visita_em) : amanha);
  const [hh, setHh] = useState(f.visita_em ? hora(f.visita_em) : "17:00");
  const [lideres, setLideres] = useState<{ id: string; nome: string }[] | null>(null);
  const [esc, setEsc] = useState<string[]>(() => (f.visita_resp_ids?.length ? f.visita_resp_ids : eu ? [eu] : []));
  const [busca, setBusca] = useState("");
  const [enviando, setEnviando] = useState(false);
  useEffect(() => {
    sb().rpc("lideres").then(({ data }) => setLideres(((data as { id: string; nome: string }[]) || []).filter((l) => l.nome).sort((x, y) => x.nome.localeCompare(y.nome))));
  }, []);
  const alternar = (id: string) => setEsc((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const vis = (lideres || []).filter((l) => !busca.trim() || l.nome.toLowerCase().includes(busca.trim().toLowerCase()));
  return (
    <Folha aberta fechar={fechar} titulo={`Visita — ${f.quem || f.rua}`}>
      <div className="form">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 110px", gap: 8 }}>
          <Campo rotulo="Data"><input type="date" value={data} onChange={(e) => setData(e.target.value)} /></Campo>
          <Campo rotulo="Hora"><input type="time" value={hh} onChange={(e) => setHh(e.target.value)} /></Campo>
        </div>
        <Campo rotulo={`Quem vai visitar${esc.length ? ` (${esc.length})` : ""}`}>
          {(lideres?.length || 0) > 8 && <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar líder" style={{ marginBottom: 8 }} />}
          {!lideres ? <Carregando /> : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxHeight: 220, overflowY: "auto" }}>
              {vis.map((l) => {
                const on = esc.includes(l.id);
                return <button key={l.id} type="button" aria-pressed={on} className={`btn peq ${on ? "" : "sec"}`} onClick={() => alternar(l.id)}>{on ? "✓ " : ""}{l.nome}{l.id === eu ? " (você)" : ""}</button>;
              })}
            </div>
          )}
        </Campo>
        <p className="muted peq">Cada líder escolhido recebe uma notificação com data, hora, endereço e pedido de oração, e outra no dia da visita.</p>
        <button className="btn" disabled={!data || !hh || !esc.length || enviando}
          onClick={async () => { setEnviando(true); await salvar(paraISO(data, hh), esc); setEnviando(false); }}>
          {enviando ? "Salvando…" : "Salvar e avisar"}
        </button>
      </div>
    </Folha>
  );
}

function Concluir({ f, fechar, salvar }: { f: Ficha; fechar: () => void; salvar: (obs: string, feita: boolean) => void }) {
  const [obs, setObs] = useState(f.obs_lideranca || "");
  return (
    <Folha aberta fechar={fechar} titulo="Anotações sobre a pessoa">
      <div className="form">
        <Campo rotulo="Observações gerais (família, necessidades, cuidados)">
          <textarea value={obs} maxLength={600} rows={5} onChange={(e) => setObs(e.target.value)}
            placeholder="Ex.: Mora com a mãe e dois filhos; prefere visitas no fim da tarde." />
        </Campo>
        <p className="muted peq">O que aconteceu em cada visita vai em “Registrar visita”.</p>
        <button className="btn" onClick={() => salvar(obs.trim(), false)}>Salvar anotações</button>
      </div>
    </Folha>
  );
}

interface DadosCadastro { nome: string; whatsapp: string; rua: string; email: string; membro: boolean; data_decisao: string; criar_usuario: boolean }

function Cadastro({ f, fechar, salvar }: { f: Ficha; fechar: () => void; salvar: (d: DadosCadastro) => Promise<void> }) {
  const { config } = useAuth();
  const [d, setD] = useState<DadosCadastro>({
    nome: f.quem || "", whatsapp: f.whatsapp || "", rua: f.rua, email: f.email || "",
    membro: !!f.membro, data_decisao: f.data_decisao || "", criar_usuario: false,
  });
  const [enviando, setEnviando] = useState(false);
  const set = (k: keyof DadosCadastro) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setD({ ...d, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const temConta = !!f.membro_user_id;
  return (
    <Folha aberta fechar={fechar} titulo="Cadastro da pessoa">
      <div className="form">
        <Campo rotulo="Nome completo"><input value={d.nome} onChange={set("nome")} maxLength={120} autoComplete="off" /></Campo>
        <Campo rotulo="WhatsApp com DDD"><input value={d.whatsapp} onChange={set("whatsapp")} inputMode="tel" placeholder="(98) 9 0000-0000" autoComplete="off" /></Campo>
        <Campo rotulo="Endereço"><input value={d.rua} onChange={set("rua")} maxLength={200} autoComplete="off" /></Campo>
        <Campo rotulo="E-mail (opcional)"><input type="email" value={d.email} onChange={set("email")} inputMode="email" autoComplete="off" placeholder="nome@email.com" /></Campo>

        <label className="card linha" style={{ gap: 10, padding: 12, cursor: "pointer" }}>
          <input type="checkbox" checked={d.membro} onChange={set("membro")} style={{ width: 22, height: 22 }} />
          <span><b>Tornou-se membro</b><span className="muted peq" style={{ display: "block" }}>Aceitou a Cristo e passa a fazer parte da {nomeCurto(config)}</span></span>
        </label>
        {d.membro && <Campo rotulo="Data de decisão (aceitou a Cristo)"><input type="date" value={d.data_decisao} onChange={set("data_decisao")} max={diaLocal(new Date())} /></Campo>}

        {temConta ? <p className="selo azul" style={{ alignSelf: "flex-start" }}>Já tem acesso ao app</p> : (
          <label className="card linha" style={{ gap: 10, padding: 12, cursor: d.email ? "pointer" : "default", opacity: d.email ? 1 : 0.55 }}>
            <input type="checkbox" checked={d.criar_usuario && !!d.email} disabled={!d.email} onChange={set("criar_usuario")} style={{ width: 22, height: 22 }} />
            <span><b>Criar usuário no app</b><span className="muted peq" style={{ display: "block" }}>
              {d.email ? "Gera um link para a pessoa criar a senha. Você envia pelo WhatsApp." : "Informe o e-mail para criar o acesso."}</span></span>
          </label>
        )}
        <button className="btn" disabled={enviando || !d.nome.trim() || !d.rua.trim()}
          onClick={async () => { setEnviando(true); await salvar({ ...d, criar_usuario: d.criar_usuario && !!d.email }); setEnviando(false); }}>
          {enviando ? "Salvando…" : "Salvar"}
        </button>
      </div>
    </Folha>
  );
}

function Acesso({ f, link, fechar }: { f: Ficha; link: string; fechar: () => void }) {
  const { config } = useAuth();
  const msg = `Olá${f.quem ? `, ${primeiro(f.quem)}` : ""}! Que alegria ter você na família ${nomeCurto(config)}. Criamos seu acesso ao app da ${nomeCurto(config)}: toque no link para criar sua senha.\n\n${link}`;
  const zap = f.whatsapp ? linkConvite(f.whatsapp, msg) : "";
  return (
    <Folha aberta fechar={fechar} titulo="Acesso criado">
      <div className="form">
        <p>Envie o link para {f.quem || "a pessoa"} criar a senha. Envie logo: o link vence em poucas horas e só pode ser usado uma vez.</p>
        {zap && <a className="btn" href={zap} target="_blank" rel="noreferrer"><MessageCircle size={16} />Enviar pelo WhatsApp</a>}
        <button className="btn sec" onClick={() => navigator.clipboard.writeText(link).then(() => toast("Link copiado"), () => toast("Não deu para copiar"))}><Copy size={16} />Copiar link</button>
        <p className="muted peq">Se o link vencer, a pessoa pode usar “Esqueci a senha” na tela de entrada com o e-mail cadastrado.</p>
      </div>
    </Folha>
  );
}

/** Escolha de um ou mais líderes (lista dos líderes e administradores). */
function useLideres() {
  const [lideres, setLideres] = useState<{ id: string; nome: string }[] | null>(null);
  useEffect(() => {
    sb().rpc("lideres").then(({ data }) => setLideres(((data as { id: string; nome: string }[]) || []).filter((l) => l.nome).sort((x, y) => x.nome.localeCompare(y.nome))));
  }, []);
  return lideres;
}

function RegistrarVisita({ f, eu, fechar, salvar }: { f: Ficha; eu: string; fechar: () => void; salvar: (iso: string, ids: string[], nomes: string, relato: string) => Promise<void> }) {
  const base = f.status === "agendado" && f.visita_em && new Date(f.visita_em).getTime() <= Date.now() + 3600e3 ? f.visita_em : new Date().toISOString();
  const [data, setData] = useState(diaLocal(base));
  const [hh, setHh] = useState(hora(base));
  const lideres = useLideres();
  const [esc, setEsc] = useState<string[]>(() => (f.visita_resp_ids?.length ? f.visita_resp_ids : eu ? [eu] : []));
  const [outros, setOutros] = useState("");
  const [relato, setRelato] = useState("");
  const [busca, setBusca] = useState("");
  const [enviando, setEnviando] = useState(false);
  const alternar = (id: string) => setEsc((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const vis = (lideres || []).filter((l) => !busca.trim() || l.nome.toLowerCase().includes(busca.trim().toLowerCase()));
  const nomes = [...(lideres || []).filter((l) => esc.includes(l.id)).map((l) => l.nome), ...outros.split(",").map((x) => x.trim()).filter(Boolean)].join(", ");
  const futura = new Date(paraISO(data || "2000-01-01", hh || "00:00")).getTime() > Date.now() + 10 * 60e3;
  const ok = !!data && !!hh && !!nomes && relato.trim().length >= 3 && !futura;
  return (
    <Folha aberta fechar={fechar} titulo={`Relatório da visita — ${f.quem || f.rua}`}>
      <div className="form">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 110px", gap: 8 }}>
          <Campo rotulo="Data da visita *"><input type="date" value={data} max={diaLocal(new Date())} onChange={(e) => setData(e.target.value)} required /></Campo>
          <Campo rotulo="Hora *"><input type="time" value={hh} onChange={(e) => setHh(e.target.value)} required /></Campo>
        </div>
        {futura && <p className="erro peq">A data e a hora ainda não chegaram. Para marcar uma visita futura, use “Agendar”.</p>}
        <Campo rotulo={`Quem estava acompanhando *${esc.length ? ` (${esc.length})` : ""}`}>
          {(lideres?.length || 0) > 8 && <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar líder" style={{ marginBottom: 8 }} />}
          {!lideres ? <Carregando /> : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxHeight: 200, overflowY: "auto" }}>
              {vis.map((l) => {
                const on = esc.includes(l.id);
                return <button key={l.id} type="button" aria-pressed={on} className={`btn peq ${on ? "" : "sec"}`} onClick={() => alternar(l.id)}>{on ? "✓ " : ""}{l.nome}{l.id === eu ? " (você)" : ""}</button>;
              })}
            </div>
          )}
          <input value={outros} onChange={(e) => setOutros(e.target.value)} maxLength={200} placeholder="Outras pessoas (separe por vírgula)" style={{ marginTop: 8 }} />
        </Campo>
        <Campo rotulo="Relatório da visita *">
          <textarea value={relato} onChange={(e) => setRelato(e.target.value)} rows={7} maxLength={4000}
            placeholder="Como foi a visita, quem estava em casa, o que conversaram, pedidos de oração, decisões, próximos passos…" />
        </Campo>
        <p className="muted peq">Campos com * são obrigatórios. O relatório fica no histórico da pessoa e entra no relatório completo.</p>
        <button className="btn" disabled={!ok || enviando}
          onClick={async () => { setEnviando(true); await salvar(paraISO(data, hh), esc, nomes.slice(0, 300), relato.trim()); setEnviando(false); }}>
          {enviando ? "Salvando…" : "Salvar relatório"}
        </button>
      </div>
    </Folha>
  );
}
