"use client";
// Painel → Início: banners do destaque, mensagens no destaque, seções da Início (ordem, título, mostrar)
// e os tipos de vídeo do Assistir (com as palavras que classificam cada vídeo).
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { sb, msgErro } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { enviarMidia, apagarArquivos } from "@/lib/midia";
import type { Banner } from "@/lib/types";
import {
  DESCRICAO_SECAO, SECOES, TIPOS_PADRAO, classificar, inicioCfg, semAcento, tiposVideo,
  type InicioCfg, type TipoVideo,
} from "@/lib/conteudo";
import { useYoutube } from "@/lib/youtube";
import { Campo, Carregando, Folha, Vazio, toast } from "@/components/ui";

const SEM_TITULO = new Set(["escala", "aniversariantes"]);

async function revalidar() {
  const { data } = await sb().auth.getSession();
  fetch("/api/admin/revalidar", { method: "POST", headers: { Authorization: `Bearer ${data.session?.access_token || ""}` } }).catch(() => {});
}

function mover<T>(lista: T[], i: number, d: number): T[] {
  const j = i + d;
  if (j < 0 || j >= lista.length) return lista;
  const n = [...lista];
  [n[i], n[j]] = [n[j], n[i]];
  return n;
}

export default function InicioAdmin() {
  return (
    <>
      <Banners />
      <DestaqueSecoes />
      <TiposVideo />
    </>
  );
}

/* ───────── Banners */
const dataLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10) : "");

