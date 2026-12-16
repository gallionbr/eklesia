"use client";
// Painel → Escalas: equipes (uma pessoa pode estar em várias) e a escala de cada culto.
// Ao salvar, cada pessoa escalada recebe uma notificação no celular; o app lembra 3 dias antes e no dia.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, BellOff, Plus, Search, Send, Share2, Trash2, Pencil } from "lucide-react";
import { sb } from "@/lib/supabase";
import { Carregando, Campo, Folha, Vazio, toast } from "@/components/ui";
import Avatar from "@/components/Avatar";
import { nomeCurto } from "@/lib/igreja";
import { useAuth } from "@/lib/auth";
import {
  FUNCOES, NOME_EQUIPE, NOME_FUNCAO, DICA_DETALHE, STATUS_ESCALA, diaCurto, diaLocal, hora, paraISO, type Funcao,
} from "@/lib/escala/texto";

interface Membro { id: string; nome: string; avatar_url: string | null; notificacoes: boolean }
interface NaEquipe { user_id: string; funcao: Funcao; detalhe: string | null }
interface Item { id: string; inicio: string; culto: string; funcao: Funcao; user_id: string; tema: string | null; status: string; resposta: string | null; avisado_em: string | null }
interface Dados { equipe: NaEquipe[]; membros: Membro[]; escalas: Item[] }

async function api(metodo: string, corpo?: unknown) {
  const { data } = await sb().auth.getSession();
  const r = await fetch("/api/admin/escala", {
    method: metodo,
    headers: { Authorization: `Bearer ${data.session?.access_token || ""}`, "Content-Type": "application/json" },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || "Algo deu errado.");
  return j;
}

const CULTOS = ["Culto de domingo", "Culto de quarta", "Culto de jovens", "Culto de oração", "Santa Ceia", "Culto especial"];
const avisoEnvio = (n: number) => (n ? ` · notificação enviada para ${n} aparelho${n > 1 ? "s" : ""}` : " · ninguém com notificações ativas ainda");

export default function EscalasAdmin() {
  const [d, setD] = useState<Dados | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const carregar = useCallback(() => { api("GET").then(setD).catch((e) => setErro(e.message)); }, []);
  useEffect(carregar, [carregar]);

  if (erro) return <p className="erro">{erro}</p>;
  if (!d) return <Carregando />;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <Equipes d={d} recarregar={carregar} />
      <NovoCulto d={d} recarregar={carregar} />
      <Proximos d={d} recarregar={carregar} />
    </div>
  );
}

