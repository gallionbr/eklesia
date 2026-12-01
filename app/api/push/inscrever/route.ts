// Guarda (POST) ou remove (DELETE) o aparelho do membro para receber notificações.
import { NextResponse } from "next/server";
import { usuarioDaRequisicao } from "@/lib/dizimo/servidor/rotas";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const a = await usuarioDaRequisicao(req);
  if (a instanceof NextResponse) return a;
  const b = (await req.json().catch(() => ({}))) as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  if (!b.endpoint?.startsWith("https://") || !b.keys?.p256dh || !b.keys?.auth) return NextResponse.json({ erro: "Inscrição inválida." }, { status: 400 });
  const { error } = await a.db.from("push_inscricoes").upsert({ endpoint: b.endpoint, user_id: a.u.id, p256dh: b.keys.p256dh, auth: b.keys.auth });
  if (error) return NextResponse.json({ erro: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const a = await usuarioDaRequisicao(req);
  if (a instanceof NextResponse) return a;
  const endpoint = new URL(req.url).searchParams.get("endpoint") || "";
  await a.db.from("push_inscricoes").delete().eq("endpoint", endpoint).eq("user_id", a.u.id);
  return NextResponse.json({ ok: true });
}