function Banners() {
  const [lista, setLista] = useState<Banner[] | null>(null);
  const [editar, setEditar] = useState<Partial<Banner> | null>(null);
  const carregar = () => sb().from("banners").select("*").order("ordem").order("criado_em").then(({ data }) => setLista((data as Banner[]) || []));
  useEffect(() => { carregar(); }, []);

  async function reordenar(i: number, d: number) {
    if (!lista) return;
    const n = mover(lista, i, d);
    setLista(n);
    await Promise.all(n.map((b, k) => sb().from("banners").update({ ordem: k }).eq("id", b.id)));
  }
  async function alternar(b: Banner) {
    const { error } = await sb().from("banners").update({ ativo: !b.ativo }).eq("id", b.id);
    if (error) return toast(msgErro(error));
    carregar();
  }
  async function apagar(b: Banner) {
    if (!confirm("Apagar este banner?")) return;
    const { error } = await sb().from("banners").delete().eq("id", b.id);
    if (error) return toast(msgErro(error));
    apagarArquivos([b.imagem_url]);
    carregar();
  }
  const hoje = new Date().toISOString();
  const situacao = (b: Banner) => !b.ativo ? "desligado" : b.fim && b.fim < hoje ? "encerrado" : b.inicio && b.inicio > hoje ? "agendado" : "no ar";

  return (
    <div className="card form">
      <div className="linha" style={{ justifyContent: "space-between" }}>
        <h3>Banners do destaque</h3>
        <button type="button" className="btn peq" onClick={() => setEditar({ ativo: true })}><Plus size={16} /> Novo</button>
      </div>
      <p className="muted peq">Aparecem no carrossel do topo da Início, antes das mensagens. Use imagens na horizontal (16 × 9), por exemplo 1600 × 900 px.</p>
      {!lista ? <Carregando /> : !lista.length ? <Vazio>Nenhum banner. O destaque mostra só as mensagens do YouTube.</Vazio> : (
        <ul style={{ display: "flex", flexDirection: "column", gap: 8, listStyle: "none", padding: 0, margin: 0 }}>
          {lista.map((b, i) => (
            <li key={b.id} className="card" style={{ padding: 10, display: "flex", flexDirection: "column", gap: 8, opacity: situacao(b) === "no ar" ? 1 : 0.6 }}>
              <button type="button" className="linha" style={{ gap: 10, textAlign: "left", background: "none", border: 0, padding: 0, color: "inherit", cursor: "pointer", minWidth: 0 }} onClick={() => setEditar(b)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.imagem_url} alt="" style={{ width: 96, height: 54, objectFit: "cover", borderRadius: 8, flex: "none" }} />
                <span className="cresce" style={{ minWidth: 0 }}>
                  <b style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.titulo || "Sem título"}</b>
                  <span className="muted peq">{situacao(b)}{b.fim ? ` · até ${new Date(b.fim).toLocaleDateString("pt-BR")}` : ""} · tocar para editar</span>
                </span>
              </button>
              <div className="linha" style={{ gap: 6, justifyContent: "flex-end" }}>
              <button type="button" className="btn sec peq" aria-label="Subir" onClick={() => reordenar(i, -1)} disabled={i === 0}><ArrowUp size={14} /></button>
              <button type="button" className="btn sec peq" aria-label="Descer" onClick={() => reordenar(i, 1)} disabled={i === lista.length - 1}><ArrowDown size={14} /></button>
              <button type="button" className="btn sec peq" aria-label={b.ativo ? "Desligar" : "Ligar"} onClick={() => alternar(b)}>{b.ativo ? <Eye size={14} /> : <EyeOff size={14} />}</button>
              <button type="button" className="btn sec peq" aria-label="Apagar" onClick={() => apagar(b)}><Trash2 size={14} /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <EditarBanner b={editar} total={lista?.length || 0} fechar={() => setEditar(null)} salvo={() => { setEditar(null); carregar(); }} />
    </div>
  );
}

function EditarBanner({ b, total, fechar, salvo }: { b: Partial<Banner> | null; total: number; fechar: () => void; salvo: () => void }) {
  const [f, setF] = useState<Partial<Banner>>({});
  const [enviando, setEnviando] = useState(false);
  useEffect(() => { setF(b || {}); }, [b]);
  const set = (k: keyof Banner) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function imagem(e: React.ChangeEvent<HTMLInputElement>) {
    const arq = e.target.files?.[0];
    e.target.value = "";
    if (!arq) return;
    if (!arq.type.startsWith("image/")) return toast("Escolha uma imagem.");
    setEnviando(true);
    try { setF({ ...f, imagem_url: (await enviarMidia(arq, "posts/banners")).url }); }
    catch (x) { toast(msgErro(x)); }
    finally { setEnviando(false); }
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!f.imagem_url) return toast("Envie a imagem do banner.");
    const link = f.link?.trim() || null;
    if (link && !/^(https?:\/\/|\/)/.test(link)) return toast("O link deve começar com https:// ou com / (página do app, ex.: /agenda).");
    const dados = {
      imagem_url: f.imagem_url, titulo: f.titulo?.trim() || null, rotulo: f.rotulo?.trim() || null,
      link, botao: f.botao?.trim() || null, ativo: f.ativo ?? true,
      inicio: f.inicio ? new Date(`${f.inicio.slice(0, 10)}T00:00:00`).toISOString() : null,
      fim: f.fim ? new Date(`${f.fim.slice(0, 10)}T23:59:59`).toISOString() : null,
    };
    const { error } = f.id
      ? await sb().from("banners").update(dados).eq("id", f.id)
      : await sb().from("banners").insert({ ...dados, ordem: total });
    if (error) return toast(msgErro(error));
    toast("Banner salvo");
    salvo();
  }

  return (
    <Folha aberta={!!b} fechar={fechar} titulo={f.id ? "Editar banner" : "Novo banner"}>
      <form className="form" onSubmit={salvar}>
        <label style={{ display: "block", cursor: "pointer" }}>
          {f.imagem_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={f.imagem_url} alt="" style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 12 }} />
          ) : (
            <span className="card" style={{ display: "grid", placeItems: "center", aspectRatio: "16 / 9" }}>{enviando ? "Enviando…" : "Toque para escolher a imagem"}</span>
          )}
          <input type="file" accept="image/*" hidden onChange={imagem} />
        </label>
        {f.imagem_url && <span className="muted peq">Toque na imagem para trocar.</span>}
        <Campo rotulo="Etiqueta (opcional)"><input value={f.rotulo || ""} onChange={set("rotulo")} maxLength={40} placeholder="Ex.: Inscrições abertas" /></Campo>
        <Campo rotulo="Título (opcional)"><input value={f.titulo || ""} onChange={set("titulo")} maxLength={120} placeholder="Ex.: Conferência de Família 2027" /></Campo>
        <Campo rotulo="Link ao tocar (opcional)"><input value={f.link || ""} onChange={set("link")} placeholder="/agenda ou https://…" /></Campo>
        <Campo rotulo="Texto do botão (opcional)"><input value={f.botao || ""} onChange={set("botao")} maxLength={30} placeholder="Ex.: Inscreva-se" /></Campo>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Campo rotulo="Mostrar a partir de"><input type="date" value={dataLocal(f.inicio || null)} onChange={(e) => setF({ ...f, inicio: e.target.value || null })} /></Campo>
          <Campo rotulo="Até"><input type="date" value={dataLocal(f.fim || null)} onChange={(e) => setF({ ...f, fim: e.target.value || null })} /></Campo>
        </div>
        <label className="linha" style={{ gap: 8 }}><input type="checkbox" checked={f.ativo ?? true} onChange={(e) => setF({ ...f, ativo: e.target.checked })} /> Ligado</label>
        <button className="btn bloco" disabled={enviando}>Salvar</button>
      </form>
    </Folha>
  );
}

