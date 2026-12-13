"use client";
// Visitas do evangelismo — só líderes e administradores.
// Pessoas que, na ficha da casa, aceitaram uma nova visita: a liderança agenda (data, hora e
// responsável), vai, marca como feita e anota o que aconteceu. As fichas chegam pela página
// pública /evangelismo; o banco só deixa líderes e administradores lerem (RLS).
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, Check, ClipboardList, MapPin, MessageCircle, UserX } from "lucide-react";
import { sb, msgErro } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { dataHora } from "@/lib/format";
import { setorDe, linkConvite, type Ficha } from "@/lib/evangelismo";
import { paraISO, diaLocal, hora } from "@/lib/escala/texto";
import AdicionarAgenda from "@/components/AdicionarAgenda";
import { Campo, Carregando, Folha, Topo, Vazio, toast } from "@/components/ui";

type Aba = "aguardando" | "agendadas" | "feitas";
const CAMPOS = "id, criado_em, setor, trio, rua, quem, whatsapp, pedido, aceita_voltar, consentiu, convite_enviado, status, obs_lideranca, visita_em, visita_resp, visita_resp_ids, visitado_em";
const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Fortaleza" }).replace(".", "");
const mapa = (rua: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${rua}, Vila Apaco, São Luís - MA`)}`;
const primeiro = (n?: string | null) => (n || "").trim().split(/\s+/)[0];

export default function Visitas() {
  const { carregando, isLider, perfil } = useAuth();
  const [fichas, setFichas] = useState<Ficha[] | null>(null);
  const [aba, setAba] = useState<Aba>("aguardando");
  useEffect(() => {   // ?aba=agendadas (link das notificações)
    const q = new URLSearchParams(window.location.search).get("aba");
    if (q === "agendadas" || q === "feitas" || q === "aguardando") setAba(q);
  }, []);
  const [agendar, setAgendar] = useState<Ficha | null>(null);
  const [concluir, setConcluir] = useState<Ficha | null>(null);

  const carregar = useCallback(async () => {
    const { data, error } = await sb().from("evangelismo_fichas").select(CAMPOS)
      .eq("aceita_voltar", true).order("criado_em", { ascending: false }).limit(1000);
    if (error) { toast(msgErro(error)); setFichas([]); return; }
    setFichas((data as Ficha[]) || []);
  }, []);
  useEffect(() => { if (isLider) carregar(); }, [isLider, carregar]);

  const grupos = useMemo(() => {
    const l = fichas || [];
    return {
      aguardando: l.filter((f) => f.status === "novo"),
      agendadas: l.filter((f) => f.status === "agendado").sort((a, b) => (a.visita_em || "").localeCompare(b.visita_em || "")),
      feitas: l.filter((f) => f.status === "retorno_feito").sort((a, b) => (b.visitado_em || "").localeCompare(a.visitado_em || "")),
    };
  }, [fichas]);

  async function salvar(f: Ficha, mud: Partial<Ficha>, ok: string) {
    const { error } = await sb().from("evangelismo_fichas").update(mud).eq("id", f.id);
    if (error) { toast(msgErro(error)); return false; }
    setFichas((l) => (l || []).map((x) => (x.id === f.id ? { ...x, ...mud } : x)));
    toast(ok);
    return true;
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

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginBottom: 12 }}>
        {([["aguardando", "aguardam visita"], ["agendadas", "agendadas"], ["feitas", "visitadas"]] as [Aba, string][]).map(([k, r]) => (
          <button key={k} type="button" onClick={() => setAba(k)} className="card" aria-pressed={aba === k}
            style={{ textAlign: "left", cursor: "pointer", borderColor: aba === k ? "var(--primaria)" : undefined, boxShadow: aba === k ? "0 0 0 2px var(--primaria)" : undefined }}>
            <b style={{ fontFamily: "var(--serif)", fontSize: 28, color: "var(--primaria)" }}>{fichas ? grupos[k].length : "–"}</b>
            <p className="muted peq">{r}</p>
          </button>
        ))}
      </div>

      {!fichas ? <Carregando /> : !lista.length ? (
        <Vazio>{aba === "aguardando" ? "Ninguém aguardando visita agora. As fichas preenchidas em eklesia.international/evangelismo com “aceita nova visita” aparecem aqui."
          : aba === "agendadas" ? "Nenhuma visita agendada." : "Nenhuma visita feita ainda."}</Vazio>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {lista.map((f) => {
            const x = setorDe(f.setor);
            const zap = f.whatsapp ? linkConvite(f.whatsapp, `Olá${f.quem ? `, ${primeiro(f.quem)}` : ""}! Aqui é ${primeiro(perfil?.nome) || "da liderança"}, da Eklésia. Estivemos na sua casa e você aceitou receber uma nova visita. `) : "";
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

                <div className="linha" style={{ flexWrap: "wrap", gap: 6, marginTop: 2 }}>
                  {f.status !== "retorno_feito" && <button className="btn peq" onClick={() => setAgendar(f)}><CalendarClock size={16} />{f.status === "agendado" ? "Remarcar" : "Agendar visita"}</button>}
                  {f.status !== "retorno_feito" && <button className="btn sec peq" onClick={() => setConcluir(f)}><Check size={16} />Visita feita</button>}
                  {f.status === "retorno_feito" && <button className="btn sec peq" onClick={() => setConcluir(f)}>Anotações</button>}
                  {zap && <a className="btn sec peq" href={zap} target="_blank" rel="noreferrer"><MessageCircle size={16} />WhatsApp</a>}
                  <a className="btn sec peq" href={mapa(f.rua)} target="_blank" rel="noreferrer"><MapPin size={16} />Mapa</a>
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
      {concluir && <Concluir f={concluir} fechar={() => setConcluir(null)}
        salvar={async (obs, feita) => {
          const mud: Partial<Ficha> = { obs_lideranca: obs || null };
          if (feita && concluir.status !== "retorno_feito") Object.assign(mud, { status: "retorno_feito", visitado_em: new Date().toISOString() });
          if (await salvar(concluir, mud, feita && concluir.status !== "retorno_feito" ? "Visita marcada como feita" : "Anotações salvas")) setConcluir(null);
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
  const ja = f.status === "retorno_feito";
  return (
    <Folha aberta fechar={fechar} titulo={ja ? "Anotações da visita" : "Visita feita"}>
      <div className="form">
        <Campo rotulo="Como foi? (opcional)">
          <textarea value={obs} maxLength={600} rows={5} onChange={(e) => setObs(e.target.value)}
            placeholder="Ex.: Oramos com a família; Dona Maria quer conhecer o culto de domingo." />
        </Campo>
        <button className="btn" onClick={() => salvar(obs.trim(), true)}>{ja ? "Salvar anotações" : "Marcar como feita"}</button>
      </div>
    </Folha>
  );
}
