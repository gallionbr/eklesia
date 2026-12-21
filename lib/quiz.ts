"use client";
// Quiz do dia: 10 perguntas por dia (as mesmas para todos), correção no servidor.
import { useCallback, useEffect, useState } from "react";
import { sb } from "./supabase";
import { useAuth } from "./auth";

export const XP_QUIZ = 5;   // pontos por acerto (somam no XP da Caminhada)
export const QTD_QUIZ = 10; // perguntas por dia (o sorteio fica no banco: privado.quiz_sortear)

export interface QuestaoDia {
  ordem: number; id: string; pergunta: string; opcoes: string[]; nivel: "facil" | "medio" | "dificil";
  escolha: number | null; acertou: boolean | null; correta: number | null; explicacao: string | null;
  referencia: string | null; livro: number | null; cap: number | null; vers: number | null;
}
export interface ResumoQuiz { sequencia: number; acertos: number; respondidas: number; dias: number; hoje: number; hoje_acertos: number }
export const NOME_NIVEL_QUIZ = { facil: "Fácil", medio: "Médio", dificil: "Difícil" } as const;

export const linkVersiculo = (q: Pick<QuestaoDia, "livro" | "cap" | "vers">) =>
  q.livro != null && q.cap ? `/biblia?ref=${q.livro}.${q.cap}${q.vers ? "." + q.vers : ""}` : null;

export function useResumoQuiz() {
  const { session } = useAuth();
  const [r, setR] = useState<ResumoQuiz | null>(null);
  const carregar = useCallback(() => {
    if (!session) { setR(null); return; }
    sb().rpc("quiz_resumo").then(({ data }) => setR((data as ResumoQuiz) || { sequencia: 0, acertos: 0, respondidas: 0, dias: 0, hoje: 0, hoje_acertos: 0 }));
  }, [session]);
  useEffect(() => { carregar(); }, [carregar]);
  return { resumo: r, recarregar: carregar };
}

export function useQuizDoDia() {
  const { session } = useAuth();
  const [lista, setLista] = useState<QuestaoDia[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const carregar = useCallback(() => {
    if (!session) return;
    sb().rpc("quiz_do_dia").then(({ data, error }) => {
      if (error) { setErro(error.message); return; }
      setLista(((data as QuestaoDia[]) || []).map((q) => ({ ...q, opcoes: Array.isArray(q.opcoes) ? q.opcoes : [] })));
    });
  }, [session]);
  useEffect(() => { carregar(); }, [carregar]);
  return { lista, setLista, erro };
}

export interface Jogador { pos: number; user_id: string; nome: string | null; avatar_url: string | null; acertos: number; eu: boolean }
export type PeriodoRanking = "mes" | "geral";

/** Os 10 que mais pontuaram (e a própria pessoa, se estiver fora deles). */
export function useRankingQuiz(periodo: PeriodoRanking, chave = 0) {
  const { session } = useAuth();
  const [lista, setLista] = useState<Jogador[] | null>(null);
  useEffect(() => {
    if (!session) { setLista(null); return; }
    sb().rpc("quiz_ranking", { periodo }).then(({ data }) => setLista((data as Jogador[]) || []));
  }, [session, periodo, chave]);
  return lista;
}

/** "Maria Clara Souza" → "Maria Clara S." */
export function nomeCurtoJogador(nome: string | null) {
  const p = (nome || "Membro").trim().split(/\s+/);
  return p.length > 2 ? `${p[0]} ${p[1]} ${p[p.length - 1][0]}.` : p.join(" ");
}
