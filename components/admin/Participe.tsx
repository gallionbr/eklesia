"use client";
// Painel → Participe: próximos passos, projetos e ministérios (cartões) e os títulos da página.
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { sb, msgErro } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { enviarMidia, apagarArquivos } from "@/lib/midia";
import { degrade } from "@/lib/igreja";
import { ICONES, icone } from "@/lib/icones";
import { semAcento } from "@/lib/conteudo";
import { NOME_TIPO, PARTICIPE_PADRAO, fundoDe, limparCartoes, type Cartao, type TextosParticipe, type TipoCartao } from "@/lib/cartoes";
import { Campo, Carregando, Folha, Vazio, toast } from "@/components/ui";

const PAGINAS: [string, string][] = [
  ["/caminhada", "Caminhada (cursos)"], ["/celulas", "PGs (Pequenos Grupos)"], ["/agenda", "Agenda"], ["/oracao", "Pedidos de oração"], ["/biblia", "Bíblia"],
  ["/assistir", "Assistir"], ["/ofertas", "Doar"], ["/participe", "Participe"], ["/escala", "Minha escala"],
];
const DOAR: [string, string][] = [
  ["", "Não mostrar"], ["oferta", "Oferta"], ["dizimo", "Dízimo"], ["missoes", "Missões"], ["primicias", "Primícias"],
  ["rede_rosa", "Rede Rosa"], ["rede_azul", "Rede Azul"], ["rede_santa", "Rede Santa"], ["rede_familia", "Rede da Família"],
];
const CORES = ["#cf5419", "#c8781b", "#c47f14", "#2f7350", "#1f7d55", "#2a527c", "#5e3f93", "#b04867", "#c0335e", "#444444"];