/* ───────── Destaque e seções */
function DestaqueSecoes() {
  const { config, recarregar } = useAuth();
  const [ini, setIni] = useState<InicioCfg | null>(null);
  const [salvando, setSalvando] = useState(false);
  useEffect(() => { if (config) setIni(inicioCfg(config)); }, [config]);
  if (!ini) return <Carregando />;
  const tipos = tiposVideo(config);

  async function salvar() {
    setSalvando(true);
    const { error } = await sb().from("config").update({ inicio: ini, atualizado_em: new Date().toISOString() }).eq("id", 1);
    setSalvando(false);
    if (error) return toast(msgErro(error));
    await recarregar();
    revalidar();
    toast("Início salva");
  }
  const mudar = (i: number, p: Partial<InicioCfg["secoes"][number]>) => setIni({ ...ini, secoes: ini.secoes.map((s, k) => (k === i ? { ...s, ...p } : s)) });
  const d = ini.destaque;

  return (
    <div className="card form">
      <h3>Destaque (carrossel do topo)</h3>
      <p className="muted peq">Ordem: culto ao vivo (quando houver), os banners acima e depois as mensagens mais recentes do YouTube.</p>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Campo rotulo="Quantas mensagens">
          <select value={d.videos} onChange={(e) => setIni({ ...ini, destaque: { ...d, videos: Number(e.target.value) } })}>
            {[0, 1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => <option key={n} value={n}>{n === 0 ? "Nenhuma" : n}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Nome no selo"><input value={d.rotulo} maxLength={30} onChange={(e) => setIni({ ...ini, destaque: { ...d, rotulo: e.target.value } })} /></Campo>
      </div>
      <div>
        <span className="peq"><b>Tipos que não entram no destaque</b></span>
        <div className="linha" style={{ flexWrap: "wrap", gap: 6, marginTop: 6 }}>
          {[...tipos, { id: "outro", rotulo: "Outros" } as TipoVideo].map((t) => {
            const fora = d.excluir.includes(t.id);
            return (
              <button key={t.id} type="button" className={`chip ${fora ? "" : "ativo"}`} style={fora ? { textDecoration: "line-through", opacity: 0.6 } : { background: "var(--primaria)", color: "var(--primaria-ink)" }}
                onClick={() => setIni({ ...ini, destaque: { ...d, excluir: fora ? d.excluir.filter((x) => x !== t.id) : [...d.excluir, t.id] } })}>
                {t.rotulo}
              </button>
            );
          })}
        </div>
        <span className="muted peq">Toque para colocar ou tirar. Riscado = fica de fora.</span>
      </div>

      <h3 style={{ marginTop: 8 }}>Seções da Início</h3>
      <p className="muted peq">Mude a ordem, o título e o que aparece. Em títulos, <b>{"{igreja}"}</b> vira o nome curto da igreja.</p>
      <ul style={{ display: "flex", flexDirection: "column", gap: 8, listStyle: "none", padding: 0, margin: 0 }}>
        {ini.secoes.map((s, i) => (
          <li key={s.id} className="card" style={{ padding: 10, display: "flex", flexDirection: "column", gap: 6, opacity: s.visivel ? 1 : 0.55 }}>
            <div className="linha" style={{ gap: 6 }}>
              {SEM_TITULO.has(s.id)
                ? <b className="cresce">{SECOES[s.id]}</b>
                : <input className="cresce solto" style={{ minWidth: 0 }} value={s.titulo} onChange={(e) => mudar(i, { titulo: e.target.value })} maxLength={50} aria-label="Título da seção" />}
              <button type="button" className="btn sec peq" aria-label="Subir" disabled={i === 0} onClick={() => setIni({ ...ini, secoes: mover(ini.secoes, i, -1) })}><ArrowUp size={14} /></button>
              <button type="button" className="btn sec peq" aria-label="Descer" disabled={i === ini.secoes.length - 1} onClick={() => setIni({ ...ini, secoes: mover(ini.secoes, i, 1) })}><ArrowDown size={14} /></button>
              <button type="button" className="btn sec peq" aria-label={s.visivel ? "Esconder" : "Mostrar"} onClick={() => mudar(i, { visivel: !s.visivel })}>{s.visivel ? <Eye size={14} /> : <EyeOff size={14} />}</button>
            </div>
            <span className="muted peq">{DESCRICAO_SECAO[s.id]}{s.visivel ? "" : " · escondida"}</span>
          </li>
        ))}
      </ul>
      <button type="button" className="btn bloco" onClick={salvar} disabled={salvando}>{salvando ? "Salvando…" : "Salvar Início"}</button>
    </div>
  );
}

/* ───────── Tipos de vídeo */
function TiposVideo() {
  const { config, recarregar } = useAuth();
  const yt = useYoutube();
  const [tipos, setTipos] = useState<TipoVideo[] | null>(null);
  const [canal, setCanal] = useState("");
  const [salvando, setSalvando] = useState(false);
  useEffect(() => { if (config) { setTipos(tiposVideo(config)); setCanal(config.youtube || ""); } }, [config]);
  if (!tipos) return null;

  const mudar = (i: number, p: Partial<TipoVideo>) => setTipos(tipos.map((t, k) => (k === i ? { ...t, ...p } : t)));
  const novoId = (rotulo: string) => {
    const base = semAcento(rotulo).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "tipo";
    let id = base, n = 2;
    while (tipos.some((t) => t.id === id)) id = `${base}-${n++}`;
    return id;
  };
  const amostra = (yt?.videos || []).slice(0, 15);
  const contagem = (id: string) => amostra.filter((v) => classificar(v.titulo, v.descricao, tipos) === id).length;

  async function salvar() {
    const limpos = tipos!.map((t) => ({ ...t, rotulo: t.rotulo.trim(), palavras: t.palavras.map((p) => p.trim()).filter(Boolean) })).filter((t) => t.rotulo);
    setSalvando(true);
    const { error } = await sb().from("config").update({ video_tipos: limpos, youtube: canal.trim() || null, atualizado_em: new Date().toISOString() }).eq("id", 1);
    setSalvando(false);
    if (error) return toast(msgErro(error));
    await recarregar();
    revalidar();
    toast("Vídeos salvos. A lista do Assistir se atualiza em até 10 minutos.");
  }

  return (
    <div className="card form">
      <h3>Vídeos (YouTube)</h3>
      <Campo rotulo="Canal do YouTube"><input value={canal} onChange={(e) => setCanal(e.target.value)} placeholder="https://youtube.com/@suaigreja ou @suaigreja" /></Campo>
      <p className="muted peq">Os tipos viram as abas do Assistir. Cada vídeo vai para o <b>primeiro</b> tipo que tiver uma das palavras no título (sem diferença de acentos e maiúsculas). Um hífen sozinho (-) pega títulos no formato "Tema - Pregador". Vídeos que não batem com nenhum ficam em &quot;Outros&quot; (aparecem só em Tudo).</p>
      <ul style={{ display: "flex", flexDirection: "column", gap: 8, listStyle: "none", padding: 0, margin: 0 }}>
        {tipos.map((t, i) => (
          <li key={t.id} className="card" style={{ padding: 10, display: "flex", flexDirection: "column", gap: 6 }}>
            <div className="linha" style={{ gap: 6 }}>
              <input className="cresce solto" style={{ minWidth: 0 }} value={t.rotulo} onChange={(e) => mudar(i, { rotulo: e.target.value })} maxLength={24} aria-label="Nome da aba" />
              <button type="button" className="btn sec peq" aria-label="Subir" disabled={i === 0} onClick={() => setTipos(mover(tipos, i, -1))}><ArrowUp size={14} /></button>
              <button type="button" className="btn sec peq" aria-label="Descer" disabled={i === tipos.length - 1} onClick={() => setTipos(mover(tipos, i, 1))}><ArrowDown size={14} /></button>
              <button type="button" className="btn sec peq" aria-label="Apagar tipo" onClick={() => setTipos(tipos.filter((_, k) => k !== i))}><Trash2 size={14} /></button>
            </div>
            <Campo rotulo="Palavras no título (separadas por vírgula)">
              <input key={`${t.id}-${t.palavras.length}`} defaultValue={t.palavras.map((p) => p.trim()).join(", ")} placeholder="Ex.: culto, ao vivo"
                onBlur={(e) => mudar(i, { palavras: e.target.value.split(",").map((p) => p.trim()).filter(Boolean) })} />
            </Campo>
            <label className="linha peq" style={{ gap: 8 }}><input type="checkbox" checked={!!t.transmissoes} onChange={(e) => mudar(i, { transmissoes: e.target.checked })} /> Também as transmissões ao vivo retransmitidas</label>
            {!!amostra.length && <span className="muted peq">{contagem(t.id)} dos {amostra.length} vídeos mais recentes</span>}
          </li>
        ))}
      </ul>
      <div className="linha" style={{ gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="btn sec peq" onClick={() => { const r = prompt("Nome da nova aba (ex.: Juventude)"); if (r?.trim()) setTipos([...tipos, { id: novoId(r), rotulo: r.trim(), palavras: [] }]); }}><Plus size={14} /> Novo tipo</button>
        <button type="button" className="btn sec peq" onClick={() => { if (confirm("Voltar aos tipos padrão?")) setTipos(TIPOS_PADRAO); }}>Voltar ao padrão</button>
      </div>
      {!!amostra.length && <p className="muted peq">{amostra.filter((v) => classificar(v.titulo, v.descricao, tipos) === "outro").length} dos {amostra.length} vídeos mais recentes ficariam em Outros.</p>}
      <button type="button" className="btn bloco" onClick={salvar} disabled={salvando}>{salvando ? "Salvando…" : "Salvar vídeos"}</button>
    </div>
  );
}
