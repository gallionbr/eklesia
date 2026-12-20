"use client";
// Painel → Caminhada: aprovações, etapas e aulas, e o teste de nível bíblico.
import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, FileText, FolderPlus, Layers, Plus, Trash2 } from "lucide-react";
import { sb, msgErro } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { enviarPdf } from "@/lib/midia";
import { degrade } from "@/lib/igreja";
import { ICONES, icone } from "@/lib/icones";
import { semAcento } from "@/lib/conteudo";
import { NOME_NIVEL, agruparAulas, idYoutube, ordenarAulas, type Aula, type Etapa, type Modulo } from "@/lib/caminhada";
import { Campo, Carregando, Folha, Vazio, toast } from "@/components/ui";
import Aprovacoes from "@/components/caminhada/Aprovacoes";
import TextoAula from "@/components/TextoAula";
import QuizPerguntas from "@/components/admin/QuizPerguntas";

const CORES = ["#cf5419", "#c47f14", "#2f7350", "#1f7d55", "#2a527c", "#5e3f93", "#b04867", "#444444"];
type Sub = "aprovar" | "etapas" | "teste" | "quiz" | "professores";

export default function CaminhadaAdmin() {
  const { isAdmin } = useAuth();
  const [sub, setSub] = useState<Sub>("aprovar");
  return (
    <>
      <div className="abas">
        {([["aprovar", "Aprovações"], ["etapas", "Etapas e aulas"], ["teste", "Teste de nível"], ["quiz", "Quiz do dia"], ...(isAdmin ? [["professores", "Professores"]] : [])] as [Sub, string][]).map(([k, r]) => (
          <button key={k} type="button" className={`aba ${sub === k ? "ativa" : ""}`} onClick={() => setSub(k)}>{r}</button>
        ))}
      </div>
      {sub === "aprovar" && <Aprovacoes />}
      {sub === "etapas" && <Etapas />}
      {sub === "teste" && <Teste />}
      {sub === "quiz" && <QuizPerguntas />}
      {sub === "professores" && isAdmin && <Professores />}
    </>
  );
}

async function trocarOrdem<T extends { id: string }>(tabela: string, lista: T[], i: number, d: number) {
  const j = i + d;
  if (j < 0 || j >= lista.length) return null;
  const n = [...lista]; [n[i], n[j]] = [n[j], n[i]];
  await Promise.all(n.map((x, k) => sb().from(tabela).update({ ordem: k }).eq("id", x.id)));
  return n;
}

