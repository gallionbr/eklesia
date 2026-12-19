"use client";
// Aprovações da Caminhada (líderes e admins): quem concluiu as aulas de uma etapa e aguarda aprovação,
// e o progresso de todos. Aprovar libera a próxima etapa e avisa a pessoa no celular.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, RotateCcw, Search } from "lucide-react";
import { sb, msgErro } from "@/lib/supabase";
import { estadoEtapa, NOME_NIVEL, type Etapa, type StatusEtapa } from "@/lib/caminhada";
import Avatar from "@/components/Avatar";
import { Carregando, Folha, Vazio, toast } from "@/components/ui";

interface Linha { user_id: string; nome: string; avatar_url: string | null; etapa_id: string; status: StatusEtapa; enviada_em: string | null; decidida_em: string | null; obs: string | null; aulas_feitas: number; nivel: keyof typeof NOME_NIVEL | null }

async function avisarAluno(aluno: string, etapa: string) {
  const { data } = await sb().auth.getSession();
  fetch("/api/caminhada/avisar", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token || ""}` }, body: JSON.stringify({ etapa_id: etapa, aluno_id: aluno }) }).catch(() => {});
}

export default function Aprovacoes() {
  const [linhas, setLinhas] = useState<Linha[] | null>(null);
  const [etapas, setEtapas] = useState<Etapa[]>([]);
  const [totalAulas, setTotalAulas] = useState<Record<string, number>>({});
  const [busca, setBusca] = useState("");
  const [refazer, setRefazer] = useState<Linha | null>(null);
  const [obs, setObs] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    const [p, e, a] = await Promise.all([
      sb().rpc("trilha_painel"),
      sb().from("trilha_etapas").select("*").order("ordem"),
      sb().from("trilha_aulas").select("etapa_id").eq("ativo", true),
    ]);
    if (p.error) toast(msgErro(p.error));
    setLinhas((p.data as Linha[]) || []);
    setEtapas((e.data as Etapa[]) || []);
    const t: Record<string, number> = {};
    for (const x of (a.data as { etapa_id: string }[]) || []) t[x.etapa_id] = (t[x.etapa_id] || 0) + 1;
    setTotalAulas(t);
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  const nomeEtapa = (id: string) => etapas.find((e) => e.id === id)?.titulo || "Etapa";
  const pendentes = (linhas || []).filter((l) => l.status === "aguardando").sort((a, b) => (a.enviada_em || "").localeCompare(b.enviada_em || ""));
  const pessoas = useMemo(() => {
    const m = new Map<string, { nome: string; avatar_url: string | null; nivel: Linha["nivel"]; por: Record<string, Linha> }>();
    for (const l of linhas || []) {
      const x = m.get(l.user_id) || { nome: l.nome, avatar_url: l.avatar_url, nivel: l.nivel, por: {} };
      x.por[l.etapa_id] = l;
      m.set(l.user_id, x);
    }
    const q = busca.trim().toLowerCase();
    return [...m.entries()].filter(([, v]) => !q || (v.nome || "").toLowerCase().includes(q)).sort((a, b) => (a[1].nome || "").localeCompare(b[1].nome || ""));
  }, [linhas, busca]);

  async function decidir(l: Linha, aprovar: boolean, observacao?: string) {
    setOcupado(true);
    const { error } = await sb().rpc("trilha_decidir", { aluno: l.user_id, etapa: l.etapa_id, aprovar, observacao: observacao || null });
    setOcupado(false);
    if (error) return toast(msgErro(error));
    avisarAluno(l.user_id, l.etapa_id);
    toast(aprovar ? `${l.nome || "Membro"}: ${nomeEtapa(l.etapa_id)} aprovada` : "Pedido de revisão enviado");
    setRefazer(null); setObs("");
    carregar();
  }

  if (!linhas) return <Carregando />;
  return (
    <>
      <section className="card form">
        <h2 style={{ fontSize: 16 }}>Aguardando aprovação ({pendentes.length})</h2>
        {!pendentes.length ? <Vazio>Ninguém aguardando agora.</Vazio> : pendentes.map((l) => (
          <div key={l.user_id + l.etapa_id} className="card" style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
            <div className="linha" style={{ gap: 10 }}>
              <Avatar src={l.avatar_url} nome={l.nome} tam={40} />
              <span className="cresce"><b style={{ display: "block" }}>{l.nome || "Membro"}</b>
                <span className="muted peq">{nomeEtapa(l.etapa_id)} · {l.aulas_feitas}/{totalAulas[l.etapa_id] || 0} aulas{l.enviada_em ? ` · ${new Date(l.enviada_em).toLocaleDateString("pt-BR")}` : ""}</span></span>
            </div>
            <div className="linha" style={{ gap: 8 }}>
              <button className="btn cresce" disabled={ocupado} onClick={() => decidir(l, true)}><Check size={16} /> Aprovar</button>
              <button className="btn sec" disabled={ocupado} onClick={() => { setRefazer(l); setObs(""); }}><RotateCcw size={16} /> Pedir revisão</button>
            </div>
          </div>
        ))}
      </section>

      <section className="card form">
        <h2 style={{ fontSize: 16 }}>Progresso de todos ({pessoas.length})</h2>
        <label className="linha" style={{ gap: 8 }}><Search size={16} className="muted" /><input className="cresce solto" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar pelo nome" /></label>
        {!pessoas.length ? <Vazio>Ninguém começou a caminhada ainda.</Vazio> : pessoas.map(([id, v]) => (
          <div key={id} className="linha" style={{ gap: 10, alignItems: "flex-start", paddingTop: 8, borderTop: "1px solid var(--linha)" }}>
            <Avatar src={v.avatar_url} nome={v.nome} tam={34} />
            <span className="cresce" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <b>{v.nome || "Membro"} {v.nivel && <span className="muted peq">· {NOME_NIVEL[v.nivel]}</span>}</b>
              <span className="linha" style={{ gap: 4, flexWrap: "wrap" }}>
                {etapas.filter((e) => e.ativo).map((e) => {
                  const l = v.por[e.id]; const est = estadoEtapa(l);
                  return <span key={e.id} className={`cam-chip ${est.tom}`} title={`${e.titulo}: ${est.rotulo}`}>{e.titulo}: {est.rotulo}{l && totalAulas[e.id] ? ` (${l.aulas_feitas}/${totalAulas[e.id]})` : ""}</span>;
                })}
              </span>
            </span>
          </div>
        ))}
      </section>

      <Folha aberta={!!refazer} fechar={() => setRefazer(null)} titulo="Pedir revisão">
        <div className="form">
          <p>{refazer?.nome}, {refazer && nomeEtapa(refazer.etapa_id)}. Escreva o que a pessoa deve revisar; ela recebe um aviso no celular.</p>
          <textarea value={obs} onChange={(e) => setObs(e.target.value)} maxLength={600} placeholder="Ex.: Reveja a aula 3 e converse com seu líder de PG." />
          <button className="btn bloco" disabled={ocupado || !obs.trim()} onClick={() => refazer && decidir(refazer, false, obs)}>Enviar</button>
        </div>
      </Folha>
    </>
  );
}