/* ───────── Equipes: cada pessoa pode ter mais de uma função */
function Equipes({ d, recarregar }: { d: Dados; recarregar: () => void }) {
  const [aberto, setAberto] = useState<string | null>(null);   // id da pessoa, ou "" para nova
  const pessoas = useMemo(() => {
    const ids = [...new Set(d.equipe.map((e) => e.user_id))];
    return ids.map((id) => ({ m: d.membros.find((x) => x.id === id), funcoes: d.equipe.filter((e) => e.user_id === id) }))
      .filter((p) => p.m).sort((a, b) => a.m!.nome.localeCompare(b.m!.nome));
  }, [d]);

  return (
    <section className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div className="linha entre">
        <h2 style={{ fontSize: 16 }}>Equipes</h2>
        <button className="btn peq" onClick={() => setAberto("")}><Plus size={16} />Pessoa</button>
      </div>
      <p className="muted peq">Marque em quais áreas cada pessoa serve: {FUNCOES.map((f) => NOME_EQUIPE[f]).join(", ")}. Uma pessoa pode estar em mais de uma (ex.: líder e músico) e vê, no app, a escala de cada área dela.</p>
      <div className="peq" style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        {FUNCOES.map((f) => <span key={f}>{NOME_EQUIPE[f]}: <b>{d.equipe.filter((e) => e.funcao === f).length}</b></span>)}
      </div>
      {pessoas.length === 0 ? <Vazio>Ninguém nas equipes ainda. Toque em “Pessoa” para começar.</Vazio> : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column" }}>
          {pessoas.map(({ m, funcoes }) => (
            <li key={m!.id}>
              <button type="button" onClick={() => setAberto(m!.id)} className="linha"
                style={{ width: "100%", gap: 10, padding: "8px 0", borderTop: "1px solid var(--linha)", background: "none", border: 0, borderTopStyle: "solid", color: "inherit", textAlign: "left", cursor: "pointer" }}>
                <Avatar src={m!.avatar_url} nome={m!.nome} tam={34} />
                <span className="cresce">
                  <b className="peq">{m!.nome}</b>
                  <span style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 2 }}>
                    {funcoes.map((f) => <span key={f.funcao} className="selo azul">{NOME_EQUIPE[f.funcao]}{f.detalhe ? ` · ${f.detalhe}` : ""}</span>)}
                  </span>
                </span>
                {m!.notificacoes ? <Bell size={16} aria-label="Notificações ativas" /> : <BellOff size={16} className="muted" aria-label="Ainda sem notificações" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="muted peq"><Bell size={12} /> notificações ativas no celular · <BellOff size={12} /> a pessoa ainda precisa abrir “Minha escala” no app e tocar em “Ativar notificações”.</p>
      {aberto !== null && <EditarPessoa d={d} pessoa={aberto} fechar={() => setAberto(null)} recarregar={recarregar} />}
    </section>
  );
}

function EditarPessoa({ d, pessoa, fechar, recarregar }: { d: Dados; pessoa: string; fechar: () => void; recarregar: () => void }) {
  const [id, setId] = useState(pessoa);
  const [busca, setBusca] = useState("");
  const atuais = d.equipe.filter((e) => e.user_id === id);
  const [marc, setMarc] = useState<Record<Funcao, { on: boolean; detalhe: string }>>(() =>
    Object.fromEntries(FUNCOES.map((f) => { const a = atuais.find((x) => x.funcao === f); return [f, { on: !!a, detalhe: a?.detalhe || "" }]; })) as Record<Funcao, { on: boolean; detalhe: string }>);
  const [salvando, setSalvando] = useState(false);
  const m = d.membros.find((x) => x.id === id);
  const achados = busca.trim().length < 2 ? [] : d.membros.filter((x) => x.nome.toLowerCase().includes(busca.trim().toLowerCase())).slice(0, 8);

  function escolher(uid: string) {
    setId(uid); setBusca("");
    const at = d.equipe.filter((e) => e.user_id === uid);
    setMarc(Object.fromEntries(FUNCOES.map((f) => { const a = at.find((x) => x.funcao === f); return [f, { on: !!a, detalhe: a?.detalhe || "" }]; })) as Record<Funcao, { on: boolean; detalhe: string }>);
  }

  async function salvar() {
    if (!id) return;
    setSalvando(true);
    try {
      for (const f of FUNCOES) {
        const antes = atuais.find((x) => x.funcao === f);
        const agora = marc[f];
        if (agora.on && (!antes || (antes.detalhe || "") !== agora.detalhe.trim())) await api("POST", { acao: "equipe", user_id: id, funcao: f, incluir: true, detalhe: agora.detalhe });
        if (!agora.on && antes) await api("POST", { acao: "equipe", user_id: id, funcao: f, incluir: false });
      }
      toast("Equipe atualizada"); fechar(); recarregar();
    } catch (e) { toast((e as Error).message); }
    finally { setSalvando(false); }
  }

  return (
    <Folha aberta fechar={fechar} titulo={m ? m.nome : "Adicionar à equipe"}>
      <div className="form">
        {!pessoa && (
          <Campo rotulo="Membro cadastrado no app">
            <div style={{ position: "relative" }}>
              <Search size={16} style={{ position: "absolute", left: 10, top: 14 }} className="muted" />
              <input value={m && !busca ? m.nome : busca} onChange={(e) => setBusca(e.target.value)} placeholder="Digite o nome" style={{ paddingLeft: 32 }} />
            </div>
            {achados.length > 0 && (
              <ul style={{ listStyle: "none", margin: "6px 0 0", padding: 0 }}>
                {achados.map((x) => (
                  <li key={x.id}><button type="button" className="linha" onClick={() => escolher(x.id)}
                    style={{ gap: 8, width: "100%", padding: 6, background: "none", border: 0, color: "inherit", cursor: "pointer" }}>
                    <Avatar src={x.avatar_url} nome={x.nome} tam={28} /><span className="peq">{x.nome}</span>
                  </button></li>
                ))}
              </ul>
            )}
          </Campo>
        )}
        {id && FUNCOES.map((f) => (
          <div key={f} className="card" style={{ padding: 10, display: "flex", flexDirection: "column", gap: 6 }}>
            <label className="linha" style={{ gap: 8, cursor: "pointer" }}>
              <input type="checkbox" checked={marc[f].on} onChange={(e) => setMarc({ ...marc, [f]: { ...marc[f], on: e.target.checked } })} style={{ width: 20, height: 20 }} />
              <b>{NOME_EQUIPE[f]}</b>
            </label>
            {marc[f].on && <input value={marc[f].detalhe} maxLength={40} placeholder={`Opcional: ${DICA_DETALHE[f]}`}
              onChange={(e) => setMarc({ ...marc, [f]: { ...marc[f], detalhe: e.target.value } })} />}
          </div>
        ))}
        <button className="btn" disabled={!id || salvando} onClick={salvar}>{salvando ? "Salvando…" : "Salvar"}</button>
      </div>
    </Folha>
  );
}

/* ───────── Novo culto na escala */
function sugerirCulto(data: string) {
  const dia = new Date(`${data}T12:00:00-03:00`).getUTCDay();
  return dia === 0 ? "Culto de domingo" : dia === 3 ? "Culto de quarta" : "Culto";
}
function proximoDomingo() {
  const hoje = new Date(`${diaLocal(new Date())}T12:00:00-03:00`);
  hoje.setUTCDate(hoje.getUTCDate() + ((7 - hoje.getUTCDay()) % 7 || 7));
  return hoje.toISOString().slice(0, 10);
}

function NovoCulto({ d, recarregar }: { d: Dados; recarregar: () => void }) {
  const [data, setData] = useState(proximoDomingo);
  const [hh, setHh] = useState("18:00");
  const [culto, setCulto] = useState(() => sugerirCulto(proximoDomingo()));
  const [tema, setTema] = useState("");
  const [esc, setEsc] = useState<Record<Funcao, string[]>>({ palavra: [], louvor: [], musico: [] });
  const [salvando, setSalvando] = useState(false);
  const nome = (id: string) => d.membros.find((m) => m.id === id)?.nome || "";

  function alternar(f: Funcao, id: string) {
    const l = esc[f];
    setEsc({ ...esc, [f]: l.includes(id) ? l.filter((x) => x !== id) : f === "palavra" ? [id] : [...l, id] });
  }
  async function salvar() {
    setSalvando(true);
    try {
      const r = await api("POST", { acao: "criar", inicio: paraISO(data, hh), culto, tema, ...esc });
      toast(`${culto} na escala${avisoEnvio(r.aparelhos)}`);
      setEsc({ palavra: [], louvor: [], musico: [] }); setTema(""); recarregar();
    } catch (e) { toast((e as Error).message); }
    finally { setSalvando(false); }
  }
  const total = FUNCOES.reduce((t, f) => t + esc[f].length, 0);

  return (
    <section className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <h2 style={{ fontSize: 16 }}>Montar escala de um culto</h2>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 110px", gap: 8 }}>
        <Campo rotulo="Data"><input type="date" value={data} onChange={(e) => { setData(e.target.value); setCulto(sugerirCulto(e.target.value)); }} /></Campo>
        <Campo rotulo="Hora"><input type="time" value={hh} onChange={(e) => setHh(e.target.value)} /></Campo>
      </div>
      <Campo rotulo="Culto">
        <input value={culto} onChange={(e) => setCulto(e.target.value)} list="cultos-sugestao" maxLength={80} />
        <datalist id="cultos-sugestao">{CULTOS.map((c) => <option key={c} value={c} />)}</datalist>
      </Campo>
      <Campo rotulo="Tema ou texto bíblico (opcional)"><input value={tema} onChange={(e) => setTema(e.target.value)} maxLength={300} /></Campo>
      {FUNCOES.map((f) => {
        const equipe = d.equipe.filter((e) => e.funcao === f);
        return (
          <div key={f}>
            <p className="peq" style={{ fontWeight: 600, marginBottom: 6 }}>{NOME_FUNCAO[f]} <span className="muted">· {NOME_EQUIPE[f]}{f === "palavra" ? " (uma pessoa)" : ""}</span></p>
            {equipe.length === 0 ? <p className="muted peq">Ninguém em {NOME_EQUIPE[f]} ainda (adicione em Equipes, acima).</p> : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {equipe.map((e) => {
                  const on = esc[f].includes(e.user_id);
                  return (
                    <button key={e.user_id} type="button" aria-pressed={on} onClick={() => alternar(f, e.user_id)} className={`btn peq ${on ? "" : "sec"}`}>
                      {nome(e.user_id)}{e.detalhe ? ` · ${e.detalhe}` : ""}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
      <button className="btn" disabled={!total || salvando || !data} onClick={salvar}>
        <Send size={16} />{salvando ? "Salvando…" : `Salvar e avisar${total ? ` (${total})` : ""}`}
      </button>
    </section>
  );
}

/* ───────── Próximos cultos */
function Proximos({ d, recarregar }: { d: Dados; recarregar: () => void }) {
  const { config } = useAuth();
  const [editando, setEditando] = useState<string | null>(null);
  const grupos = useMemo(() => {
    const m = new Map<string, Item[]>();
    for (const e of d.escalas) {
      const k = `${e.inicio}|${e.culto}`;
      m.set(k, [...(m.get(k) || []), e]);
    }
    return [...m.entries()].map(([k, itens]) => ({ k, itens, inicio: itens[0].inicio, culto: itens[0].culto, tema: itens.find((i) => i.tema)?.tema || "" }));
  }, [d.escalas]);
  const agora = Date.now() - 6 * 3600e3;
  const futuros = grupos.filter((g) => new Date(g.inicio).getTime() >= agora);
  const passados = grupos.filter((g) => new Date(g.inicio).getTime() < agora);
  const nome = (id: string) => d.membros.find((m) => m.id === id)?.nome || "—";
  const det = (id: string, f: Funcao) => d.equipe.find((e) => e.user_id === id && e.funcao === f)?.detalhe;

  async function fazer(corpo: Record<string, unknown>, ok: string) {
    try { const r = await api("POST", corpo); toast(ok + (corpo.acao === "reavisar" || corpo.acao === "trocar" ? avisoEnvio(r.aparelhos) : "")); recarregar(); }
    catch (e) { toast((e as Error).message); }
  }

  function compartilhar() {
    const linhas = futuros.slice(0, 12).map((g) => {
      const por = (f: Funcao) => g.itens.filter((i) => i.funcao === f).map((i) => nome(i.user_id) + (det(i.user_id, f) ? ` (${det(i.user_id, f)})` : "")).join(", ");
      return [`*${diaCurto(g.inicio)} · ${hora(g.inicio)} — ${g.culto}*`, ...(g.tema ? [`Tema: ${g.tema}`] : []),
        ...FUNCOES.filter((f) => por(f)).map((f) => `${NOME_FUNCAO[f]}: ${por(f)}`)].join("\n");
    });
    const texto = `📋 *Escala ${nomeCurto(config)}*\n\n${linhas.join("\n\n")}\n\nConfirme no app: ${location.origin}/escala`;
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank");
  }

  const Grupo = ({ g, passado }: { g: (typeof grupos)[number]; passado?: boolean }) => (
    <div className="card" style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8, opacity: passado ? 0.6 : 1 }}>
      <div className="linha entre" style={{ gap: 8 }}>
        <div className="cresce">
          <b>{diaCurto(g.inicio)} · {hora(g.inicio)}</b> <span className="muted">— {g.culto}</span>
          {g.tema && <p className="muted peq">Tema: {g.tema}</p>}
        </div>
        {!passado && <button className="btn sec peq" aria-label="Editar culto" onClick={() => setEditando(g.k)}><Pencil size={14} /></button>}
      </div>
      {FUNCOES.map((f) => {
        const itens = g.itens.filter((i) => i.funcao === f);
        if (!itens.length) return null;
        return (
          <div key={f}>
            <p className="peq muted" style={{ fontWeight: 600 }}>{NOME_FUNCAO[f]}</p>
            {itens.map((i) => (
              <div key={i.id} className="linha entre" style={{ gap: 6, padding: "3px 0", flexWrap: "wrap" }}>
                <span className="peq">{nome(i.user_id)}{det(i.user_id, f) ? <span className="muted"> · {det(i.user_id, f)}</span> : null}</span>
                <span className="linha" style={{ gap: 6 }}>
                  <span className={`selo ${STATUS_ESCALA[i.status]?.cor}`}>{STATUS_ESCALA[i.status]?.rotulo}</span>
                  {!passado && (
                    <>
                      <select aria-label="Trocar pessoa" value="" onChange={(e) => e.target.value && fazer({ acao: "trocar", id: i.id, user_id: e.target.value }, "Pessoa trocada")}
                        style={{ width: 34, padding: 4 }} title="Trocar pessoa">
                        <option value="">⇄</option>
                        {d.equipe.filter((x) => x.funcao === f && x.user_id !== i.user_id).map((x) => <option key={x.user_id} value={x.user_id}>{nome(x.user_id)}</option>)}
                      </select>
                      <button className="btn sec peq" aria-label="Tirar da escala" onClick={() => confirm(`Tirar ${nome(i.user_id)} desta escala?`) && fazer({ acao: "apagar", ids: [i.id] }, "Retirado da escala")}><Trash2 size={14} /></button>
                    </>
                  )}
                </span>
                {i.resposta && <p className="peq erro" style={{ width: "100%" }}>“{i.resposta}”</p>}
              </div>
            ))}
          </div>
        );
      })}
      {!passado && (
        <div className="linha" style={{ gap: 6, flexWrap: "wrap" }}>
          <button className="btn sec peq" onClick={() => fazer({ acao: "reavisar", ids: g.itens.filter((i) => i.status === "escalado").map((i) => i.id) }, "Aviso reenviado")}
            disabled={!g.itens.some((i) => i.status === "escalado")}><Bell size={14} />Lembrar quem não confirmou</button>
          <button className="btn perigo peq" onClick={() => confirm(`Apagar a escala do ${g.culto} de ${diaCurto(g.inicio)}? Todos serão avisados.`) && fazer({ acao: "apagar", ids: g.itens.map((i) => i.id) }, "Escala apagada")}>Apagar culto</button>
        </div>
      )}
      {editando === g.k && <EditarCulto g={g} fechar={() => setEditando(null)} salvar={(c) => fazer({ acao: "editar", ids: g.itens.map((i) => i.id), ...c }, "Culto atualizado e equipe avisada").then(() => setEditando(null))} />}
    </div>
  );

  return (
    <section className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div className="linha entre">
        <h2 style={{ fontSize: 16 }}>Próximos cultos</h2>
        {futuros.length > 0 && <button className="btn sec peq" onClick={compartilhar}><Share2 size={14} />WhatsApp</button>}
      </div>
      {futuros.length === 0 ? <Vazio>Nenhum culto na escala ainda.</Vazio> : futuros.map((g) => <Grupo key={g.k} g={g} />)}
      {passados.length > 0 && (
        <details>
          <summary className="muted peq" style={{ cursor: "pointer" }}>Últimos 7 dias ({passados.length})</summary>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>{passados.map((g) => <Grupo key={g.k} g={g} passado />)}</div>
        </details>
      )}
    </section>
  );
}

function EditarCulto({ g, fechar, salvar }: { g: { inicio: string; culto: string; tema: string }; fechar: () => void; salvar: (c: Record<string, string>) => void }) {
  const [data, setData] = useState(diaLocal(g.inicio));
  const [hh, setHh] = useState(hora(g.inicio));
  const [culto, setCulto] = useState(g.culto);
  const [tema, setTema] = useState(g.tema);
  return (
    <Folha aberta fechar={fechar} titulo="Editar culto">
      <div className="form">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 110px", gap: 8 }}>
          <Campo rotulo="Data"><input type="date" value={data} onChange={(e) => setData(e.target.value)} /></Campo>
          <Campo rotulo="Hora"><input type="time" value={hh} onChange={(e) => setHh(e.target.value)} /></Campo>
        </div>
        <Campo rotulo="Culto"><input value={culto} onChange={(e) => setCulto(e.target.value)} maxLength={80} /></Campo>
        <Campo rotulo="Tema ou texto bíblico"><input value={tema} onChange={(e) => setTema(e.target.value)} maxLength={300} /></Campo>
        <button className="btn" onClick={() => salvar({ inicio: paraISO(data, hh), culto, tema })}>Salvar e avisar a equipe</button>
      </div>
    </Folha>
  );
}
