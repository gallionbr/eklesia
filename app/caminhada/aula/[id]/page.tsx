"use client";
// Aula: vídeo do YouTube, texto e PDF; "Concluir aula" vale XP e, na última, manda a etapa para aprovação.
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckCircle2, FileText, Sparkles } from "lucide-react";
import { sb, msgErro } from "@/lib/supabase";
import { XP, idYoutube, type Aula, type Etapa } from "@/lib/caminhada";
import { avisarLideres, useCaminhada } from "@/lib/useCaminhada";
import { Carregando, Topo, Vazio, toast } from "@/components/ui";
import TextoAula from "@/components/TextoAula";
import SoMembros from "@/components/SoMembros";

export default function AulaPagina() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { d, recarregar, membro } = useCaminhada();
  const [aula, setAula] = useState<Aula | null | undefined>(undefined);
  const [ocupado, setOcupado] = useState(false);
  const [festa, setFesta] = useState(false);
  useEffect(() => {
    sb().from("trilha_aulas").select("*").eq("id", id).maybeSingle().then(({ data }) => setAula((data as Aula) || null));
  }, [id]);

  if (membro === false) return <SoMembros />;
  if (aula === undefined || !d) return <main className="pagina"><Topo titulo="Aula" voltar /><Carregando /></main>;
  if (!aula) return <main className="pagina"><Topo titulo="Aula" voltar /><Vazio>Aula não encontrada.</Vazio></main>;
  const etapa = d.etapas.find((e) => e.id === aula.etapa_id) as Etapa | undefined;
  const p = etapa ? d.progresso[etapa.id] : undefined;
  const lista = d.aulas.filter((a) => a.etapa_id === aula.etapa_id);
  const k = lista.findIndex((a) => a.id === aula.id);
  const prox = lista[k + 1];
  const modulo = d.modulos.find((m) => m.id === aula.modulo_id);
  const feita = d.feitas.has(aula.id);
  const yt = idYoutube(aula.video_url);

  async function concluir() {
    setOcupado(true);
    const { data, error } = await sb().rpc("trilha_concluir_aula", { aula: aula!.id });
    setOcupado(false);
    if (error) return toast(msgErro(error));
    const r = data as { status: string; mudou: boolean };
    setFesta(true);
    setTimeout(() => setFesta(false), 1600);
    if (r.mudou && r.status === "aguardando") { avisarLideres(aula!.etapa_id); toast("Etapa concluída! Agora é só aguardar a aprovação do líder. 🎉"); }
    else toast(`Aula concluída! +${XP.aula} XP`);
    await recarregar();
    if (prox) router.push(`/caminhada/aula/${prox.id}`);
    else if (etapa) router.push(`/caminhada/${etapa.slug}`);
  }

  return (
    <main className="pagina caminhada">
      <Topo titulo={aula.titulo} sub={etapa ? `${modulo ? modulo.titulo : etapa.titulo} · aula ${k + 1} de ${lista.length}` : undefined} voltar />
      {!p ? <Vazio>Esta etapa ainda não está aberta para você.</Vazio> : (
        <>
          {yt && (
            <div className="cam-video">
              <iframe src={`https://www.youtube-nocookie.com/embed/${yt}?rel=0`} title={aula.titulo} allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen />
            </div>
          )}
          {aula.texto && <TextoAula texto={aula.texto} />}
          {aula.pdf_url && <a className="btn sec bloco" href={aula.pdf_url} target="_blank" rel="noreferrer"><FileText size={18} /> Material em PDF</a>}
          {feita ? (
            <div className="linha" style={{ gap: 8 }}>
              <span className="cam-feita cresce"><CheckCircle2 size={18} /> Aula concluída</span>
              {prox ? <Link className="btn" href={`/caminhada/aula/${prox.id}`}>Próxima aula</Link> : etapa && <Link className="btn" href={`/caminhada/${etapa.slug}`}>Voltar à etapa</Link>}
            </div>
          ) : (
            <button className="btn bloco" disabled={ocupado} onClick={concluir}><CheckCircle2 size={18} /> {ocupado ? "Salvando…" : `Concluir aula (+${XP.aula} XP)`}</button>
          )}
        </>
      )}
      {festa && <div className="cam-festa" aria-hidden><Sparkles size={64} /><b>+{XP.aula} XP</b></div>}
    </main>
  );
}
