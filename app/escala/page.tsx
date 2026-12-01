"use client";
// Minha escala: o que a pessoa vai ministrar, confirmação, calendário e a escala de cada área dela
// (Pastores e líderes, Ministros de louvor, Músicos — pode ser mais de uma).
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bell, BellRing, CalendarPlus, Check, X } from "lucide-react";
import { sb } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import Avatar from "@/components/Avatar";
import { Carregando, Topo, Vazio, toast } from "@/components/ui";
import { ativarNotificacoes, estadoNotificacoes, type EstadoNotif } from "@/lib/escala/notificacoes";
import { FUNCOES, NOME_EQUIPE, NOME_FUNCAO, STATUS_ESCALA, diaCurto, diaLongo, hora, ics, maiuscula, type Funcao } from "@/lib/escala/texto";

// "Pr. André Lima" → "Pr. André"; "Ana Ribeiro" → "Ana".
const primeiroNome = (n: string) => { const p = n.trim().split(/\s+/); return /\.$/.test(p[0]) && p[1] ? `${p[0]} ${p[1]}` : p[0]; };

interface Linha { id: string; inicio: string; culto: string; funcao: Funcao; user_id: string; tema: string | null; status: string; resposta: string | null; nome: string; avatar_url: string | null; detalhe: string | null }

