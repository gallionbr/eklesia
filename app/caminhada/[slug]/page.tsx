"use client";
// Etapa da caminhada: descrição, aulas (com ✓ das feitas), situação da aprovação e certificado.
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Award, CheckCircle2, ChevronRight, Circle, Clock, Download, Lock, RotateCcw } from "lucide-react";
import { sb, msgErro } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { icone } from "@/lib/icones";
import { degrade, nomeCurto } from "@/lib/igreja";
import { agruparAulas, estadoEtapa } from "@/lib/caminhada";
import { avisarLideres, useCaminhada } from "@/lib/useCaminhada";
import { baixarCertificado } from "@/lib/certificado";
import { Carregando, Topo, Vazio, toast } from "@/components/ui";
import SoMembros from "@/components/SoMembros";

export default function EtapaPagina() {
  const { slug } = useParams<{ slug: string }>();
  const { perfil, config } = useAuth();
  const { d, recarregar, membro } = useCaminhada();
  const [ocupado, setOcupado] = useState(false);
  if (membro === false) return <SoMembros />;
  if (!d) return <main className="pagina"><Topo titulo="Caminhada" voltar /><Carregando /></main>;
  const e = d.etapas.find((x) => x.slug === slug);
  if (!e) return <main className="pagina"><Topo titulo="Caminhada" voltar /><Vazio>Etapa não encontrada.</Vazio></main>;
  const p = d.progresso[e.id];
  const est = estadoEtapa(p);
  const aulas = d.aulas.filter((a) => a.etapa_id === e.id);
  const feitas = aulas.filter((a) => d.feitas.has(a.id)).length;
  const I = icone(e.icone);
  const proxima = aulas.find((a) => !d.feitas.has(a.id));
  const grupos = agruparAulas(aulas, d.modulos.filter((m) => m.etapa_id === e.id)).filter((g) => g.aulas.length);
  const numero = (id: string) => aulas.findIndex((a) => a.id === id) + 1;

  async function reenviar() {
    setOcupado(true);
    const { error } = await sb().rpc("trilha_reenviar", { etapa: e!.id });
    setOcupado(false);
    if (error) return toast(msgErro(error));
    avisarLideres(e!.id);
    toast("Enviado de novo para aprovação.");
    recarregar();
  }

  return (
    <main className="pagina caminhada">
      <Topo titulo={e.titulo} voltar />
      <section className="cam-capa" style={{ background: degrade(e.cor) }}>
        <I size={40} strokeWidth={1.5} />
        <span className={`cam-chip ${est.tom}`}>{e.base ? "Obrigatório · " : ""}{est.rotulo}</span>
        {e.sub && <b>{e.sub}</b>}
        {aulas.length > 0 && <span className="cam-mini claro"><span className="cam-barra"><i style={{ width: `${Math.round((feitas / aulas.length) * 100)}%` }} /></span>{feitas}/{aulas.length} aulas</span>}
      </section>
      {e.descricao && <p className="quebra">{e.descricao}</p>}

      {!p ? (
        <section className="card cam-comecar"><Lock size={28} /><p>{d.nivel ? "Esta etapa abre quando você concluir as anteriores." : "Faça primeiro o teste de nível."}</p>
          {!d.nivel && <Link href="/caminhada/teste" className="btn bloco">Fazer o teste</Link>}</section>
      ) : (
        <>
          {p.status === "aguardando" && <section className="card cam-aviso espera"><Clock size={20} /><span>Você concluiu todas as aulas! Agora um líder vai aprovar esta etapa. Você recebe um aviso quando for aprovada.</span></section>}
          {p.status === "refazer" && (
            <section className="card cam-aviso aviso"><RotateCcw size={20} />
              <span className="cresce">{p.obs ? <>Do seu líder: <b>{p.obs}</b></> : "Seu líder pediu para revisar esta etapa."}</span>
              {feitas >= aulas.length && aulas.length > 0 && <button className="btn peq" disabled={ocupado} onClick={reenviar}>Enviar de novo</button>}
            </section>
          )}
          {p.status === "aprovada" && (
            <section className="card cam-aviso ok"><Award size={22} />
              <span className="cresce">Etapa concluída{p.decidida_em ? ` em ${new Date(p.decidida_em).toLocaleDateString("pt-BR")}` : ""}. Parabéns!</span>
              <button className="btn peq" onClick={() => baixarCertificado({ nome: perfil?.nome || "Membro", etapa: e.titulo, igreja: config?.nome_igreja || nomeCurto(config), data: new Date(p.decidida_em || Date.now()).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" }), cor: e.cor })}><Download size={16} /> Certificado</button>
            </section>
          )}
          {p.status === "opcional" && <section className="card cam-aviso"><span>Esta etapa vem antes da sugerida para você. Ela está aberta: faça se quiser revisar ou aprofundar.</span></section>}

          {!aulas.length ? <Vazio>As aulas desta etapa ainda estão sendo preparadas.</Vazio> : (
            grupos.map((g, gi) => {
              const feitasMod = g.aulas.filter((a) => d.feitas.has(a.id)).length;
              return (
                <section key={g.modulo?.id || "soltas"} className="cam-modulo">
                  {g.modulo && (
                    <header className="cam-modulo-topo">
                      <span className="cam-modulo-num" style={{ background: degrade(e.cor) }}>{gi + (grupos[0].modulo ? 1 : 0)}</span>
                      <span className="cresce">
                        <span className="muted peq">Módulo {gi + (grupos[0].modulo ? 1 : 0)} · {feitasMod}/{g.aulas.length} aula{g.aulas.length === 1 ? "" : "s"}{feitasMod === g.aulas.length ? " ✓" : ""}</span>
                        <b>{g.modulo.titulo}</b>
                        {g.modulo.descricao && <span className="muted peq quebra">{g.modulo.descricao}</span>}
                      </span>
                    </header>
                  )}
                  <ol className="cam-aulas">
                    {g.aulas.map((a) => {
                      const ok = d.feitas.has(a.id);
                      return (
                        <li key={a.id}>
                          <Link href={`/caminhada/aula/${a.id}`} className={`cam-aula ${a.id === proxima?.id ? "proxima" : ""}`}>
                            {ok ? <CheckCircle2 size={22} color={e.cor} /> : <Circle size={22} className="muted" />}
                            <span className="cresce"><span className="muted peq">Aula {numero(a.id)}{a.minutos ? ` · ${a.minutos} min` : ""}</span><b>{a.titulo}</b></span>
                            <ChevronRight size={18} aria-hidden />
                          </Link>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              );
            })
          )}
          {proxima && p.status !== "aguardando" && <Link href={`/caminhada/aula/${proxima.id}`} className="btn bloco">{feitas ? "Continuar" : "Começar"}: {proxima.titulo}</Link>}
        </>
      )}
    </main>
  );
}
