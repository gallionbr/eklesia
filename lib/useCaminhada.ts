"use client";
import { useCallback, useEffect, useState } from "react";
import { sb } from "./supabase";
import { useAuth } from "./auth";
import { ordenarAulas, type Aula, type Etapa, type Modulo, type Nivel, type Progresso } from "./caminhada";

export interface DadosCaminhada {
  etapas: Etapa[];
  aulas: Pick<Aula, "id" | "etapa_id" | "modulo_id" | "ordem" | "titulo" | "minutos">[];   // já na ordem do curso
  modulos: Modulo[];
  progresso: Record<string, Progresso>;
  feitas: Set<string>;
  nivel: Nivel | null;
}

/** Tudo o que a Caminhada precisa da pessoa logada. */
export function useCaminhada() {
  const { session, perfil } = useAuth();
  const membro = !!perfil && (perfil.vinculo === "membro" || perfil.papel === "lider" || perfil.papel === "admin");
  const [d, setD] = useState<DadosCaminhada | null>(null);
  const carregar = useCallback(async () => {
    if (!session) return;
    const u = session.user.id;
    const [e, a, p, f, n, m] = await Promise.all([
      sb().from("trilha_etapas").select("*").eq("ativo", true).order("ordem"),
      sb().from("trilha_aulas").select("id, etapa_id, modulo_id, ordem, titulo, minutos").eq("ativo", true).order("ordem").order("criado_em"),
      sb().from("trilha_progresso").select("etapa_id, status, obs, decidida_em, enviada_em").eq("user_id", u),
      sb().from("trilha_aulas_feitas").select("aula_id").eq("user_id", u),
      sb().from("trilha_nivel").select("*").eq("user_id", u).maybeSingle(),
      sb().from("trilha_modulos").select("*").order("ordem"),
    ]);
    const modulos = (m.data as Modulo[]) || [];
    setD({
      etapas: (e.data as Etapa[]) || [],
      aulas: ordenarAulas((a.data as DadosCaminhada["aulas"]) || [], modulos),
      modulos,
      progresso: Object.fromEntries(((p.data as Progresso[]) || []).map((x) => [x.etapa_id, x])),
      feitas: new Set(((f.data as { aula_id: string }[]) || []).map((x) => x.aula_id)),
      nivel: (n.data as Nivel | null) || null,
    });
  }, [session]);
  useEffect(() => { carregar(); }, [carregar]);
  return { d, recarregar: carregar, membro: perfil ? membro : null };
}

/** Avisa os líderes (notificação) quando a etapa foi para aprovação. */
export async function avisarLideres(etapaId: string) {
  const { data } = await sb().auth.getSession();
  fetch("/api/caminhada/avisar", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token || ""}` }, body: JSON.stringify({ etapa_id: etapaId }) }).catch(() => {});
}

/** Professor da Caminhada (escolhido pelo admin) ou admin: administra e aprova. null = carregando. */
export function useProfessor(): boolean | null {
  const { session, isAdmin, carregando } = useAuth();
  const [p, setP] = useState<boolean | null>(null);
  useEffect(() => {
    if (carregando) return;
    if (!session) { setP(false); return; }
    if (isAdmin) { setP(true); return; }
    sb().from("trilha_professores").select("user_id").eq("user_id", session.user.id).maybeSingle().then(({ data }) => setP(!!data));
  }, [session, isAdmin, carregando]);
  return p;
}
