// Avisos da Caminhada por notificação no celular.
// POST { etapa_id }                → o aluno concluiu as aulas: avisa líderes e admins (uma vez por envio).
// POST { etapa_id, aluno_id }      → um líder decidiu: avisa o aluno (uma vez por decisão).
import { NextResponse } from "next/server";
import { usuarioDaRequisicao } from "@/lib/dizimo/servidor/rotas";
import { notificar } from "@/lib/escala/push";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f-]{36}$/i;

export async function POST(req: Request) {
  const a = await usuarioDaRequisicao(req);
  if (a instanceof NextResponse) return a;
  const b = (await req.json().catch(() => ({}))) as { etapa_id?: string; aluno_id?: string };
  if (!b.etapa_id || !UUID.test(b.etapa_id) || (b.aluno_id && !UUID.test(b.aluno_id))) return NextResponse.json({ erro: "Dados inválidos." }, { status: 400 });
  const { data: et } = await a.db.from("trilha_etapas").select("titulo").eq("id", b.etapa_id).maybeSingle();
  const titulo = (et as { titulo: string } | null)?.titulo || "Caminhada";

  if (!b.aluno_id) {
    const { data } = await a.db.from("trilha_progresso").update({ avisado_lideres_em: new Date().toISOString() })
      .match({ user_id: a.u.id, etapa_id: b.etapa_id, status: "aguardando" }).is("avisado_lideres_em", null).select("user_id");
    if (!data?.length) return NextResponse.json({ ok: true, avisados: 0 });
    const { data: lid } = await a.db.from("profiles").select("id").in("papel", ["lider", "admin"]);
    const n = await notificar(a.db, ((lid || []) as { id: string }[]).map((x) => x.id).filter((id) => id !== a.u.id), {
      titulo: "Caminhada: aprovação pendente",
      corpo: `${a.u.nome || "Um membro"} concluiu ${titulo} e aguarda sua aprovação.`,
      url: "/admin?aba=Caminhada", tag: `trilha-${a.u.id}-${b.etapa_id}`,
    });
    return NextResponse.json({ ok: true, avisados: n });
  }

  if (!["lider", "admin"].includes(a.u.papel)) return NextResponse.json({ erro: "Só líderes e administradores." }, { status: 403 });
  const { data } = await a.db.from("trilha_progresso").update({ avisado_aluno_em: new Date().toISOString() })
    .match({ user_id: b.aluno_id, etapa_id: b.etapa_id }).in("status", ["aprovada", "refazer"]).is("avisado_aluno_em", null).select("status");
  const st = (data?.[0] as { status: string } | undefined)?.status;
  if (!st) return NextResponse.json({ ok: true, avisados: 0 });
  const n = await notificar(a.db, [b.aluno_id], st === "aprovada"
    ? { titulo: "Etapa concluída! 🎉", corpo: `${titulo} foi aprovada. Veja o próximo passo da sua caminhada.`, url: "/caminhada", tag: `trilha-${b.etapa_id}` }
    : { titulo: "Caminhada: revise uma etapa", corpo: `Seu líder deixou uma observação em ${titulo}.`, url: "/caminhada", tag: `trilha-${b.etapa_id}` });
  return NextResponse.json({ ok: true, avisados: n });
}
