"use client";
// Painel → Doações → Tela Doar: nomes, frases, ordem e o que aparece. O caminho do dinheiro
// (split, subcontas, repasses) continua em "Subcontas" e "Repasses", logo abaixo.
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, RotateCcw } from "lucide-react";
import { sb, msgErro } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { DOACOES_PADRAO, PROPOSITOS, doacoesCfg, ehContaPropria, type DoacoesCfg, type TipoDoacaoCfg } from "@/lib/doacoes";
import { Campo, Carregando, toast } from "@/components/ui";

export default function TelaDoar() {
  const { config, recarregar } = useAuth();
  const [d, setD] = useState<DoacoesCfg | null>(null);
  const [comConta, setComConta] = useState<string[] | null>(null);
  const [salvando, setSalvando] = useState(false);
  useEffect(() => { if (config) setD(doacoesCfg(config)); }, [config]);
  useEffect(() => { sb().rpc("tipos_com_split").then(({ data }) => setComConta((data as string[]) || [])); }, []);
  if (!d) return <Carregando />;

  const mudar = (i: number, p: Partial<TipoDoacaoCfg>) => setD({ ...d, tipos: d.tipos.map((t, k) => (k === i ? { ...t, ...p } : t)) });
  const mover = (i: number, dir: number) => {
    const j = i + dir;
    if (j < 0 || j >= d.tipos.length) return;
    const n = [...d.tipos];
    [n[i], n[j]] = [n[j], n[i]];
    setD({ ...d, tipos: n });
  };
  const semConta = (id: string) => ehContaPropria(id) && comConta !== null && !comConta.includes(id);

  async function salvar() {
    if (!d!.tipos.some((t) => t.visivel && !semConta(t.id))) return toast("Deixe pelo menos um tipo de doação visível.");
    const limpo: DoacoesCfg = { ...d!, tipos: d!.tipos.map((t) => ({ ...t, nome: t.nome.trim() || PROPOSITOS.find((p) => p.id === t.id)!.nome, sub: t.sub.trim() })) };
    setSalvando(true);
    const { error } = await sb().from("config").update({ doacoes: limpo, atualizado_em: new Date().toISOString() }).eq("id", 1);
    setSalvando(false);
    if (error) return toast(msgErro(error));
    await recarregar();
    toast("Tela Doar salva");
  }

  return (
    <section className="card form">
      <h2 style={{ fontSize: 16 }}>Tela Doar</h2>
      <p className="muted peq">Nomes, frases, ordem e o que aparece. Isso não muda para onde o dinheiro vai: contas e repasses ficam em Subcontas e Repasses, abaixo.</p>
      <Campo rotulo="Frase do topo"><input value={d.sub} onChange={(e) => setD({ ...d, sub: e.target.value })} maxLength={140} /></Campo>
      <ul style={{ display: "flex", flexDirection: "column", gap: 8, listStyle: "none", padding: 0, margin: 0 }}>
        {d.tipos.map((t, i) => (
          <li key={t.id} className="card" style={{ padding: 10, display: "flex", flexDirection: "column", gap: 6, opacity: t.visivel ? 1 : 0.55 }}>
            <div className="linha" style={{ gap: 6 }}>
              <input className="cresce solto" style={{ minWidth: 0 }} value={t.nome} maxLength={40} onChange={(e) => mudar(i, { nome: e.target.value })} aria-label="Nome" />
              <button type="button" className="btn sec peq" aria-label="Subir" disabled={i === 0} onClick={() => mover(i, -1)}><ArrowUp size={14} /></button>
              <button type="button" className="btn sec peq" aria-label="Descer" disabled={i === d.tipos.length - 1} onClick={() => mover(i, 1)}><ArrowDown size={14} /></button>
              <button type="button" className="btn sec peq" aria-label={t.visivel ? "Esconder" : "Mostrar"} onClick={() => mudar(i, { visivel: !t.visivel })}>{t.visivel ? <Eye size={14} /> : <EyeOff size={14} />}</button>
            </div>
            <input className="solto" value={t.sub} maxLength={140} onChange={(e) => mudar(i, { sub: e.target.value })} aria-label="Frase" placeholder="Frase (opcional)" />
            <span className="muted peq">
              {ehContaPropria(t.id) ? "Conta própria" : "Conta da igreja"}
              {!t.visivel ? " · escondido" : semConta(t.id) ? " · sem subconta nem chave Pix: não aparece até cadastrar" : ""}
              {d.padrao === t.id ? " · já vem escolhido" : ""}
            </span>
          </li>
        ))}
      </ul>
      <Campo rotulo="Já vem escolhido ao abrir">
        <select value={d.padrao} onChange={(e) => setD({ ...d, padrao: e.target.value as DoacoesCfg["padrao"] })}>
          {d.tipos.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
        </select>
      </Campo>
      <Campo rotulo="Versículo no fim da tela (opcional)"><textarea value={d.versiculo} onChange={(e) => setD({ ...d, versiculo: e.target.value })} maxLength={400} /></Campo>
      <label className="linha" style={{ gap: 8 }}><input type="checkbox" checked={d.exterior} onChange={(e) => setD({ ...d, exterior: e.target.checked })} /> Mostrar “I&apos;m a foreigner” (doação pelo PayPal)</label>
      <div className="linha" style={{ gap: 8 }}>
        <button type="button" className="btn bloco" onClick={salvar} disabled={salvando}>{salvando ? "Salvando…" : "Salvar tela Doar"}</button>
        <button type="button" className="btn sec" aria-label="Voltar ao padrão" title="Voltar ao padrão" onClick={() => { if (confirm("Voltar nomes, frases e ordem ao padrão?")) setD(DOACOES_PADRAO); }}><RotateCcw size={16} /></button>
      </div>
    </section>
  );
}
