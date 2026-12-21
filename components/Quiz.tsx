"use client";
// Quiz do dia: placar com a foto de perfil (pontos, sequência e acertos) e as 10 perguntas de hoje.
import Link from "next/link";
import { useState } from "react";
import { BookOpen, Check, Crown, Flame, Sparkles, Star, Trophy, X } from "lucide-react";
import { sb, msgErro } from "@/lib/supabase";
import { semConta, useAuth } from "@/lib/auth";
import { NOME_NIVEL_QUIZ, QTD_QUIZ, XP_QUIZ, linkVersiculo, nomeCurtoJogador, useQuizDoDia, useRankingQuiz, useResumoQuiz, type PeriodoRanking, type QuestaoDia, type ResumoQuiz } from "@/lib/quiz";
import Avatar from "@/components/Avatar";
import { Carregando, Vazio, toast } from "@/components/ui";

/** Placar da pessoa: foto, nome, pontos, sequência e acertos. */
export function PlacarQuiz({ resumo, compacto }: { resumo: ResumoQuiz | null; compacto?: boolean }) {
  const { perfil } = useAuth();
  const pts = (resumo?.acertos || 0) * XP_QUIZ;
  return (
    <div className={`quiz-placar ${compacto ? "compacto" : ""}`}>
      <Avatar src={perfil?.avatar_url} nome={perfil?.nome} tam={compacto ? 46 : 58} anel />
      <div className="cresce" style={{ minWidth: 0 }}>
        <b className="quiz-nome">{perfil?.nome?.split(" ")[0] || "Você"}</b>
        <span className="quiz-pts">{pts} <small>pontos</small></span>
      </div>
      <div className="quiz-stats">
        <span title="Dias seguidos"><Flame size={16} /> {resumo?.sequencia || 0}</span>
        <span title="Acertos no total"><Star size={16} /> {resumo?.acertos || 0}</span>
      </div>
    </div>
  );
}

export default function QuizDoDia() {
  const { session } = useAuth();
  const { resumo, recarregar } = useResumoQuiz();
  const { lista, setLista, erro } = useQuizDoDia();
  const [escolhendo, setEscolhendo] = useState(false);
  const [vendo, setVendo] = useState<number | null>(null);   // índice da pergunta aberta
  const [rodada, setRodada] = useState(0);

  if (!session) return (
    <section className="card cam-comecar">
      <Trophy size={36} />
      <h2>Quiz do dia</h2>
      <p>Dez perguntas por dia para conhecer mais a Bíblia, somar pontos e manter sua sequência.</p>
      <button className="btn bloco" onClick={() => semConta("para jogar o Quiz do dia")}>Entrar para jogar</button>
    </section>
  );
  if (erro) return <Vazio>{erro}</Vazio>;
  if (!lista) return <Carregando />;
  if (!lista.length) return <Vazio>O quiz de hoje ainda não tem perguntas.</Vazio>;

  const proxima = lista.findIndex((q) => q.escolha == null);
  const i = vendo ?? (proxima < 0 ? -1 : proxima);
  const feitos = lista.filter((q) => q.escolha != null).length;
  const acertos = lista.filter((q) => q.acertou).length;

  async function responder(q: QuestaoDia, k: number) {
    if (q.escolha != null || escolhendo) return;
    setEscolhendo(true);
    const { data, error } = await sb().rpc("quiz_responder", { pergunta: q.id, escolha: k });
    setEscolhendo(false);
    if (error) return toast(msgErro(error));
    const r = data as Partial<QuestaoDia>;
    setLista(lista!.map((x) => (x.id === q.id ? { ...x, ...r } : x)));
    setVendo(lista!.indexOf(q));
    if (r.acertou) toast(`Acertou! +${XP_QUIZ} pontos`);
    recarregar(); setRodada((x) => x + 1);
  }

  const q = i >= 0 ? lista[i] : null;
  return (
    <div className="quiz">
      <PlacarQuiz resumo={resumo} />
      <div className="quiz-bolinhas" aria-label={`${feitos} de ${lista.length} respondidas`}>
        {lista.map((x, k) => (
          <button key={x.id} type="button" onClick={() => x.escolha != null && setVendo(k)}
            className={`${x.escolha == null ? "" : x.acertou ? "ok" : "erro"} ${k === i ? "atual" : ""}`} aria-label={`Pergunta ${k + 1}`}>
            {x.escolha == null ? k + 1 : x.acertou ? <Check size={14} /> : <X size={14} />}
          </button>
        ))}
      </div>

      {q ? (
        <section className="card form">
          <span className="muted peq">Pergunta {i + 1} de {lista.length} · {NOME_NIVEL_QUIZ[q.nivel]}</span>
          <h2 style={{ fontSize: 20 }}>{q.pergunta}</h2>
          <div className="opcoes">
            {q.opcoes.map((o, k) => {
              const estado = q.escolha == null ? "" : k === q.correta ? "certa" : k === q.escolha ? "errada" : "apagada";
              return (
                <button key={k} type="button" className={`opcao quiz-op ${estado}`} disabled={q.escolha != null || escolhendo} onClick={() => responder(q, k)}>
                  <span className="cresce"><b>{o}</b></span>
                  {estado === "certa" && <Check size={20} />}
                  {estado === "errada" && <X size={20} />}
                </button>
              );
            })}
          </div>
          {q.escolha != null && (
            <div className={`quiz-resposta ${q.acertou ? "ok" : "erro"}`}>
              <b>{q.acertou ? `Acertou! +${XP_QUIZ} pontos` : "Não foi dessa vez."}</b>
              {q.explicacao && <p>{q.explicacao}</p>}
              {q.referencia && (linkVersiculo(q)
                ? <Link href={linkVersiculo(q)!} className="quiz-ref"><BookOpen size={16} /> Ler {q.referencia}</Link>
                : <span className="quiz-ref"><BookOpen size={16} /> {q.referencia}</span>)}
            </div>
          )}
          {q.escolha != null && (proxima >= 0
            ? <button className="btn bloco" onClick={() => setVendo(null)}>Próxima pergunta</button>
            : <button className="btn bloco" onClick={() => setVendo(-1)}>Ver meu resultado</button>)}
        </section>
      ) : (
        <section className="card cam-comecar">
          <Sparkles size={36} />
          <h2>{acertos} de {lista.length} hoje!</h2>
          <p>{acertos === lista.length ? "Gabaritou! " : ""}Você ganhou <b>{acertos * XP_QUIZ} pontos</b> hoje.
            {resumo?.sequencia ? <> Sua sequência está em <b>{resumo.sequencia} {resumo.sequencia === 1 ? "dia" : "dias"}</b>.</> : null} Volte amanhã para novas perguntas.</p>
          <span className="muted peq">Toque nas bolinhas acima para rever as respostas.</span>
        </section>
      )}
      <RankingQuiz rodada={rodada} />
    </div>
  );
}