/* ───────── Etapas e aulas */
function Etapas() {
  const [etapas, setEtapas] = useState<Etapa[] | null>(null);
  const [aulas, setAulas] = useState<Aula[]>([]);
  const [modulos, setModulos] = useState<Modulo[]>([]);
  const [aberta, setAberta] = useState<string | null>(null);
  const [editM, setEditM] = useState<Partial<Modulo> | null>(null);
  const [editE, setEditE] = useState<Partial<Etapa> | null>(null);
  const [editA, setEditA] = useState<Partial<Aula> | null>(null);
  const carregar = useCallback(async () => {
    const [e, a, m] = await Promise.all([sb().from("trilha_etapas").select("*").order("ordem"), sb().from("trilha_aulas").select("*").order("ordem").order("criado_em"), sb().from("trilha_modulos").select("*").order("ordem").order("criado_em")]);
    setEtapas((e.data as Etapa[]) || []);
    setAulas((a.data as Aula[]) || []);
    setModulos((m.data as Modulo[]) || []);
  }, []);
  useEffect(() => { carregar(); }, [carregar]);
  if (!etapas) return <Carregando />;

  async function apagarAula(a: Aula) {
    if (!confirm(`Apagar a aula "${a.titulo}"? O progresso das pessoas nela também some.`)) return;
    const { error } = await sb().from("trilha_aulas").delete().eq("id", a.id);
    if (error) return toast(msgErro(error));
    carregar();
  }
  async function apagarModulo(m: Modulo, n: number) {
    if (!confirm(`Apagar o módulo "${m.titulo}"?${n ? ` As ${n} aula${n === 1 ? "" : "s"} dele não são apagadas: ficam sem módulo.` : ""}`)) return;
    const { error } = await sb().from("trilha_modulos").delete().eq("id", m.id);
    if (error) return toast(msgErro(error));
    carregar();
  }
  async function alternar(tabela: string, id: string, ativo: boolean) {
    const { error } = await sb().from(tabela).update({ ativo: !ativo }).eq("id", id);
    if (error) return toast(msgErro(error));
    carregar();
  }

  return (
    <>
      <section className="card form">
        <h2 style={{ fontSize: 16 }}>Etapas da caminhada</h2>
        <p className="muted peq">Na ordem da caminhada. A etapa marcada como <b>obrigatória</b> vem logo depois do teste e libera as outras quando é aprovada. Toque numa etapa para ver as aulas.</p>
        {etapas.map((e, i) => {
          const I = icone(e.icone);
          const da = aulas.filter((a) => a.etapa_id === e.id);
          const dm = modulos.filter((m) => m.etapa_id === e.id).sort((x, y) => x.ordem - y.ordem);
          const grupos = agruparAulas(da, dm);
          const ordem = ordenarAulas(da, dm);
          return (
            <div key={e.id} className="card" style={{ padding: 10, display: "flex", flexDirection: "column", gap: 8, opacity: e.ativo ? 1 : 0.55 }}>
              <div className="linha" style={{ gap: 10 }}>
                <span style={{ width: 40, height: 40, borderRadius: 12, display: "grid", placeItems: "center", color: "#fff", background: degrade(e.cor), flex: "none" }}><I size={20} /></span>
                <button type="button" className="cresce" style={{ textAlign: "left", background: "none", border: 0, padding: 0, color: "inherit", cursor: "pointer" }} onClick={() => setAberta(aberta === e.id ? null : e.id)}>
                  <b style={{ display: "block" }}>{e.titulo}</b>
                  <span className="muted peq">{e.base ? "Obrigatória · " : ""}{dm.length ? `${dm.length} módulo${dm.length === 1 ? "" : "s"} · ` : ""}{da.length} aula{da.length === 1 ? "" : "s"}{e.ativo ? "" : " · escondida"} · {aberta === e.id ? "fechar" : "ver módulos e aulas"}</span>
                </button>
              </div>
              <div className="linha" style={{ gap: 6, justifyContent: "flex-end", flexWrap: "wrap" }}>
                <button className="btn sec peq" onClick={() => setEditE(e)}>Editar</button>
                <button className="btn sec peq" aria-label="Subir" disabled={i === 0} onClick={async () => { const n = await trocarOrdem("trilha_etapas", etapas, i, -1); if (n) setEtapas(n); }}><ArrowUp size={14} /></button>
                <button className="btn sec peq" aria-label="Descer" disabled={i === etapas.length - 1} onClick={async () => { const n = await trocarOrdem("trilha_etapas", etapas, i, 1); if (n) setEtapas(n); }}><ArrowDown size={14} /></button>
                <button className="btn sec peq" aria-label={e.ativo ? "Esconder" : "Mostrar"} onClick={() => alternar("trilha_etapas", e.id, e.ativo)}>{e.ativo ? <Eye size={14} /> : <EyeOff size={14} />}</button>
              </div>
              {aberta === e.id && (
                <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 8, borderTop: "1px solid var(--linha)" }}>
                  {!grupos.length && <span className="muted peq">Nenhum módulo nem aula ainda. Comece criando um módulo (ex.: "Módulo 1: Quem somos") e depois as aulas dele.</span>}
                  {grupos.map((g, gi) => {
                    const nMod = dm.findIndex((m) => m.id === g.modulo?.id);
                    return (
                      <div key={g.modulo?.id || "soltas"} className={g.modulo ? "adm-modulo" : ""}>
                        {g.modulo ? (
                          <div className="linha" style={{ gap: 6 }}>
                            <Layers size={18} style={{ color: e.cor, flex: "none" }} />
                            <button type="button" className="cresce" style={{ textAlign: "left", background: "none", border: 0, padding: "4px 0", color: "inherit", cursor: "pointer", minWidth: 0 }} onClick={() => setEditM(g.modulo)}>
                              <span className="muted peq">Módulo {nMod + 1} · {g.aulas.length} aula{g.aulas.length === 1 ? "" : "s"}</span>
                              <b style={{ display: "block" }}>{g.modulo.titulo}</b>
                            </button>
                            <button className="btn sec peq" aria-label="Subir módulo" disabled={nMod === 0} onClick={async () => { await trocarOrdem("trilha_modulos", dm, nMod, -1); carregar(); }}><ArrowUp size={14} /></button>
                            <button className="btn sec peq" aria-label="Descer módulo" disabled={nMod === dm.length - 1} onClick={async () => { await trocarOrdem("trilha_modulos", dm, nMod, 1); carregar(); }}><ArrowDown size={14} /></button>
                            <button className="btn sec peq" aria-label="Apagar módulo" onClick={() => apagarModulo(g.modulo!, g.aulas.length)}><Trash2 size={14} /></button>
                          </div>
                        ) : dm.length ? <span className="muted peq"><b>Aulas sem módulo</b> (aparecem antes dos módulos)</span> : null}
                        <div style={{ display: "flex", flexDirection: "column", gap: 2, paddingLeft: g.modulo ? 12 : 0 }}>
                          {g.modulo && !g.aulas.length && <span className="muted peq" style={{ padding: "4px 0" }}>Nenhuma aula neste módulo.</span>}
                          {g.aulas.map((a, k) => (
                            <div key={a.id} className="linha" style={{ gap: 6, opacity: a.ativo ? 1 : 0.55 }}>
                              <button type="button" className="cresce" style={{ textAlign: "left", background: "none", border: 0, padding: "6px 0", color: "inherit", cursor: "pointer", minWidth: 0 }} onClick={() => setEditA(a)}>
                                <span className="muted peq">Aula {ordem.indexOf(a) + 1}{a.video_url ? " · vídeo" : ""}{a.pdf_url ? " · PDF" : ""}{a.ativo ? "" : " · escondida"}</span>
                                <b style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.titulo}</b>
                              </button>
                              <button className="btn sec peq" aria-label="Subir" disabled={k === 0} onClick={async () => { await trocarOrdem("trilha_aulas", g.aulas, k, -1); carregar(); }}><ArrowUp size={14} /></button>
                              <button className="btn sec peq" aria-label="Descer" disabled={k === g.aulas.length - 1} onClick={async () => { await trocarOrdem("trilha_aulas", g.aulas, k, 1); carregar(); }}><ArrowDown size={14} /></button>
                              <button className="btn sec peq" aria-label={a.ativo ? "Esconder" : "Mostrar"} onClick={() => alternar("trilha_aulas", a.id, a.ativo)}>{a.ativo ? <Eye size={14} /> : <EyeOff size={14} />}</button>
                              <button className="btn sec peq" aria-label="Apagar" onClick={() => apagarAula(a)}><Trash2 size={14} /></button>
                            </div>
                          ))}
                          {g.modulo && <button className="btn sec peq" style={{ alignSelf: "flex-start", marginTop: 4 }} onClick={() => setEditA({ etapa_id: e.id, modulo_id: g.modulo!.id, ativo: true, ordem: g.aulas.length })}><Plus size={14} /> Aula neste módulo</button>}
                        </div>
                        {gi < grupos.length - 1 && <hr style={{ border: 0, borderTop: "1px dashed var(--linha)", margin: "10px 0 0" }} />}
                      </div>
                    );
                  })}
                  <div className="linha" style={{ gap: 8, flexWrap: "wrap" }}>
                    <button className="btn sec peq" onClick={() => setEditM({ etapa_id: e.id, ordem: dm.length })}><FolderPlus size={14} /> Novo módulo</button>
                    {!dm.length && <button className="btn sec peq" onClick={() => setEditA({ etapa_id: e.id, modulo_id: null, ativo: true, ordem: da.length })}><Plus size={14} /> Nova aula</button>}
                  </div>
                </div>
              )}
            </div>
          );
        })}
        <button className="btn sec" onClick={() => setEditE({ ativo: true, base: false, icone: "BookOpen", cor: CORES[etapas.length % CORES.length], ordem: etapas.length })}><Plus size={16} /> Nova etapa</button>
      </section>
      <EditarEtapa e={editE} lista={etapas} fechar={() => setEditE(null)} salvo={() => { setEditE(null); carregar(); }} />
      <EditarAula a={editA} modulos={modulos} aulas={aulas} fechar={() => setEditA(null)} salvo={() => { setEditA(null); carregar(); }} />
      <EditarModulo m={editM} fechar={() => setEditM(null)} salvo={() => { setEditM(null); carregar(); }} />
    </>
  );
}

