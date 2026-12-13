// Lembretes automáticos (Vercel Cron, todo dia às 7h de Fortaleza):
// 3 dias antes e no próprio dia, para cada pessoa escalada; e no dia das visitas do evangelismo.
import { NextResponse } from "next/server";
import { dbServico } from "@/lib/dizimo/servidor/rotas";
import { notificar } from "@/lib/escala/push";
import { diaLocal, hora, VERBO_FUNCAO, diaLongo, type Funcao } from "@/lib/escala/texto";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get("authorization") !== `Bearer ${segredo}`) return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
  const db = dbServico();
  if (!db) return NextResponse.json({ erro: "Sem banco." }, { status: 503 });

  const hoje = diaLocal(new Date());
  const em3 = diaLocal(new Date(Date.now() + 3 * 86400e3));
  const { data } = await db.from("escalas").select("id, inicio, culto, funcao, user_id, tema, status, lembrete_antes_em, lembrete_dia_em")
    .gte("inicio", new Date(Date.now() - 6 * 3600e3).toISOString()).lt("inicio", new Date(Date.now() + 5 * 86400e3).toISOString())
    .neq("status", "nao_posso");
  let enviados = 0;
  for (const e of (data || []) as { id: string; inicio: string; culto: string; funcao: Funcao; user_id: string; tema: string | null; status: string; lembrete_antes_em: string | null; lembrete_dia_em: string | null }[]) {
    const dia = diaLocal(e.inicio);
    const falta = e.status === "escalado" ? " Toque para confirmar." : "";
    if (dia === hoje && !e.lembrete_dia_em) {
      enviados += await notificar(db, [e.user_id], { titulo: `Hoje: ${e.culto}`, corpo: `Hoje às ${hora(e.inicio)} você vai ${VERBO_FUNCAO[e.funcao]}.${e.tema ? ` Tema: ${e.tema}.` : ""}${falta}`, tag: `escala-${e.id}` });
      await db.from("escalas").update({ lembrete_dia_em: new Date().toISOString() }).eq("id", e.id);
    } else if (dia === em3 && !e.lembrete_antes_em) {
      enviados += await notificar(db, [e.user_id], { titulo: `Em 3 dias: ${e.culto}`, corpo: `${diaLongo(e.inicio)} às ${hora(e.inicio)} você vai ${VERBO_FUNCAO[e.funcao]}.${e.tema ? ` Tema: ${e.tema}.` : ""}${falta}`, tag: `escala-${e.id}` });
      await db.from("escalas").update({ lembrete_antes_em: new Date().toISOString() }).eq("id", e.id);
    }
  }
  // Visitas do evangelismo marcadas para hoje: lembra cada líder escolhido.
  const { data: visitas } = await db.from("evangelismo_fichas").select("id, quem, rua, pedido, visita_em, visita_resp_ids")
    .eq("status", "agendado").is("visita_lembrete_em", null)
    .gte("visita_em", new Date(Date.now() - 6 * 3600e3).toISOString()).lt("visita_em", new Date(Date.now() + 2 * 86400e3).toISOString());
  for (const v of (visitas || []) as { id: string; quem: string | null; rua: string; pedido: string | null; visita_em: string; visita_resp_ids: string[] }[]) {
    if (diaLocal(v.visita_em) !== hoje || !v.visita_resp_ids?.length) continue;
    enviados += await notificar(db, v.visita_resp_ids, {
      titulo: `Hoje: visita a ${v.quem || "morador(a)"}`,
      corpo: `Às ${hora(v.visita_em)} · ${v.rua}.${v.pedido ? ` Pedido de oração: ${v.pedido}.` : ""}`, url: "/visitas?aba=agendadas", tag: `visita-${v.id}`,
    });
    await db.from("evangelismo_fichas").update({ visita_lembrete_em: new Date().toISOString() }).eq("id", v.id);
  }
  return NextResponse.json({ ok: true, enviados });
}
