"use client";
// Teste de nível bíblico: uma pergunta por vez; a correção é feita no servidor (o gabarito não vem para o app).
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, PartyPopper, ShieldCheck } from "lucide-react";
import { sb, msgErro } from "@/lib/supabase";
import { NOME_NIVEL, type Pergunta } from "@/lib/caminhada";
import { Carregando, Topo, toast } from "@/components/ui";
import SoMembros from "@/components/SoMembros";
import { useCaminhada } from "@/lib/useCaminhada";

interface Resultado { nivel: keyof typeof NOME_NIVEL; acertos: number; total: number; etapa?: string; repetido?: boolean }

export default function Teste() {
  const router = useRouter();
  const { membro } = useCaminhada();
  const [perguntas, setPerguntas] = useState<Pergunta[] | null>(null);
  const [i, setI] = useState(-1);                       // -1 = tela de início
  const [resp, setResp] = useState<Record<string, number>>({});
  const [enviando, setEnviando] = useState(false);
  const [res, setRes] = useState<Resultado | null>(null);

  useEffect(() => {
    Promise.all([sb().rpc("trilha_teste"), sb().from("trilha_nivel").select("nivel").maybeSingle()]).then(([t, n]) => {
      if (n.data) { router.replace("/caminhada"); return; }
      setPerguntas(((t.data as Pergunta[]) || []).map((p) => ({ ...p, opcoes: Array.isArray(p.opcoes) ? p.opcoes : [] })));
    });
  }, [router]);

  async function enviar(respostas: Record<string, number> | null) {
    setEnviando(true);
    const { data, error } = await sb().rpc("trilha_enviar_teste", { respostas });
    setEnviando(false);
    if (error) return toast(msgErro(error));
    setRes(data as Resultado);
  }

  if (membro === false) return <SoMembros />;
  if (!perguntas) return <main className="pagina"><Topo titulo="Teste de nível" voltar /><Carregando /></main>;

  if (res) return (
    <main className="pagina">
      <Topo titulo="Resultado" />
      <section className="card cam-comecar">
        <PartyPopper size={40} />
        <h2>{NOME_NIVEL[res.nivel]}</h2>
        {res.total > 0 && <p>Você acertou <b>{res.acertos} de {res.total}</b> perguntas. +20 XP!</p>}
        {res.etapa && <p>Sugerimos começar por <b>{res.etapa}</b>. Antes, todos fazem o curso de boas-vindas, que é obrigatório. As etapas anteriores à sugerida ficam abertas, caso queira revisar.</p>}
        <Link href="/caminhada" className="btn bloco">Ver minha caminhada</Link>
      </section>
    </main>
  );

  if (i < 0 || !perguntas.length) return (
    <main className="pagina">
      <Topo titulo="Teste de nível" sub="Primeiro passo da caminhada" voltar />
      <section className="card form">
        <p>São {perguntas.length || "algumas"} perguntas de múltipla escolha sobre a Bíblia, do mais simples ao mais aprofundado. Não é prova e ninguém vai te julgar pelo resultado: ele serve só para mostrar por onde você começa.</p>
        <div className="cam-aviso espera card" style={{ alignItems: "flex-start" }}>
          <ShieldCheck size={22} style={{ flexShrink: 0 }} />
          <span><b>Seja sincero.</b> Para o teste mostrar de verdade o que você já sabe, responda só com o que está na sua memória: <b>não pesquise no Google, na Bíblia, em IA (como o ChatGPT) nem pergunte a ninguém</b>. Se não souber, toque em “Não sei”. Começar do lugar certo é o que vai fazer você crescer mais.</span>
        </div>
        {perguntas.length > 0 && <button className="btn bloco" onClick={() => setI(0)}>Entendi. Começar o teste</button>}
        <button className="btn sec bloco" disabled={enviando} onClick={() => { if (confirm("Começar do início, sem fazer o teste?")) enviar(null); }}>
          Nunca li a Bíblia: quero começar do início
        </button>
      </section>
    </main>
  );

  const p = perguntas[i];
  const ultima = i === perguntas.length - 1;
  return (
    <main className="pagina">
      <Topo titulo="Teste de nível" sub={`Pergunta ${i + 1} de ${perguntas.length}`} />
      <div className="cam-barra" style={{ marginBottom: 16 }}><i style={{ width: `${((i + 1) / perguntas.length) * 100}%` }} /></div>
      <section className="card form">
        <h2 style={{ fontSize: 20 }}>{p.pergunta}</h2>
        <div className="opcoes">
          {p.opcoes.map((o, k) => (
            <button key={k} type="button" className={`opcao ${resp[p.id] === k ? "ativo" : ""}`} onClick={() => setResp({ ...resp, [p.id]: k })}>
              <span className="cresce"><b>{o}</b></span>
            </button>
          ))}
          <button type="button" className={`opcao ${resp[p.id] === -1 ? "ativo" : ""}`} onClick={() => setResp({ ...resp, [p.id]: -1 })}>
            <span className="cresce muted">Não sei</span>
          </button>
        </div>
        <div className="linha" style={{ gap: 8 }}>
          {i > 0 && <button className="btn sec" onClick={() => setI(i - 1)} aria-label="Anterior"><ArrowLeft size={18} /></button>}
          <button className="btn bloco" disabled={resp[p.id] === undefined || enviando}
            onClick={() => (ultima ? enviar(Object.fromEntries(Object.entries(resp).filter(([, v]) => v >= 0))) : setI(i + 1))}>
            {ultima ? (enviando ? "Corrigindo…" : "Ver resultado") : <>Próxima <ArrowRight size={18} /></>}
          </button>
        </div>
      </section>
    </main>
  );
}