function EditarEtapa({ e, lista, fechar, salvo }: { e: Partial<Etapa> | null; lista: Etapa[]; fechar: () => void; salvo: () => void }) {
  const [f, setF] = useState<Partial<Etapa>>({});
  const [icones, setIcones] = useState(false);
  useEffect(() => { setF(e || {}); setIcones(false); }, [e]);
  const I = icone(f.icone);
  async function salvar(ev: React.FormEvent) {
    ev.preventDefault();
    const titulo = f.titulo?.trim();
    if (!titulo) return toast("Dê um título.");
    let slug = f.slug;
    if (!slug) {
      const base = semAcento(titulo).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "etapa";
      slug = base; let n = 2;
      while (lista.some((x) => x.slug === slug) || slug === "teste" || slug === "aula" || slug === "aprovar") slug = `${base}-${n++}`;
    }
    const dados = { titulo, slug, sub: f.sub?.trim() || null, descricao: f.descricao?.trim() || null, icone: f.icone || "BookOpen", cor: f.cor || "#cf5419", base: !!f.base, ativo: f.ativo ?? true };
    const { error } = f.id ? await sb().from("trilha_etapas").update(dados).eq("id", f.id) : await sb().from("trilha_etapas").insert({ ...dados, ordem: lista.length });
    if (error) return toast(msgErro(error));
    toast("Etapa salva"); salvo();
  }
  return (
    <Folha aberta={!!e} fechar={fechar} titulo={f.id ? "Editar etapa" : "Nova etapa"}>
      <form className="form" onSubmit={salvar}>
        <div className="linha" style={{ gap: 10 }}>
          <span style={{ width: 52, height: 52, borderRadius: 16, display: "grid", placeItems: "center", color: "#fff", background: degrade(f.cor || "#cf5419") }}><I size={26} /></span>
          <button type="button" className="btn sec peq" onClick={() => setIcones(!icones)}>{icones ? "Fechar" : "Trocar ícone"}</button>
        </div>
        {icones && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(60px, 1fr))", gap: 6 }}>
            {Object.entries(ICONES).map(([k, { Icone: X, nome }]) => (
              <button key={k} type="button" title={nome} className="card" style={{ padding: 8, display: "grid", placeItems: "center", cursor: "pointer", outline: f.icone === k ? "2px solid var(--primaria)" : "none" }} onClick={() => { setF({ ...f, icone: k }); setIcones(false); }}><X size={20} /></button>
            ))}
          </div>
        )}
        <div className="linha" style={{ gap: 6, flexWrap: "wrap" }}>
          {CORES.map((c) => <button key={c} type="button" aria-label={c} onClick={() => setF({ ...f, cor: c })} style={{ width: 30, height: 30, borderRadius: 9, background: c, border: f.cor === c ? "3px solid var(--ink)" : "1px solid var(--linha)", cursor: "pointer" }} />)}
          <input type="color" value={f.cor || "#cf5419"} onChange={(x) => setF({ ...f, cor: x.target.value })} style={{ width: 40, height: 30, padding: 0, border: 0, background: "none" }} aria-label="Outra cor" />
        </div>
        <Campo rotulo="Título"><input value={f.titulo || ""} maxLength={60} onChange={(x) => setF({ ...f, titulo: x.target.value })} required /></Campo>
        <Campo rotulo="Frase curta"><input value={f.sub || ""} maxLength={140} onChange={(x) => setF({ ...f, sub: x.target.value })} /></Campo>
        <Campo rotulo="Descrição (para quem é, o que vai aprender)"><textarea value={f.descricao || ""} maxLength={4000} onChange={(x) => setF({ ...f, descricao: x.target.value })} /></Campo>
        <label className="linha" style={{ gap: 8 }}><input type="checkbox" checked={!!f.base} onChange={(x) => setF({ ...f, base: x.target.checked })} /> Obrigatória para todos (vem logo depois do teste)</label>
        <label className="linha" style={{ gap: 8 }}><input type="checkbox" checked={f.ativo ?? true} onChange={(x) => setF({ ...f, ativo: x.target.checked })} /> Mostrar no app</label>
        <button className="btn bloco">Salvar etapa</button>
      </form>
    </Folha>
  );
}

