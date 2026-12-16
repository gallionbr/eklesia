"use client";
// Fichas do evangelismo de casa em casa: a liderança acompanha as casas visitadas, os pedidos de oração e os retornos.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, MessageCircle, Trash2 } from "lucide-react";
import { sb, msgErro } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { dataHora } from "@/lib/format";
import { baixarCSV } from "@/lib/planilha";
import { opcoesSetor, setorDe, linkConvite, evCfg, type Ficha } from "@/lib/evangelismo";
import { Carregando, Vazio, toast } from "@/components/ui";
import { nomeCurto } from "@/lib/igreja";

const STATUS: Record<Ficha["status"], string> = { novo: "Novo", agendado: "Visita agendada", retorno_feito: "Retorno feito", nao_voltar: "Não voltar" };

export default function EvangelismoAdmin() {
  const { isAdmin, config } = useAuth();
  const setores = evCfg(config).setores;
  const [fichas, setFichas] = useState<Ficha[] | null>(null);
  const [setor, setSetor] = useState(-1);   // -1 = todos; 0 = Outro
  const [status, setStatus] = useState<"" | Ficha["status"]>("");

  const carregar = useCallback(async () => {
    const { data, error } = await sb().from("evangelismo_fichas")
      .select("id, criado_em, setor, trio, rua, quem, whatsapp, pedido, aceita_voltar, consentiu, convite_enviado, status, obs_lideranca")
      .order("criado_em", { ascending: false }).limit(1000);
    if (error) { toast(msgErro(error)); setFichas([]); return; }
    setFichas((data as Ficha[]) || []);
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  const lista = useMemo(() => (fichas || []).filter((f) => (setor < 0 || f.setor === setor) && (!status || f.status === status)), [fichas, setor, status]);

  async function mudar(f: Ficha, novo: Ficha["status"]) {
    const { error } = await sb().from("evangelismo_fichas").update({ status: novo }).eq("id", f.id);
    if (error) { toast(msgErro(error)); return; }
    setFichas((l) => (l || []).map((x) => (x.id === f.id ? { ...x, status: novo } : x)));
  }
  async function apagar(f: Ficha) {
    if (!window.confirm(`Apagar a ficha de ${f.rua}? Não dá para desfazer.`)) return;
    const { error } = await sb().from("evangelismo_fichas").delete().eq("id", f.id);
    if (error) { toast(msgErro(error)); return; }
    setFichas((l) => (l || []).filter((x) => x.id !== f.id));
  }
  function planilha() {
    baixarCSV(`fichas-evangelismo-${new Date().toLocaleDateString("sv-SE")}.csv`, [
      ["Data", "Setor", "Trio", "Rua e número", "Quem atendeu", "WhatsApp", "Pedido de oração", "Aceita voltar", "Convite enviado", "Situação"],
      ...lista.map((f) => [
        dataHora(f.criado_em), `${f.setor} ${setorDe(f.setor, setores).nome}`, f.trio || "", f.rua, f.quem || "", f.whatsapp || "",
        f.pedido || "", f.aceita_voltar == null ? "" : f.aceita_voltar ? "Sim" : "Não", f.convite_enviado ? "Sim" : "Não", STATUS[f.status],
      ]),
    ]);
  }

  if (!fichas) return <Carregando />;
  const total = fichas.length;
  const pedidos = fichas.filter((f) => f.pedido).length;
  const voltar = fichas.filter((f) => f.aceita_voltar && f.status === "novo").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
        {[[total, "casas visitadas"], [pedidos, "pedidos de oração"], [voltar, "aguardam retorno"]].map(([v, r]) => (
          <div key={r} className="card"><b style={{ fontFamily: "var(--serif)", fontSize: 28, color: "var(--primaria)" }}>{v}</b><p className="muted peq">{r}</p></div>
        ))}
      </div>
      <div className="linha" style={{ flexWrap: "wrap", gap: 8 }}>
        <select className="aba" value={setor} onChange={(e) => setSetor(Number(e.target.value))} aria-label="Setor">
          <option value={-1}>Todos os setores</option>
          {opcoesSetor(setores).map((x) => <option key={x.n} value={x.n}>{x.n === 0 ? "0 · Outro" : `Setor ${x.n} · ${x.nome}`}</option>)}
        </select>
        <select className="aba" value={status} onChange={(e) => setStatus(e.target.value as "" | Ficha["status"])} aria-label="Situação">
          <option value="">Todas as situações</option>
          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn sec peq" onClick={planilha} disabled={!lista.length}><Download size={16} />Planilha</button>
      </div>
      {!lista.length ? <Vazio>Nenhuma ficha {total ? "com esse filtro" : "ainda. As fichas preenchidas em eklesia.international/evangelismo aparecem aqui"}.</Vazio> : lista.map((f) => {
        const x = setorDe(f.setor, setores);
        const zap = f.whatsapp ? linkConvite(f.whatsapp, `Olá${f.quem ? `, ${f.quem.split(" ")[0]}` : ""}! Aqui é da ${nomeCurto(config)}, estivemos na sua casa. `) : "";
        return (
          <article key={f.id} className="card" style={{ borderLeft: `4px solid ${x?.cor || "var(--linha)"}`, display: "flex", flexDirection: "column", gap: 6 }}>
            <div className="linha" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
              <b>{f.rua}</b>
              <span className="muted peq">{dataHora(f.criado_em)} · {f.setor === 0 ? "Outro setor" : `Setor ${f.setor} ${x.nome}`}</span>
            </div>
            {(f.quem || f.whatsapp) && <p>{f.quem}{f.quem && f.whatsapp ? " · " : ""}{f.whatsapp && <span className="muted">({f.whatsapp.slice(0, 2)}) {f.whatsapp.slice(2)}</span>}</p>}
            {f.pedido && <p style={{ whiteSpace: "pre-wrap" }}><span className="muted peq">Pedido de oração: </span>{f.pedido}</p>}
            <div className="linha" style={{ flexWrap: "wrap", gap: 6 }}>
              {f.aceita_voltar != null && <span className={`selo ${f.aceita_voltar ? "verde" : "vermelho"}`}>{f.aceita_voltar ? "Aceita nova visita" : "Não quer nova visita"}</span>}
              {f.convite_enviado && <span className="selo azul">Convite enviado</span>}
              {f.trio && <span className="muted peq">Trio: {f.trio}</span>}
            </div>
            <div className="linha" style={{ flexWrap: "wrap", gap: 6 }}>
              <select className="aba" value={f.status} onChange={(e) => mudar(f, e.target.value as Ficha["status"])} aria-label="Situação">
                {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              {zap && <a className="btn sec peq" href={zap} target="_blank" rel="noreferrer"><MessageCircle size={16} />WhatsApp</a>}
              {isAdmin && <button className="btn perigo peq" onClick={() => apagar(f)} aria-label="Apagar ficha"><Trash2 size={16} /></button>}
            </div>
          </article>
        );
      })}
    </div>
  );
}