/** Ranking: pódio com as fotos dos 3 primeiros e a lista até o 10º. */
export function RankingQuiz({ rodada = 0 }: { rodada?: number }) {
  const [periodo, setPeriodo] = useState<PeriodoRanking>("mes");
  const lista = useRankingQuiz(periodo, rodada);
  const podio = (lista || []).filter((j) => j.pos <= 3).slice(0, 3);
  const resto = (lista || []).filter((j) => !podio.includes(j));
  const ordem = [podio[1], podio[0], podio[2]];   // 2º, 1º, 3º
  return (
    <section className="card form quiz-ranking">
      <div className="linha" style={{ justifyContent: "space-between", gap: 8 }}>
        <h2 style={{ fontSize: 18, display: "flex", alignItems: "center", gap: 8 }}><Trophy size={20} /> Quem mais pontuou</h2>
      </div>
      <div className="abas peq-abas">
        <button type="button" className={`aba ${periodo === "mes" ? "ativa" : ""}`} onClick={() => setPeriodo("mes")}>Este mês</button>
        <button type="button" className={`aba ${periodo === "geral" ? "ativa" : ""}`} onClick={() => setPeriodo("geral")}>Geral</button>
      </div>
      {!lista ? <Carregando /> : !lista.length ? (
        <Vazio>Ninguém pontuou {periodo === "mes" ? "este mês" : "ainda"}. Seja o primeiro!</Vazio>
      ) : (
        <>
          <div className="quiz-podio">
            {ordem.map((j, k) => j ? (
              <div key={j.user_id} className={`quiz-degrau d${j.pos} ${j.eu ? "eu" : ""}`}>
                {j.pos === 1 && <Crown size={22} className="quiz-coroa" />}
                <Avatar src={j.avatar_url} nome={j.nome} tam={j.pos === 1 ? 78 : 62} anel />
                <b className="quiz-degrau-nome">{j.eu ? "Você" : nomeCurtoJogador(j.nome).split(" ")[0]}</b>
                <span className="quiz-degrau-pts">{j.acertos * XP_QUIZ} pts</span>
                <span className="quiz-degrau-pos">{j.pos}º</span>
              </div>
            ) : <div key={k} />)}
          </div>
          {!!resto.length && (
            <ol className="quiz-lista">
              {resto.map((j) => (
                <li key={j.user_id} className={j.eu ? "eu" : ""}>
                  <span className="quiz-lista-pos">{j.pos}º</span>
                  <Avatar src={j.avatar_url} nome={j.nome} tam={38} />
                  <span className="cresce quiz-lista-nome">{j.eu ? "Você" : nomeCurtoJogador(j.nome)}</span>
                  <b>{j.acertos * XP_QUIZ} pts</b>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}

/** Cartão da Início: placar + convite para jogar. */
export function CartaoQuiz() {
  const { session } = useAuth();
  const { resumo } = useResumoQuiz();
  const feito = (resumo?.hoje || 0) >= QTD_QUIZ;
  const top = (useRankingQuiz("mes") || []).filter((j) => j.pos <= 3).slice(0, 3);
  return (
    <Link href="/biblia#quiz" className="card quiz-cartao" onClick={(e) => { if (!session) { e.preventDefault(); semConta("para jogar o Quiz do dia"); } }}>
      {session ? <PlacarQuiz resumo={resumo} compacto /> : (
        <div className="linha" style={{ gap: 10 }}><Trophy size={30} style={{ color: "var(--primaria)" }} /><b>Teste seu conhecimento da Bíblia</b></div>
      )}
      {!!top.length && (
        <div className="quiz-top">
          <div className="quiz-top-fotos">{top.map((j) => <Avatar key={j.user_id} src={j.avatar_url} nome={j.nome} tam={34} />)}</div>
          <span className="peq"><Crown size={14} /> Líderes do mês: <b>{top.map((j) => (j.eu ? "você" : nomeCurtoJogador(j.nome).split(" ")[0])).join(", ")}</b></span>
        </div>
      )}
      <span className="quiz-cartao-acao">
        {feito ? <>Quiz de hoje feito: {resumo?.hoje_acertos}/{QTD_QUIZ} ✓</> : resumo?.hoje ? <>Continuar o quiz ({resumo.hoje}/{QTD_QUIZ})</> : <>Jogar o quiz de hoje · {QTD_QUIZ} perguntas</>}
      </span>
    </Link>
  );
}