function EditarModulo({ m, fechar, salvo }: { m: Partial<Modulo> | null; fechar: () => void; salvo: () => void }) {
  const [f, setF] = useState<Partial<Modulo>>({});
  useEffect(() => { setF(m || {}); }, [m]);
  async function salvar(ev: React.FormEvent) {
    ev.preventDefault();
    const titulo = f.titulo?.trim();
    if (!titulo) return toast("Dê um nome ao módulo.");
    const dados = { titulo, descricao: f.descricao?.trim() || null };
    const { error } = f.id ? await sb().from("trilha_modulos").update(dados).eq("id", f.id) : await sb().from("trilha_modulos").insert({ ...dados, etapa_id: f.etapa_id, ordem: f.ordem ?? 0 });
    if (error) return toast(msgErro(error));
    toast("Módulo salvo"); salvo();
  }
  return (
    <Folha aberta={!!m} fechar={fechar} titulo={f.id ? "Editar módulo" : "Novo módulo"}>
      <form className="form" onSubmit={salvar}>
        <Campo rotulo="Nome do módulo"><input value={f.titulo || ""} maxLength={120} onChange={(x) => setF({ ...f, titulo: x.target.value })} placeholder="Ex.: Quem somos" required /></Campo>
        <Campo rotulo="Descrição (opcional)"><textarea value={f.descricao || ""} maxLength={600} onChange={(x) => setF({ ...f, descricao: x.target.value })} placeholder="O que a pessoa vai aprender neste módulo" style={{ minHeight: 80 }} /></Campo>
        <button className="btn bloco">Salvar módulo</button>
      </form>
    </Folha>
  );
}