export default function MinhaEscala() {
  const { session, config, carregando } = useAuth();
  const user = session?.user;
  const [funcoes, setFuncoes] = useState<{ funcao: Funcao; detalhe: string | null }[] | null>(null);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [area, setArea] = useState<Funcao | "minhas">("minhas");
  const [notif, setNotif] = useState<EstadoNotif | null>(null);
  const [ativando, setAtivando] = useState(false);

  const carregar = useCallback(async () => {
    const [f, e] = await Promise.all([
      sb().rpc("minhas_funcoes"),
      sb().rpc("escala_periodo", { de: new Date(Date.now() - 6 * 3600e3).toISOString(), ate: new Date(Date.now() + 120 * 86400e3).toISOString() }),
    ]);
    setFuncoes(((f.data || []) as { funcao: Funcao; detalhe: string | null }[]).sort((a, b) => FUNCOES.indexOf(a.funcao) - FUNCOES.indexOf(b.funcao)));
    setLinhas((e.data || []) as Linha[]);
  }, []);
  useEffect(() => { if (user) carregar(); }, [user, carregar]);
  useEffect(() => { estadoNotificacoes().then(setNotif).catch(() => setNotif("sem_suporte")); }, []);

  const minhas = linhas.filter((l) => l.user_id === user?.id);
  const cultos = useMemo(() => {
    const m = new Map<string, Linha[]>();
    for (const l of linhas) m.set(`${l.inicio}|${l.culto}`, [...(m.get(`${l.inicio}|${l.culto}`) || []), l]);
    return [...m.values()];
  }, [linhas]);

  async function ativar() {
    setAtivando(true);
    try { const e = await ativarNotificacoes(); setNotif(e); if (e === "ativo") toast("Pronto! Você vai ser avisado(a) das suas escalas."); }
    catch (e) { toast((e as Error).message); }
    finally { setAtivando(false); }
  }

  async function responder(l: Linha, status: "confirmado" | "nao_posso") {
    let resposta = "";
    if (status === "nao_posso") {
      const r = prompt("Conte rapidamente o motivo (opcional). A liderança será avisada para encontrar alguém.");
      if (r === null) return;
      resposta = r;
    }
    const { data } = await sb().auth.getSession();
    const r = await fetch("/api/escala/responder", {
      method: "POST", headers: { Authorization: `Bearer ${data.session?.access_token || ""}`, "Content-Type": "application/json" },
      body: JSON.stringify({ id: l.id, status, resposta }),
    });
    if (!r.ok) return toast((await r.json().catch(() => ({}))).erro || "Não foi possível responder.");
    toast(status === "confirmado" ? "Confirmado. Deus abençoe!" : "A liderança foi avisada.");
    carregar();
  }

  function calendario(l: Linha) {
    const blob = new Blob([ics(l, config?.endereco || undefined)], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `escala-${l.inicio.slice(0, 10)}.ics`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  if (carregando) return <Carregando />;
  if (!user) return (
    <main className="pagina"><Topo titulo="Minha escala" voltar />
      <Vazio>Entre no app para ver sua escala. <Link href="/entrar" style={{ color: "var(--primaria)", fontWeight: 600 }}>Entrar</Link></Vazio>
    </main>
  );

  return (
    <main className="pagina">
      <Topo titulo="Minha escala" sub={funcoes?.length ? funcoes.map((f) => NOME_EQUIPE[f.funcao] + (f.detalhe ? ` (${f.detalhe})` : "")).join(" · ") : undefined} voltar />

      {notif && notif !== "ativo" && (
        <section className="card" style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
          <b className="linha" style={{ gap: 8 }}><Bell size={18} />Seja avisado(a) da sua escala</b>
          {notif === "desligado" && <>
            <p className="muted peq">Receba uma notificação quando for escalado(a), 3 dias antes e no dia.</p>
            <button className="btn" onClick={ativar} disabled={ativando}><BellRing size={16} />{ativando ? "Ativando…" : "Ativar notificações"}</button>
          </>}
          {notif === "instalar" && <p className="muted peq">No iPhone, as notificações funcionam com o app instalado: no Safari, toque em <b>Compartilhar</b> → <b>Adicionar à Tela de Início</b>, abra o app pelo ícone e volte aqui.</p>}
          {notif === "bloqueado" && <p className="muted peq">As notificações estão bloqueadas para o app. Libere nos ajustes do celular (Notificações → Eklésia) e volte aqui.</p>}
          {notif === "sem_suporte" && <p className="muted peq">Este navegador não recebe notificações. Instale o app pelo Chrome (Android) ou Safari (iPhone).</p>}
        </section>
      )}

      {funcoes === null ? <Carregando /> : (
        <>
          <div className="abas" style={{ marginBottom: 12 }}>
            <button className={`aba ${area === "minhas" ? "ativa" : ""}`} onClick={() => setArea("minhas")}>Minhas</button>
            {funcoes.map((f) => <button key={f.funcao} className={`aba ${area === f.funcao ? "ativa" : ""}`} onClick={() => setArea(f.funcao)}>{NOME_EQUIPE[f.funcao]}</button>)}
          </div>

          {area === "minhas" && (minhas.length === 0
            ? <Vazio>{funcoes.length ? "Você não está escalado(a) nos próximos cultos." : "Você ainda não faz parte de nenhuma equipe de escala. A liderança inclui você pelo painel."}</Vazio>
            : <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {minhas.map((l) => {
                  const st = STATUS_ESCALA[l.status];
                  const juntos = linhas.filter((x) => x.inicio === l.inicio && x.culto === l.culto && x.id !== l.id);
                  return (
                    <article key={l.id} className="card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      <div className="linha entre" style={{ gap: 8 }}>
                        <span className="selo azul">{NOME_FUNCAO[l.funcao]}</span>
                        <span className={`selo ${st?.cor}`}>{st?.rotulo}</span>
                      </div>
                      <div>
                        <b style={{ fontSize: 17 }}>{l.culto}</b>
                        <p>{maiuscula(diaLongo(l.inicio))} · {hora(l.inicio)}</p>
                        {l.tema && <p className="muted peq">Tema: {l.tema}</p>}
                      </div>
                      {juntos.length > 0 && <p className="muted peq">Com você: {juntos.map((x) => `${primeiroNome(x.nome)} (${NOME_FUNCAO[x.funcao]})`).join(", ")}</p>}
                      <div className="linha" style={{ gap: 6, flexWrap: "wrap" }}>
                        {l.status !== "confirmado" && <button className="btn peq" onClick={() => responder(l, "confirmado")}><Check size={16} />Confirmar</button>}
                        {l.status !== "nao_posso" && <button className="btn sec peq" onClick={() => responder(l, "nao_posso")}><X size={16} />Não posso</button>}
                        <button className="btn sec peq" onClick={() => calendario(l)}><CalendarPlus size={16} />Calendário</button>
                      </div>
                    </article>
                  );
                })}
              </div>)}

          {area !== "minhas" && (() => {
            const daArea = cultos.filter((c) => c.some((l) => l.funcao === area));
            if (!daArea.length) return <Vazio>Nenhum culto com {NOME_EQUIPE[area].toLowerCase()} escalados ainda.</Vazio>;
            return (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {daArea.map((c) => (
                  <article key={c[0].id} className="card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <div><b>{diaCurto(c[0].inicio)} · {hora(c[0].inicio)}</b> <span className="muted">— {c[0].culto}</span>
                      {c.find((l) => l.tema)?.tema && <p className="muted peq">Tema: {c.find((l) => l.tema)!.tema}</p>}
                    </div>
                    {FUNCOES.filter((f) => c.some((l) => l.funcao === f)).map((f) => (
                      <div key={f}>
                        <p className="peq muted" style={{ fontWeight: 600 }}>{NOME_FUNCAO[f]}</p>
                        {c.filter((l) => l.funcao === f).map((l) => (
                          <div key={l.id} className="linha" style={{ gap: 8, padding: "3px 0" }}>
                            <Avatar src={l.avatar_url} nome={l.nome} tam={26} />
                            <span className="peq cresce" style={{ fontWeight: l.user_id === user.id ? 700 : 400 }}>{l.nome}{l.detalhe ? <span className="muted"> · {l.detalhe}</span> : null}</span>
                            <span className={`selo ${STATUS_ESCALA[l.status]?.cor}`}>{l.status === "confirmado" ? "✓" : l.status === "nao_posso" ? "não pode" : "…"}</span>
                          </div>
                        ))}
                      </div>
                    ))}
                  </article>
                ))}
              </div>
            );
          })()}
        </>
      )}
    </main>
  );
}
