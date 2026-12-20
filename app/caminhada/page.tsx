"use client";
// Caminhada: o passo a passo de crescimento na igreja. Primeiro o teste de nível, depois
// "Conhecendo a igreja" (obrigatório) e então a etapa sugerida; as anteriores ficam abertas.
import Link from "next/link";
import { Award, CheckCircle2, ChevronRight, Clock, Lock, Sparkles, Target } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { icone } from "@/lib/icones";
import { degrade } from "@/lib/igreja";
import { NOME_NIVEL, estadoEtapa, patamar, pontos } from "@/lib/caminhada";
import { useCaminhada } from "@/lib/useCaminhada";
import { Carregando, Topo } from "@/components/ui";
import SoMembros from "@/components/SoMembros";
import { useResumoQuiz } from "@/lib/quiz";

export default function Caminhada() {
  const { config } = useAuth();
  const { d, membro } = useCaminhada();
  const { resumo } = useResumoQuiz();
  if (membro === false) return <SoMembros />;
  if (!d) return <main className="pagina"><Topo titulo="Sua caminhada" voltar /><Carregando /></main>;

  const aprovadas = d.etapas.filter((e) => d.progresso[e.id]?.status === "aprovada");
  const xp = pontos(d.feitas.size, aprovadas.length, !!d.nivel, resumo?.acertos || 0);
  const pt = patamar(xp);
  const intro = config?.trilha?.intro;
  const entrada = d.etapas.find((e) => e.id === d.nivel?.entrada_id);
  const base = d.etapas.filter((e) => e.base);
  const baseOk = base.every((e) => d.progresso[e.id]?.status === "aprovada");

  return (
    <main className="pagina caminhada">
      <Topo titulo="Sua caminhada" sub="Cursos passo a passo na fé e na igreja" voltar />

      <section className="cam-placar">
        <div>
          <span className="peq">Seus pontos</span>
          <b className="cam-xp">{xp} <small>XP</small></b>
          <span className="peq">{pt.nome}{pt.proximo ? ` · faltam ${pt.falta} para ${pt.proximo}` : ""}</span>
          <div className="cam-barra"><i style={{ width: `${pt.pct}%` }} /></div>
        </div>
        <div className="cam-medalhas" aria-label="Medalhas">
          {d.etapas.map((e) => {
            const I = icone(e.icone), ok = d.progresso[e.id]?.status === "aprovada";
            return <span key={e.id} title={e.titulo} className={ok ? "ok" : ""} style={ok ? { background: degrade(e.cor) } : undefined}><I size={16} /></span>;
          })}
        </div>
      </section>

      {!d.nivel ? (
        <section className="card cam-comecar">
          <Target size={34} />
          <h2>Primeiro passo: teste de nível</h2>
          <p>{intro || "Responda algumas perguntas sobre a Bíblia. Com o resultado, mostramos por onde você começa."}</p>
          <Link href="/caminhada/teste" className="btn bloco"><Sparkles size={18} /> Fazer o teste</Link>
        </section>
      ) : (
        <section className="card cam-nivel">
          <span className="peq">Seu nível no teste</span>
          <b>{NOME_NIVEL[d.nivel.nivel]} · {d.nivel.acertos} de {d.nivel.total} acertos</b>
          {entrada && <span className="peq">Sugestão para você: começar por <b>{entrada.titulo}</b>{base.length && !baseOk ? ", depois de concluir o primeiro curso." : "."}</span>}
        </section>
      )}

      <ol className="cam-trilha">
        {d.etapas.map((e) => {
          const p = d.progresso[e.id];
          const est = estadoEtapa(p);
          const I = icone(e.icone);
          const aulas = d.aulas.filter((a) => a.etapa_id === e.id);
          const feitas = aulas.filter((a) => d.feitas.has(a.id)).length;
          const aberta = !!p;
          const conteudo = (
            <>
              <span className="cam-no" style={{ background: aberta ? degrade(e.cor) : undefined }}>
                {est.tom === "ok" ? <CheckCircle2 size={24} /> : aberta ? <I size={22} /> : <Lock size={20} />}
              </span>
              <span className="cresce">
                <span className={`cam-chip ${est.tom}`}>
                  {est.tom === "espera" && <Clock size={12} />}{e.base ? "Obrigatório · " : ""}{est.rotulo}
                  {e.id === d.nivel?.entrada_id && est.tom !== "ok" ? " · sugerida" : ""}
                </span>
                <b>{e.titulo}</b>
                {e.sub && <span className="muted peq">{e.sub}</span>}
                {aberta && aulas.length > 0 && (
                  <span className="cam-mini"><span className="cam-barra"><i style={{ width: `${Math.round((feitas / aulas.length) * 100)}%`, background: e.cor }} /></span>{feitas}/{aulas.length} aulas</span>
                )}
                {p?.status === "refazer" && p.obs && <span className="cam-obs">Do seu líder: {p.obs}</span>}
              </span>
              {aberta && <ChevronRight size={20} aria-hidden />}
            </>
          );
          return (
            <li key={e.id} className={aberta ? "" : "fechada"}>
              {aberta ? <Link href={`/caminhada/${e.slug}`} className="cam-etapa">{conteudo}</Link> : <div className="cam-etapa">{conteudo}</div>}
            </li>
          );
        })}
      </ol>
      {aprovadas.length > 0 && <p className="muted peq" style={{ textAlign: "center" }}><Award size={14} /> Cada etapa concluída vale uma medalha e um certificado.</p>}
    </main>
  );
}