function EditarAula({ a, modulos, aulas, fechar, salvo }: { a: Partial<Aula> | null; modulos: Modulo[]; aulas: Aula[]; fechar: () => void; salvo: () => void }) {
  const [f, setF] = useState<Partial<Aula>>({});
  const [ver, setVer] = useState(false);
  const [enviando, setEnviando] = useState(false);
  useEffect(() => { setF(a || {}); setVer(false); }, [a]);
  async function pdf(ev: React.ChangeEvent<HTMLInputElement>) {
    const arq = ev.target.files?.[0];
    ev.target.value = "";
    if (!arq) return;
    setEnviando(true);
    try { setF({ ...f, pdf_url: await enviarPdf(arq, "posts/caminhada") }); toast("PDF enviado. Toque em Salvar."); }
    catch (x) { toast(msgErro(x)); }
    finally { setEnviando(false); }
  }
  async function salvar(ev: React.FormEvent) {
    ev.preventDefault();
    const titulo = f.titulo?.trim();
    if (!titulo) return toast("Dê um título.");
    const video = f.video_url?.trim() || null;
    if (video && !idYoutube(video)) return toast("O vídeo precisa ser um link do YouTube.");
    const modulo_id = f.modulo_id || null;
    // Mudou de módulo: vai para o fim do novo.
    const ordem = f.id && modulo_id !== (a?.modulo_id || null)
      ? aulas.filter((x) => x.etapa_id === f.etapa_id && (x.modulo_id || null) === modulo_id).length
      : f.ordem ?? 0;
    const dados = { etapa_id: f.etapa_id, modulo_id, ordem, titulo, texto: f.texto?.trim() || null, video_url: video, pdf_url: f.pdf_url || null, minutos: f.minutos ? Number(f.minutos) : null, ativo: f.ativo ?? true };
    const { error } = f.id ? await sb().from("trilha_aulas").update(dados).eq("id", f.id) : await sb().from("trilha_aulas").insert(dados);
    if (error) return toast(msgErro(error));
    toast("Aula salva"); salvo();
  }
  return (
    <Folha aberta={!!a} fechar={fechar} titulo={f.id ? "Editar aula" : "Nova aula"}>
      <form className="form" onSubmit={salvar}>
        <Campo rotulo="Título da aula"><input value={f.titulo || ""} maxLength={120} onChange={(x) => setF({ ...f, titulo: x.target.value })} required /></Campo>
        {modulos.some((m) => m.etapa_id === f.etapa_id) && (
          <Campo rotulo="Módulo">
            <select value={f.modulo_id || ""} onChange={(x) => setF({ ...f, modulo_id: x.target.value || null })}>
              <option value="">Sem módulo</option>
              {modulos.filter((m) => m.etapa_id === f.etapa_id).sort((x, y) => x.ordem - y.ordem).map((m, i) => <option key={m.id} value={m.id}>Módulo {i + 1}: {m.titulo}</option>)}
            </select>
          </Campo>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 10 }}>
          <Campo rotulo="Vídeo do YouTube (opcional)"><input value={f.video_url || ""} onChange={(x) => setF({ ...f, video_url: x.target.value })} placeholder="https://youtu.be/…" /></Campo>
          <Campo rotulo="Minutos"><input type="number" min={1} max={600} value={f.minutos ?? ""} onChange={(x) => setF({ ...f, minutos: x.target.value ? Number(x.target.value) : null })} /></Campo>
        </div>
        <Campo rotulo="Texto da aula">
          <textarea value={f.texto || ""} maxLength={60000} onChange={(x) => setF({ ...f, texto: x.target.value })} style={{ minHeight: 220 }}
            placeholder={"# Título\nParágrafo com **negrito** e *itálico*.\n\n- item de lista\n> João 3:16"} />
        </Campo>
        <p className="muted peq"># título · ## subtítulo · - lista · &gt; citação · **negrito** · *itálico* · [texto](https://link). Linha em branco separa parágrafos.</p>
        {f.texto && <button type="button" className="btn sec peq" style={{ alignSelf: "flex-start" }} onClick={() => setVer(!ver)}>{ver ? "Fechar prévia" : "Ver como fica"}</button>}
        {ver && f.texto && <div className="card"><TextoAula texto={f.texto} /></div>}
        <div className="linha" style={{ gap: 8, flexWrap: "wrap" }}>
          <label className="btn sec peq" style={{ cursor: "pointer" }}><FileText size={14} /> {enviando ? "Enviando…" : f.pdf_url ? "Trocar PDF" : "Anexar PDF"}<input type="file" accept="application/pdf" hidden onChange={pdf} /></label>
          {f.pdf_url && <><a className="peq" href={f.pdf_url} target="_blank" rel="noreferrer">ver PDF</a><button type="button" className="btn sec peq" onClick={() => setF({ ...f, pdf_url: null })}>Tirar PDF</button></>}
        </div>
        <label className="linha" style={{ gap: 8 }}><input type="checkbox" checked={f.ativo ?? true} onChange={(x) => setF({ ...f, ativo: x.target.checked })} /> Mostrar no app</label>
        <button className="btn bloco" disabled={enviando}>Salvar aula</button>
      </form>
    </Folha>
  );
}

