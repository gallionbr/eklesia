// O próprio escalado confirma ou diz que não pode. A administração é avisada.
import { NextResponse } from "next/server";
import { usuarioDaRequisicao } from "@/lib/dizimo/servidor/rotas";
import { notificar } from "@/lib/escala/push";
import { diaCurto, hora, NOME_FUNCAO, type Funcao } from "@/lib/escala/texto";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const a = await usuarioDaRequisicao(req);
  if (a instanceof NextResponse) return a;
  const b = (await req.json().catch(() => ({}))) as { id?: string; status?: string; resposta?: string };
  if (!b.id || !["confirmado", "nao_posso"].includes(b.status || "")) return NextResponse.json({ erro: "Resposta inválida." }, { status: 400 });
  const resposta = (b.resposta || "").trim().slice(0, 300) || null;
  const { data, error } = await a.db.from("escalas").update({ status: b.status, resposta })
    .eq("id", b.id).eq("user_id", a.u.id).select("id, inicio, culto, funcao").maybeSingle();
  if (error) return NextResponse.json({ erro: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ erro: "Escala não encontrada." }, { status: 404 });
  const e = data as { id: string; inicio: string; culto: string; funcao: Funcao };
  const { data: adm } = await a.db.from("profiles").select("id").eq("papel", "admin");
  const nome = a.u.nome || "Alguém";
  await notificar(a.db, ((adm || []) as { id: string }[]).map((x) => x.id), {
    titulo: b.status === "confirmado" ? `${nome} confirmou` : `${nome} não pode ministrar`,
    corpo: `${NOME_FUNCAO[e.funcao]} · ${e.culto}, ${diaCurto(e.inicio)} às ${hora(e.inicio)}${resposta ? ` — "${resposta}"` : ""}`,
    url: "/admin?aba=Escalas", tag: `resp-${e.id}`,
  });
  return NextResponse.json({ ok: true });
}
