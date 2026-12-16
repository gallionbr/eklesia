"use client";
// Painel → Textos: menu de baixo (páginas, nomes e ordem) e títulos/frases das páginas.
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Trash2, Plus, RotateCcw } from "lucide-react";
import { sb, msgErro } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { NAV_PADRAO, PAGINAS_NAV, ROTULO_TEXTO, TEXTOS_PADRAO, navDe, type ChaveTexto, type ItemNav } from "@/lib/textos";
import { Campo, toast } from "@/components/ui";

export default function TextosAdmin() {
  const { config, recarregar } = useAuth();
  const [nav, setNav] = useState<ItemNav[]>(NAV_PADRAO);
  const [pag, setPag] = useState<Partial<Record<ChaveTexto, string>>>({});
  const [salvando, setSalvando] = useState(false);
  useEffect(() => {
    if (!config) return;
    setNav(navDe(config));
    setPag({ ...TEXTOS_PADRAO, ...(config.textos?.paginas || {}) });
  }, [config]);

  const mover = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= nav.length) return;
    const n = [...nav]; [n[i], n[j]] = [n[j], n[i]]; setNav(n);
  };
  const livres = Object.keys(PAGINAS_NAV).filter((h) => !nav.some((x) => x.href === h));

  async function salvar() {
    if (nav.length < 2) return toast("Deixe pelo menos 2 itens no menu.");
    if (!nav.some((x) => x.href === "/inicio")) return toast("O Início precisa ficar no menu.");
    const paginas = Object.fromEntries(Object.entries(pag).filter(([k, v]) => (v || "").trim() !== TEXTOS_PADRAO[k as ChaveTexto]).map(([k, v]) => [k, (v || "").trim()]));
    setSalvando(true);
    const { error } = await sb().from("config").update({ textos: { nav, paginas }, atualizado_em: new Date().toISOString() }).eq("id", 1);
    setSalvando(false);
    if (error) return toast(msgErro(error));
    await recarregar();
    toast("Textos salvos");
  }

  return (
    <>
      <section className="card form">
        <h2 style={{ fontSize: 16 }}>Menu de baixo</h2>
        <p className="muted peq">Até 5 botões. Escolha a página, o nome e a ordem. O Início é obrigatório.</p>
        <ul style={{ display: "flex", flexDirection: "column", gap: 8, listStyle: "none", padding: 0, margin: 0 }}>
          {nav.map((x, i) => {
            const { Icone } = PAGINAS_NAV[x.href];
            return (
              <li key={x.href} className="linha" style={{ gap: 6 }}>
                <span style={{ width: 36, display: "grid", placeItems: "center" }}><Icone size={20} /></span>
                <input className="cresce solto" style={{ minWidth: 0 }} value={x.rotulo} maxLength={12} aria-label="Nome no menu"
                  onChange={(e) => setNav(nav.map((y, k) => (k === i ? { ...y, rotulo: e.target.value } : y)))} />
                <button type="button" className="btn sec peq" aria-label="Subir" disabled={i === 0} onClick={() => mover(i, -1)}><ArrowUp size={14} /></button>
                <button type="button" className="btn sec peq" aria-label="Descer" disabled={i === nav.length - 1} onClick={() => mover(i, 1)}><ArrowDown size={14} /></button>
                <button type="button" className="btn sec peq" aria-label="Tirar" disabled={x.href === "/inicio"} onClick={() => setNav(nav.filter((_, k) => k !== i))}><Trash2 size={14} /></button>
              </li>
            );
          })}
        </ul>
        {nav.length < 5 && livres.length > 0 && (
          <div className="linha" style={{ gap: 6, flexWrap: "wrap" }}>
            {livres.map((h) => (
              <button key={h} type="button" className="btn sec peq" onClick={() => setNav([...nav, { href: h, rotulo: PAGINAS_NAV[h].rotulo }])}><Plus size={14} /> {PAGINAS_NAV[h].rotulo}</button>
            ))}
          </div>
        )}
        <button type="button" className="btn sec peq" style={{ alignSelf: "flex-start" }} onClick={() => setNav(NAV_PADRAO)}><RotateCcw size={14} /> Menu padrão</button>
      </section>

      <section className="card form">
        <h2 style={{ fontSize: 16 }}>Títulos e frases das páginas</h2>
        <p className="muted peq"><b>{"{igreja}"}</b> vira o nome curto da igreja; <b>{"{nome}"}</b>, o primeiro nome de quem entrou. Frases vazias somem da página; títulos vazios voltam ao padrão.</p>
        {(Object.keys(TEXTOS_PADRAO) as ChaveTexto[]).map((k) => (
          <Campo key={k} rotulo={ROTULO_TEXTO[k]}>
            {k === "convite.texto"
              ? <textarea value={pag[k] ?? ""} maxLength={300} onChange={(e) => setPag({ ...pag, [k]: e.target.value })} style={{ minHeight: 70 }} />
              : <input value={pag[k] ?? ""} maxLength={k.endsWith(".titulo") ? 30 : 120} onChange={(e) => setPag({ ...pag, [k]: e.target.value })} />}
          </Campo>
        ))}
        <button type="button" className="btn sec peq" style={{ alignSelf: "flex-start" }} onClick={() => { if (confirm("Voltar todos os títulos e frases ao padrão?")) setPag({ ...TEXTOS_PADRAO }); }}><RotateCcw size={14} /> Textos padrão</button>
      </section>

      <button type="button" className="btn bloco" onClick={salvar} disabled={salvando}>{salvando ? "Salvando…" : "Salvar menu e textos"}</button>
    </>
  );
}