/* ───────── Teste de nível */
interface PerguntaAdm { id: string; ordem: number; pergunta: string; opcoes: string[]; correta: number; ativo: boolean }

function Teste() {
  const { config, recarregar, isAdmin } = useAuth();
  const [lista, setLista] = useState<PerguntaAdm[] | null>(null);
  const [etapas, setEtapas] = useState<Etapa[]>([]);
  const [edit, setEdit] = useState<Partial<PerguntaAdm> | null>(null);
  const [regras, setRegras] = useState({ intro: "", inter: 40, avanc: 75, ini: "", med: "", av: "" });
  const carregar = useCallback(async () => {
    const [p, e] = await Promise.all([sb().from("trilha_perguntas").select("*").order("ordem").order("criado_em"), sb().from("trilha_etapas").select("*").eq("base", false).order("ordem")]);
    setLista((p.data as PerguntaAdm[]) || []);
    setEtapas((e.data as Etapa[]) || []);
  }, []);
  useEffect(() => { carregar(); }, [carregar]);
  useEffect(() => {
    const t = config?.trilha || {};
    setRegras({ intro: t.intro || "", inter: t.faixas?.intermediario ?? 40, avanc: t.faixas?.avancado ?? 75, ini: t.entrada?.iniciante || "", med: t.entrada?.intermediario || "", av: t.entrada?.avancado || "" });
  }, [config]);
  if (!lista) return <Carregando />;

  async function salvarRegras() {
    if (regras.inter >= regras.avanc) return toast("A faixa do avançado precisa ser maior que a do intermediário.");
    const trilha = { intro: regras.intro.trim(), faixas: { intermediario: regras.inter, avancado: regras.avanc }, entrada: { iniciante: regras.ini, intermediario: regras.med, avancado: regras.av } };
    const { error } = await sb().from("config").update({ trilha, atualizado_em: new Date().toISOString() }).eq("id", 1);
    if (error) return toast(msgErro(error));
    await recarregar(); toast("Regras do teste salvas");
  }
  async function apagar(p: PerguntaAdm) {
    if (!confirm("Apagar esta pergunta?")) return;
    const { error } = await sb().from("trilha_perguntas").delete().eq("id", p.id);
    if (error) return toast(msgErro(error));
    carregar();
  }
  const ativas = lista.filter((p) => p.ativo).length;
  const sel = (k: "ini" | "med" | "av") => (
    <select value={regras[k]} onChange={(x) => setRegras({ ...regras, [k]: x.target.value })}>
      <option value="">A primeira etapa</option>
      {etapas.map((e) => <option key={e.id} value={e.slug}>{e.titulo}</option>)}
    </select>
  );

  return (
    <>
      {isAdmin && <section className="card form">
        <h2 style={{ fontSize: 16 }}>Como o teste decide</h2>
        <Campo rotulo="Texto de abertura da Caminhada"><textarea value={regras.intro} maxLength={400} onChange={(x) => setRegras({ ...regras, intro: x.target.value })} style={{ minHeight: 70 }} /></Campo>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Campo rotulo="Intermediário a partir de (% de acertos)"><input type="number" min={1} max={99} value={regras.inter} onChange={(x) => setRegras({ ...regras, inter: Number(x.target.value) })} /></Campo>
          <Campo rotulo="Avançado a partir de (%)"><input type="number" min={2} max={100} value={regras.avanc} onChange={(x) => setRegras({ ...regras, avanc: Number(x.target.value) })} /></Campo>
        </div>
        <Campo rotulo={`${NOME_NIVEL.iniciante}: sugerir começar por`}>{sel("ini")}</Campo>
        <Campo rotulo={`${NOME_NIVEL.intermediario}: sugerir começar por`}>{sel("med")}</Campo>
        <Campo rotulo={`${NOME_NIVEL.avancado}: sugerir começar por`}>{sel("av")}</Campo>
        <p className="muted peq">Antes da etapa sugerida, todos fazem a etapa obrigatória. As etapas anteriores à sugerida ficam abertas como opcionais.</p>
        <button className="btn bloco" onClick={salvarRegras}>Salvar regras</button>
      </section>}

      <section className="card form">
        <h2 style={{ fontSize: 16 }}>Perguntas ({ativas} em uso)</h2>
        <p className="muted peq">Do mais simples ao mais aprofundado. A resposta certa nunca é enviada para o celular da pessoa: a correção é feita no servidor.</p>
        {!lista.length ? <Vazio>Sem perguntas, todos começam pela primeira etapa.</Vazio> : lista.map((p, i) => (
          <div key={p.id} className="linha" style={{ gap: 6, opacity: p.ativo ? 1 : 0.55, paddingTop: 6, borderTop: i ? "1px solid var(--linha)" : 0 }}>
            <button type="button" className="cresce" style={{ textAlign: "left", background: "none", border: 0, padding: "4px 0", color: "inherit", cursor: "pointer", minWidth: 0 }} onClick={() => setEdit(p)}>
              <span className="muted peq">{i + 1}. Certa: {p.opcoes[p.correta]}</span>
              <b style={{ display: "block" }}>{p.pergunta}</b>
            </button>
            <button className="btn sec peq" aria-label="Subir" disabled={i === 0} onClick={async () => { const n = await trocarOrdem("trilha_perguntas", lista, i, -1); if (n) setLista(n); }}><ArrowUp size={14} /></button>
            <button className="btn sec peq" aria-label="Descer" disabled={i === lista.length - 1} onClick={async () => { const n = await trocarOrdem("trilha_perguntas", lista, i, 1); if (n) setLista(n); }}><ArrowDown size={14} /></button>
            <button className="btn sec peq" aria-label="Apagar" onClick={() => apagar(p)}><Trash2 size={14} /></button>
          </div>
        ))}
        <button className="btn sec" onClick={() => setEdit({ opcoes: ["", "", "", ""], correta: 0, ativo: true, ordem: lista.length })}><Plus size={16} /> Nova pergunta</button>
      </section>
      <EditarPergunta p={edit} fechar={() => setEdit(null)} salvo={() => { setEdit(null); carregar(); }} />
    </>
  );
}

