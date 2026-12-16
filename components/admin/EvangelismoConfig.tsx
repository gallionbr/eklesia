"use client";
// Painel → Evangelismo → Página do evangelismo: textos, mapa, convite, PDF, setores e "Como funciona".
import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { sb, msgErro } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { enviarImagemOriginal, enviarPdf } from "@/lib/midia";
import { EV_PADRAO, MAPA, evCfg, fatiaRaio, meio, ponto, type EvCfg, type Setor } from "@/lib/evangelismo";
import { Campo, toast } from "@/components/ui";

const CORES = ["#c8102e", "#e07b00", "#1f6fd1", "#0e8f6e", "#7a3fc4", "#b5368f", "#0f766e", "#a16207", "#1e3a8a", "#be123c", "#4d7c0f", "#6b21a8"];
const linhas = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean);

export default function EvangelismoConfig() {
  const { config, recarregar } = useAuth();
  const [aberto, setAberto] = useState(false);
  const [e, setE] = useState<EvCfg | null>(null);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [setorAberto, setSetorAberto] = useState<number | null>(null);
  useEffect(() => { if (config) setE(evCfg(config)); }, [config]);
  if (!e) return null;

  const set = (k: keyof EvCfg) => (ev: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setE({ ...e, [k]: ev.target.value });
  const mudarSetor = (i: number, p: Partial<Setor>) => setE({ ...e, setores: e.setores.map((x, k) => (k === i ? { ...x, ...p } : x)) });

  async function arquivo(k: "mapa_url" | "convite_url" | "pdf_url", ev: React.ChangeEvent<HTMLInputElement>) {
    const f = ev.target.files?.[0];
    ev.target.value = "";
    if (!f) return;
    setEnviando(k);
    try {
      const url = k === "pdf_url" ? await enviarPdf(f, "posts/evangelismo") : (await enviarImagemOriginal(f, "posts/evangelismo")).url;
      setE({ ...e!, [k]: url });
      toast("Arquivo enviado. Toque em Salvar para aplicar.");
    } catch (x) { toast(msgErro(x)); }
    finally { setEnviando(null); }
  }

  function novoSetor() {
    if (e!.setores.length >= 12) return toast("No máximo 12 setores.");
    const usados = new Set(e!.setores.map((x) => x.n));
    let n = 1; while (usados.has(n)) n++;
    const s: Setor = { n, nome: `Setor ${n}`, sub: "", a: [0, 60], cor: CORES[(n - 1) % CORES.length], ref: [], ruas: [], nota: "" };
    setE({ ...e!, setores: [...e!.setores, s].sort((a, b) => a.n - b.n) });
    setSetorAberto(n);
  }
  function dividir() {
    const k = e!.setores.length;
    if (!k) return;
    const passo = 360 / k, ini = -passo / 2;
    setE({ ...e!, setores: e!.setores.map((x, i) => ({ ...x, a: [Math.round((ini + i * passo + 360) % 360), Math.round((ini + (i + 1) * passo + 360) % 360)] as [number, number] })) });
    toast("Ângulos divididos igualmente, começando pelo norte.");
  }

  async function salvar() {
    if (!e!.setores.length) return toast("Deixe pelo menos um setor.");
    setSalvando(true);
    const { error } = await sb().from("config").update({ evangelismo: e, atualizado_em: new Date().toISOString() }).eq("id", 1);
    setSalvando(false);
    if (error) return toast(msgErro(error));
    await recarregar();
    toast("Página do evangelismo salva");
  }

  const raio = (MAPA.centro * e.raio_pct) / 100;
  return (
    <section className="card form">
      <button type="button" className="linha" style={{ justifyContent: "space-between", background: "none", border: 0, padding: 0, color: "inherit", cursor: "pointer" }} onClick={() => setAberto(!aberto)}>
        <h2 style={{ fontSize: 16 }}>Página do evangelismo</h2>
        {aberto ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>
      {!aberto ? <p className="muted peq">Textos, mapa, convite, PDF, setores e “Como funciona” da página /evangelismo. Toque para editar.</p> : (
        <>
          <Campo rotulo="Título ({igreja} vira o nome)"><input value={e.titulo} onChange={set("titulo")} maxLength={60} /></Campo>
          <Campo rotulo="Frase abaixo do título"><input value={e.sub} onChange={set("sub")} maxLength={140} /></Campo>
          <Campo rotulo="Frase da área (aparece em cada setor)"><input value={e.raio_txt} onChange={set("raio_txt")} maxLength={60} placeholder="até 500 m da igreja" /></Campo>

          <h3>Mapa</h3>
          <div style={{ position: "relative", width: "100%", maxWidth: 360, aspectRatio: "1", margin: "0 auto", borderRadius: 12, overflow: "hidden" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={e.mapa_url} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
            <svg viewBox={`0 0 ${MAPA.lado} ${MAPA.lado}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
              {e.setores.map((x) => {
                const [lx, ly] = ponto(meio(x), raio * 0.8);
                return (
                  <g key={x.n}>
                    <path d={fatiaRaio(x, raio)} fill={x.cor} fillOpacity={0.15} stroke={x.cor} strokeWidth={4} />
                    <circle cx={lx} cy={ly} r={22} fill={x.cor} stroke="#fff" strokeWidth={2} />
                    <text x={lx} y={ly + 9} textAnchor="middle" fill="#fff" fontSize={26} fontWeight={800}>{x.n}</text>
                  </g>
                );
              })}
              <circle cx={MAPA.centro} cy={MAPA.centro} r={raio} fill="none" stroke="#c8102e" strokeWidth={4} />
            </svg>
          </div>
          <div className="linha" style={{ gap: 8, flexWrap: "wrap" }}>
            <label className="btn sec peq" style={{ cursor: "pointer" }}>{enviando === "mapa_url" ? "Enviando…" : "Trocar imagem do mapa"}<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(x) => arquivo("mapa_url", x)} /></label>
            {e.mapa_url !== EV_PADRAO.mapa_url && <button type="button" className="btn sec peq" onClick={() => setE({ ...e, mapa_url: EV_PADRAO.mapa_url })}>Usar o padrão</button>}
          </div>
          <p className="muted peq">Use uma imagem quadrada com a igreja exatamente no centro (por exemplo, captura do Google Maps).</p>
          <Campo rotulo={`Tamanho do círculo: ${e.raio_pct}% da imagem`}>
            <input type="range" min={20} max={100} step={0.5} value={e.raio_pct} onChange={(x) => setE({ ...e, raio_pct: Number(x.target.value) })} />
          </Campo>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <Campo rotulo="Latitude da igreja"><input inputMode="decimal" value={e.centro.lat} onChange={(x) => setE({ ...e, centro: { ...e.centro, lat: Number(x.target.value.replace(",", ".")) || 0 } })} /></Campo>
            <Campo rotulo="Longitude da igreja"><input inputMode="decimal" value={e.centro.lng} onChange={(x) => setE({ ...e, centro: { ...e.centro, lng: Number(x.target.value.replace(",", ".")) || 0 } })} /></Campo>
          </div>
          <p className="muted peq">Usadas no botão “Abrir no Google Maps” de cada setor. No Google Maps, toque e segure na igreja para ver os números.</p>

          <div className="linha" style={{ justifyContent: "space-between" }}>
            <h3>Setores ({e.setores.length})</h3>
            <div className="linha" style={{ gap: 6 }}>
              <button type="button" className="btn sec peq" onClick={dividir}>Dividir igualmente</button>
              <button type="button" className="btn sec peq" onClick={novoSetor}><Plus size={14} /> Setor</button>
            </div>
          </div>
          <p className="muted peq">Os ângulos contam em graus a partir do norte, no sentido do relógio (90 = leste, 180 = sul, 270 = oeste). O setor 0 · Outro é fixo.</p>
          {e.setores.map((x, i) => (
            <div key={x.n} className="card" style={{ padding: 10, display: "flex", flexDirection: "column", gap: 8, borderLeft: `5px solid ${x.cor}` }}>
              <button type="button" className="linha" style={{ justifyContent: "space-between", background: "none", border: 0, padding: 0, color: "inherit", cursor: "pointer" }} onClick={() => setSetorAberto(setorAberto === x.n ? null : x.n)}>
                <b>{x.n} · {x.nome}</b>
                <span className="muted peq">{x.a[0]}° → {x.a[1]}° · {x.ruas.length} ruas {setorAberto === x.n ? "▴" : "▾"}</span>
              </button>
              {setorAberto === x.n && (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    <Campo rotulo="Nome"><input value={x.nome} maxLength={30} onChange={(v) => mudarSetor(i, { nome: v.target.value })} /></Campo>
                    <Campo rotulo="Frase curta"><input value={x.sub} maxLength={60} onChange={(v) => mudarSetor(i, { sub: v.target.value })} /></Campo>
                    <Campo rotulo="Começa em (°)"><input type="number" min={0} max={359} value={x.a[0]} onChange={(v) => mudarSetor(i, { a: [((Number(v.target.value) % 360) + 360) % 360, x.a[1]] })} /></Campo>
                    <Campo rotulo="Termina em (°)"><input type="number" min={0} max={359} value={x.a[1]} onChange={(v) => mudarSetor(i, { a: [x.a[0], ((Number(v.target.value) % 360) + 360) % 360] })} /></Campo>
                  </div>
                  <div className="linha" style={{ gap: 6, flexWrap: "wrap" }}>
                    {CORES.map((c) => <button key={c} type="button" aria-label={c} onClick={() => mudarSetor(i, { cor: c })} style={{ width: 26, height: 26, borderRadius: 8, background: c, border: x.cor === c ? "3px solid var(--ink)" : "1px solid var(--linha)", cursor: "pointer" }} />)}
                  </div>
                  <Campo rotulo="Ruas (uma por linha)"><textarea key={`r${x.n}`} defaultValue={x.ruas.join("\n")} onBlur={(v) => mudarSetor(i, { ruas: linhas(v.target.value) })} /></Campo>
                  <Campo rotulo="Referências (uma por linha)"><textarea key={`f${x.n}`} defaultValue={x.ref.join("\n")} onBlur={(v) => mudarSetor(i, { ref: linhas(v.target.value) })} style={{ minHeight: 64 }} /></Campo>
                  <Campo rotulo="Observação"><textarea value={x.nota} maxLength={400} onChange={(v) => mudarSetor(i, { nota: v.target.value })} style={{ minHeight: 64 }} /></Campo>
                  <button type="button" className="btn sec peq" style={{ alignSelf: "flex-start" }} onClick={() => { if (confirm(`Tirar o setor ${x.n}? As fichas já feitas nele continuam salvas.`)) setE({ ...e, setores: e.setores.filter((_, k) => k !== i) }); }}><Trash2 size={14} /> Tirar setor</button>
                </>
              )}
            </div>
          ))}

          <h3>Convite</h3>
          <div className="linha" style={{ gap: 10, alignItems: "flex-start" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={e.convite_url} alt="" style={{ width: 90, borderRadius: 10, flex: "none" }} />
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label className="btn sec peq" style={{ cursor: "pointer" }}>{enviando === "convite_url" ? "Enviando…" : "Trocar imagem do convite"}<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(x) => arquivo("convite_url", x)} /></label>
              <label className="btn sec peq" style={{ cursor: "pointer" }}>{enviando === "pdf_url" ? "Enviando…" : e.pdf_url ? "Trocar PDF para imprimir" : "Enviar PDF para imprimir"}<input type="file" accept="application/pdf" hidden onChange={(x) => arquivo("pdf_url", x)} /></label>
              {e.pdf_url && <button type="button" className="btn sec peq" onClick={() => setE({ ...e, pdf_url: "" })}>Tirar o botão do PDF</button>}
            </div>
          </div>
          <Campo rotulo="Mensagem do WhatsApp">
            <textarea value={e.mensagem} onChange={set("mensagem")} maxLength={800} />
          </Campo>
          <p className="muted peq"><b>{"{, nome}"}</b> vira “, Maria” (ou some, se não houver nome) · <b>{"{nome}"}</b> o primeiro nome · <b>{"{igreja}"}</b> o nome da igreja.</p>

          <div className="linha" style={{ justifyContent: "space-between" }}>
            <h3>Como funciona</h3>
            <button type="button" className="btn sec peq" onClick={() => setE({ ...e, como_funciona: [...e.como_funciona, { titulo: "Novo item", texto: "" }] })}><Plus size={14} /> Item</button>
          </div>
          {e.como_funciona.map((p, i) => (
            <div key={i} className="card" style={{ padding: 10, display: "flex", flexDirection: "column", gap: 6 }}>
              <div className="linha" style={{ gap: 6 }}>
                <input className="cresce solto" style={{ minWidth: 0 }} value={p.titulo} maxLength={40} onChange={(v) => setE({ ...e, como_funciona: e.como_funciona.map((q, k) => (k === i ? { ...q, titulo: v.target.value } : q)) })} />
                <button type="button" className="btn sec peq" aria-label="Apagar" onClick={() => setE({ ...e, como_funciona: e.como_funciona.filter((_, k) => k !== i) })}><Trash2 size={14} /></button>
              </div>
              <textarea className="solto" style={{ minHeight: 70 }} value={p.texto} maxLength={500} onChange={(v) => setE({ ...e, como_funciona: e.como_funciona.map((q, k) => (k === i ? { ...q, texto: v.target.value } : q)) })} />
            </div>
          ))}
          <Campo rotulo="Rodapé da página"><input value={e.rodape} onChange={set("rodape")} maxLength={200} /></Campo>

          <div className="linha" style={{ gap: 8 }}>
            <button type="button" className="btn bloco" onClick={salvar} disabled={salvando}>{salvando ? "Salvando…" : "Salvar página do evangelismo"}</button>
            <button type="button" className="btn sec" onClick={() => { if (confirm("Voltar tudo ao padrão?")) setE(EV_PADRAO); }}>Padrão</button>
          </div>
        </>
      )}
    </section>
  );
}