export default function ParticipeAdmin() {
  const [tipo, setTipo] = useState<TipoCartao>("passo");
  const [lista, setLista] = useState<Cartao[] | null>(null);
  const [editar, setEditar] = useState<Partial<Cartao> | null>(null);
  const carregar = () => sb().from("cartoes").select("*").order("ordem").order("criado_em")
    .then(({ data }) => { setLista((data as Cartao[]) || []); limparCartoes(); });
  useEffect(() => { carregar(); }, []);
  const doTipo = (lista || []).filter((c) => c.tipo === tipo);

  async function reordenar(i: number, d: number) {
    const j = i + d;
    if (j < 0 || j >= doTipo.length) return;
    const n = [...doTipo];
    [n[i], n[j]] = [n[j], n[i]];
    setLista([...(lista || []).filter((c) => c.tipo !== tipo), ...n]);
    await Promise.all(n.map((c, k) => sb().from("cartoes").update({ ordem: k }).eq("id", c.id)));
    limparCartoes();
  }
  async function alternar(c: Cartao) {
    const { error } = await sb().from("cartoes").update({ ativo: !c.ativo }).eq("id", c.id);
    if (error) return toast(msgErro(error));
    carregar();
  }
  async function apagar(c: Cartao) {
    if (!confirm(`Apagar "${c.titulo}"? Para só esconder, use o olho.`)) return;
    const { error } = await sb().from("cartoes").delete().eq("id", c.id);
    if (error) return toast(msgErro(error));
    if (c.foto_url) apagarArquivos([c.foto_url]);
    carregar();
  }

  return (
    <>
      <div className="card form">
        <div className="abas" style={{ marginBottom: 0 }}>
          {(Object.keys(NOME_TIPO) as TipoCartao[]).map((t) => (
            <button key={t} type="button" className={`aba ${tipo === t ? "ativa" : ""}`} onClick={() => setTipo(t)}>{NOME_TIPO[t].varios}</button>
          ))}
        </div>
        <p className="muted peq">
          {tipo === "passo" && "Cartões de “Seu próximo passo” na Início e a lista no topo do Participe."}
          {tipo === "projeto" && "Projetos sociais: faixa na Início e cartões grandes no Participe, com botões Quero ajudar e Doar."}
          {tipo === "ministerio" && "Ministérios onde a pessoa pode servir: aparecem no Participe, depois dos projetos, com o botão Quero servir."}
        </p>
        {!lista ? <Carregando /> : !doTipo.length ? <Vazio>Nada cadastrado ainda.</Vazio> : (
          <ul style={{ display: "flex", flexDirection: "column", gap: 8, listStyle: "none", padding: 0, margin: 0 }}>
            {doTipo.map((c, i) => {
              const Icone = icone(c.icone);
              return (
                <li key={c.id} className="card" style={{ padding: 10, display: "flex", flexDirection: "column", gap: 8, opacity: c.ativo ? 1 : 0.55 }}>
                  <button type="button" className="linha" style={{ gap: 10, textAlign: "left", background: "none", border: 0, padding: 0, color: "inherit", cursor: "pointer", minWidth: 0 }} onClick={() => setEditar(c)}>
                    <span style={{ ...fundoDe(c), width: 46, height: 46, borderRadius: 14, display: "grid", placeItems: "center", color: "#fff", flex: "none" }}>{!c.foto_url && <Icone size={22} />}</span>
                    <span className="cresce" style={{ minWidth: 0 }}>
                      <b style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.titulo}</b>
                      <span className="muted peq">{c.ativo ? "" : "escondido · "}tocar para editar</span>
                    </span>
                  </button>
                  <div className="linha" style={{ gap: 6, justifyContent: "flex-end" }}>
                    <button type="button" className="btn sec peq" aria-label="Subir" disabled={i === 0} onClick={() => reordenar(i, -1)}><ArrowUp size={14} /></button>
                    <button type="button" className="btn sec peq" aria-label="Descer" disabled={i === doTipo.length - 1} onClick={() => reordenar(i, 1)}><ArrowDown size={14} /></button>
                    <button type="button" className="btn sec peq" aria-label={c.ativo ? "Esconder" : "Mostrar"} onClick={() => alternar(c)}>{c.ativo ? <Eye size={14} /> : <EyeOff size={14} />}</button>
                    <button type="button" className="btn sec peq" aria-label="Apagar" onClick={() => apagar(c)}><Trash2 size={14} /></button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <button type="button" className="btn sec" onClick={() => setEditar({ tipo, ativo: true, icone: "Heart", cor: CORES[doTipo.length % CORES.length], acao: tipo === "passo" ? "pagina" : "whatsapp" })}>
          <Plus size={16} /> Novo {NOME_TIPO[tipo].um.toLowerCase()}
        </button>
      </div>
      <TextosAdmin />
      <EditarCartao c={editar} lista={lista || []} fechar={() => setEditar(null)} salvo={() => { setEditar(null); carregar(); }} />
    </>
  );
}

function EditarCartao({ c, lista, fechar, salvo }: { c: Partial<Cartao> | null; lista: Cartao[]; fechar: () => void; salvo: () => void }) {
  const [f, setF] = useState<Partial<Cartao>>({});
  const [enviando, setEnviando] = useState(false);
  const [icones, setIcones] = useState(false);
  useEffect(() => { setF(c || {}); setIcones(false); }, [c]);
  if (!c) return <Folha aberta={false} fechar={fechar} titulo=""><span /></Folha>;
  const tipo = (f.tipo || "passo") as TipoCartao;
  const set = (k: keyof Cartao) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const Icone = icone(f.icone);
  const previa = { ...f, fundo: f.fundo || null, cor: f.cor || null, foto_url: f.foto_url || null } as Cartao;

  async function foto(e: React.ChangeEvent<HTMLInputElement>) {
    const arq = e.target.files?.[0];
    e.target.value = "";
    if (!arq) return;
    if (!arq.type.startsWith("image/")) return toast("Escolha uma imagem.");
    setEnviando(true);
    try { setF({ ...f, foto_url: (await enviarMidia(arq, "posts/cartoes")).url }); }
    catch (x) { toast(msgErro(x)); }
    finally { setEnviando(false); }
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const titulo = f.titulo?.trim();
    if (!titulo) return toast("Dê um título.");
    let destino = f.destino?.trim() || null;
    if (f.acao === "link" && destino && !/^https?:\/\//.test(destino)) destino = `https://${destino}`;
    if ((f.acao === "pagina" || f.acao === "whatsapp" || f.acao === "link") && !destino) return toast("Preencha para onde o cartão leva.");
    let slug = f.slug;
    if (!slug) {
      const base = semAcento(titulo).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "item";
      slug = base; let n = 2;
      while (lista.some((x) => x.tipo === tipo && x.slug === slug)) slug = `${base}-${n++}`;
    }
    const dados = {
      tipo, slug, titulo, sub: f.sub?.trim() || null, texto: f.texto?.trim() || null, icone: f.icone || "Heart",
      cor: f.cor || null, fundo: f.fundo || null, foto_url: f.foto_url || null,
      acao: f.acao || "nenhuma", destino: f.acao === "nenhuma" ? null : destino, doar: f.doar || null,
      lider: f.lider?.trim() || null, ativo: f.ativo ?? true,
    };
    const { error } = f.id
      ? await sb().from("cartoes").update(dados).eq("id", f.id)
      : await sb().from("cartoes").insert({ ...dados, ordem: lista.filter((x) => x.tipo === tipo).length });
    if (error) return toast(msgErro(error));
    toast("Salvo");
    salvo();
  }

  return (
    <Folha aberta={!!c} fechar={fechar} titulo={f.id ? `Editar ${NOME_TIPO[tipo].um.toLowerCase()}` : `Novo ${NOME_TIPO[tipo].um.toLowerCase()}`}>
      <form className="form" onSubmit={salvar}>
        <div className={tipo === "passo" ? "cartao-passo" : "cartao-passo largo"} style={{ ...fundoDe(previa), margin: "0 auto" }}>
          {f.foto_url ? <span /> : <Icone size={30} strokeWidth={1.6} aria-hidden />}
          <b>{f.titulo || "Título"}</b>
          {f.sub && <span>{f.sub}</span>}
        </div>
        <Campo rotulo="Título"><input value={f.titulo || ""} onChange={set("titulo")} maxLength={60} required /></Campo>
        <Campo rotulo={tipo === "passo" ? "Frase curta" : "Subtítulo"}><input value={f.sub || ""} onChange={set("sub")} maxLength={140} /></Campo>
        {tipo !== "passo" && <Campo rotulo="Texto (aparece no Participe)"><textarea value={f.texto || ""} onChange={set("texto")} maxLength={2000} /></Campo>}
        {tipo !== "passo" && <Campo rotulo="Responsável (opcional)"><input value={f.lider || ""} onChange={set("lider")} maxLength={80} placeholder="Ex.: Pra. Ana Souza" /></Campo>}

        <div>
          <span className="peq"><b>Cor</b></span>
          <div className="linha" style={{ gap: 6, flexWrap: "wrap", marginTop: 6 }}>
            {CORES.map((cor) => (
              <button key={cor} type="button" aria-label={cor} onClick={() => setF({ ...f, cor, fundo: degrade(cor) })}
                style={{ width: 32, height: 32, borderRadius: 10, border: f.cor === cor ? "3px solid var(--ink)" : "1px solid var(--linha)", background: cor, cursor: "pointer" }} />
            ))}
            <input type="color" value={f.cor || "#cf5419"} onChange={(e) => setF({ ...f, cor: e.target.value, fundo: degrade(e.target.value) })} style={{ width: 40, height: 32, padding: 0, border: 0, background: "none" }} aria-label="Outra cor" />
          </div>
        </div>
        <div>
          <span className="peq"><b>Ícone</b></span>
          <div className="linha" style={{ gap: 8, marginTop: 6 }}>
            <span style={{ ...fundoDe({ ...previa, foto_url: null }), width: 44, height: 44, borderRadius: 12, display: "grid", placeItems: "center", color: "#fff" }}><Icone size={22} /></span>
            <button type="button" className="btn sec peq" onClick={() => setIcones(!icones)}>{icones ? "Fechar" : "Trocar ícone"}</button>
          </div>
          {icones && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(64px, 1fr))", gap: 6, marginTop: 8 }}>
              {Object.entries(ICONES).map(([k, { Icone: I, nome }]) => (
                <button key={k} type="button" onClick={() => { setF({ ...f, icone: k }); setIcones(false); }} title={nome}
                  className="card" style={{ padding: 8, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, cursor: "pointer", outline: f.icone === k ? "2px solid var(--primaria)" : "none" }}>
                  <I size={20} /><span style={{ fontSize: 10 }}>{nome}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="linha" style={{ gap: 8, flexWrap: "wrap" }}>
          <label className="btn sec peq" style={{ cursor: "pointer" }}>
            {enviando ? "Enviando…" : f.foto_url ? "Trocar foto" : "Usar uma foto no lugar da cor"}
            <input type="file" accept="image/*" hidden onChange={foto} />
          </label>
          {f.foto_url && <button type="button" className="btn sec peq" onClick={() => setF({ ...f, foto_url: null })}>Tirar a foto</button>}
        </div>

        <Campo rotulo="Ao tocar">
          <select value={f.acao || "nenhuma"} onChange={(e) => setF({ ...f, acao: e.target.value as Cartao["acao"], destino: "" })}>
            <option value="pagina">Abrir uma página do app</option>
            <option value="whatsapp">Mandar mensagem no WhatsApp da igreja</option>
            <option value="link">Abrir um site</option>
            <option value="nenhuma">Nada</option>
          </select>
        </Campo>
        {f.acao === "pagina" && (
          <Campo rotulo="Página">
            <select value={f.destino || ""} onChange={set("destino")}>
              <option value="">Escolha…</option>
              {PAGINAS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
              {f.destino && !PAGINAS.some(([v]) => v === f.destino) && <option value={f.destino}>{f.destino}</option>}
            </select>
          </Campo>
        )}
        {f.acao === "whatsapp" && <Campo rotulo="Mensagem que já vem escrita"><input value={f.destino || ""} onChange={set("destino")} maxLength={500} placeholder="Olá! Quero participar…" /></Campo>}
        {f.acao === "link" && <Campo rotulo="Endereço do site"><input value={f.destino || ""} onChange={set("destino")} maxLength={500} placeholder="https://…" /></Campo>}
        {tipo !== "passo" && (
          <Campo rotulo={tipo === "projeto" ? "Botão Doar leva para" : "Botão Doar"}>
            <select value={f.doar || ""} onChange={set("doar")}>
              {DOAR.map(([v, n]) => <option key={v} value={v}>{v === "" && tipo === "projeto" ? "Doar (escolha livre)" : n}</option>)}
            </select>
          </Campo>
        )}
        <label className="linha" style={{ gap: 8 }}><input type="checkbox" checked={f.ativo ?? true} onChange={(e) => setF({ ...f, ativo: e.target.checked })} /> Mostrar no app</label>
        <button className="btn bloco" disabled={enviando}>Salvar</button>
      </form>
    </Folha>
  );
}

function TextosAdmin() {
  const { config, recarregar } = useAuth();
  const [t, setT] = useState<TextosParticipe>(PARTICIPE_PADRAO);
  const [salvando, setSalvando] = useState(false);
  useEffect(() => { if (config) setT({ ...PARTICIPE_PADRAO, ...(config.participe || {}) }); }, [config]);
  const set = (k: keyof TextosParticipe) => (e: React.ChangeEvent<HTMLInputElement>) => setT({ ...t, [k]: e.target.value });
  async function salvar() {
    setSalvando(true);
    const { error } = await sb().from("config").update({ participe: t, atualizado_em: new Date().toISOString() }).eq("id", 1);
    setSalvando(false);
    if (error) return toast(msgErro(error));
    await recarregar();
    toast("Textos salvos");
  }
  return (
    <div className="card form">
      <h3>Títulos da página Participe</h3>
      <p className="muted peq"><b>{"{igreja}"}</b> vira o nome curto da igreja.</p>
      <Campo rotulo="Frase do topo"><input value={t.sub} onChange={set("sub")} maxLength={120} /></Campo>
      <Campo rotulo="Título dos projetos"><input value={t.projetos_titulo} onChange={set("projetos_titulo")} maxLength={60} /></Campo>
      <Campo rotulo="Frase dos projetos"><input value={t.projetos_sub} onChange={set("projetos_sub")} maxLength={120} /></Campo>
      <Campo rotulo="Título dos ministérios"><input value={t.ministerios_titulo} onChange={set("ministerios_titulo")} maxLength={60} /></Campo>
      <Campo rotulo="Frase dos ministérios"><input value={t.ministerios_sub} onChange={set("ministerios_sub")} maxLength={120} /></Campo>
      <button type="button" className="btn bloco" onClick={salvar} disabled={salvando}>{salvando ? "Salvando…" : "Salvar títulos"}</button>
    </div>
  );
}