function EditarPergunta({ p, fechar, salvo }: { p: Partial<PerguntaAdm> | null; fechar: () => void; salvo: () => void }) {
  const [f, setF] = useState<Partial<PerguntaAdm>>({});
  useEffect(() => { setF(p ? { ...p, opcoes: [...(p.opcoes || [])] } : {}); }, [p]);
  const opcoes = f.opcoes || [];
  async function salvar(ev: React.FormEvent) {
    ev.preventDefault();
    const lista = opcoes.map((o) => o.trim());
    if (!f.pergunta?.trim()) return toast("Escreva a pergunta.");
    if (lista.filter(Boolean).length < 2 || lista.some((o) => !o)) return toast("Preencha todas as opções (de 2 a 6).");
    const correta = Math.min(f.correta ?? 0, lista.length - 1);
    const dados = { pergunta: f.pergunta.trim(), opcoes: lista, correta, ativo: f.ativo ?? true };
    const { error } = f.id ? await sb().from("trilha_perguntas").update(dados).eq("id", f.id) : await sb().from("trilha_perguntas").insert({ ...dados, ordem: f.ordem ?? 0 });
    if (error) return toast(msgErro(error));
    toast("Pergunta salva"); salvo();
  }
  return (
    <Folha aberta={!!p} fechar={fechar} titulo={f.id ? "Editar pergunta" : "Nova pergunta"}>
      <form className="form" onSubmit={salvar}>
        <Campo rotulo="Pergunta"><textarea value={f.pergunta || ""} maxLength={400} onChange={(x) => setF({ ...f, pergunta: x.target.value })} style={{ minHeight: 70 }} /></Campo>
        <span className="peq"><b>Opções</b> (marque a certa)</span>
        {opcoes.map((o, k) => (
          <div key={k} className="linha" style={{ gap: 8 }}>
            <input type="radio" name="certa" checked={f.correta === k} onChange={() => setF({ ...f, correta: k })} aria-label="Esta é a certa" />
            <input className="cresce solto" value={o} maxLength={200} onChange={(x) => setF({ ...f, opcoes: opcoes.map((y, j) => (j === k ? x.target.value : y)) })} />
            {opcoes.length > 2 && <button type="button" className="btn sec peq" aria-label="Tirar opção" onClick={() => setF({ ...f, opcoes: opcoes.filter((_, j) => j !== k), correta: (f.correta ?? 0) > k ? (f.correta ?? 0) - 1 : (f.correta === k ? 0 : f.correta) })}><Trash2 size={14} /></button>}
          </div>
        ))}
        {opcoes.length < 6 && <button type="button" className="btn sec peq" style={{ alignSelf: "flex-start" }} onClick={() => setF({ ...f, opcoes: [...opcoes, ""] })}><Plus size={14} /> Opção</button>}
        <label className="linha" style={{ gap: 8 }}><input type="checkbox" checked={f.ativo ?? true} onChange={(x) => setF({ ...f, ativo: x.target.checked })} /> Usar no teste</label>
        <button className="btn bloco">Salvar pergunta</button>
      </form>
    </Folha>
  );
}

/* ───────── Professores (só admin) */
interface Pessoa { id: string; nome: string | null; avatar_url: string | null; papel: string }
function Professores() {
  const [todos, setTodos] = useState<Pessoa[] | null>(null);
  const [prof, setProf] = useState<Set<string>>(new Set());
  const [busca, setBusca] = useState("");
  const carregar = useCallback(async () => {
    const [p, t] = await Promise.all([
      sb().from("profiles").select("id, nome, avatar_url, papel").order("nome"),
      sb().from("trilha_professores").select("user_id"),
    ]);
    setTodos((p.data as Pessoa[]) || []);
    setProf(new Set(((t.data as { user_id: string }[]) || []).map((x) => x.user_id)));
  }, []);
  useEffect(() => { carregar(); }, [carregar]);
  if (!todos) return <Carregando />;
  async function alternar(x: Pessoa) {
    const { error } = prof.has(x.id)
      ? await sb().from("trilha_professores").delete().eq("user_id", x.id)
      : await sb().from("trilha_professores").insert({ user_id: x.id });
    if (error) return toast(msgErro(error));
    toast(prof.has(x.id) ? `${x.nome || "Pessoa"} não é mais professor(a)` : `${x.nome || "Pessoa"} agora é professor(a)`);
    carregar();
  }
  const q = semAcento(busca.trim());
  const lista = todos.filter((x) => x.papel !== "admin" && (prof.has(x.id) || (q && semAcento(x.nome || "").includes(q))));
  return (
    <section className="card form">
      <h2 style={{ fontSize: 16 }}>Professores da Caminhada ({prof.size})</h2>
      <p className="muted peq">Professores (e administradores) entram no Painel da Caminhada pelo perfil: aprovam etapas, editam aulas e perguntas do teste. As regras do teste e esta lista ficam só com os administradores.</p>
      <input className="solto" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pessoa para adicionar" />
      {!lista.length ? <Vazio>{busca ? "Ninguém encontrado." : "Nenhum professor ainda. Busque pelo nome para adicionar."}</Vazio> : lista.map((x) => (
        <div key={x.id} className="linha" style={{ gap: 10 }}>
          <span className="cresce"><b>{x.nome || "Sem nome"}</b> <span className="muted peq">· {x.papel}</span></span>
          <button className="btn sec peq" onClick={() => alternar(x)}>{prof.has(x.id) ? "Tirar" : "Tornar professor"}</button>
        </div>
      ))}
    </section>
  );
}
