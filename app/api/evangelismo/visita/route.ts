// Agenda (ou remarca) a visita a uma ficha do evangelismo e avisa os líderes escolhidos.
// Só líderes e administradores. POST { id, inicio, resp_ids: [ids de líderes] }
// DELETE ?id=…  cancela o agendamento (a ficha volta para "aguardam visita") e avisa os líderes.
import { NextResponse } from "next/server";
import { usuarioDaRequisicao } from "@/lib/dizimo/servidor/rotas";
import { notificar } from "@/lib/escala/push";
import { diaLongo, hora } from "@/lib/escala/texto";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f-]{36}$/i;

interface FichaV { id: string; quem: string | null; rua: string; pedido: string | null; whatsapp: string | null; visita_em: string | null; visita_resp_ids: string[] | null }

export async function POST(req: Request) {
  const a = await usuarioDaRequisicao(req);
  if (a instanceof NextResponse) return a;
  if (!["lider", "admin"].includes(a.u.papel)) return NextResponse.json({ erro: "Só líderes e administradores." }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as { id?: string; inicio?: string; resp_ids?: unknown };
  const ids = [...new Set((Array.isArray(b.resp_ids) ? b.resp_ids : []).filter((x): x is string => typeof x === "string" && UUID.test(x)))];
  if (!b.id || !UUID.test(b.id) || !b.inicio || isNaN(Date.parse(b.inicio))) return NextResponse.json({ erro: "Dados inválidos." }, { status: 400 });
  if (!ids.length) return NextResponse.json({ erro: "Escolha quem vai visitar." }, { status: 400 });

  const { data: lid } = await a.db.from("profiles").select("id, nome").in("id", ids).in("papel", ["lider", "admin"]);
  const lideres = (lid || []) as { id: string; nome: string }[];
  if (lideres.length !== ids.length) return NextResponse.json({ erro: "Só dá para escolher líderes ou administradores." }, { status: 400 });
  const nomes = ids.map((i) => lideres.find((l) => l.id === i)!.nome || "Líder");

  const { data: antes } = await a.db.from("evangelismo_fichas").select("id, quem, rua, pedido, whatsapp, visita_em, visita_resp_ids").eq("id", b.id).maybeSingle();
  const f = antes as FichaV | null;
  if (!f) return NextResponse.json({ erro: "Ficha não encontrada." }, { status: 404 });
  const inicio = new Date(b.inicio).toISOString();
  const mudouData = !f.visita_em || new Date(f.visita_em).getTime() !== new Date(inicio).getTime();

  const { error } = await a.db.from("evangelismo_fichas").update({
    status: "agendado", visita_em: inicio, visita_resp_ids: ids,
    visita_resp: nomes.length > 1 ? `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}` : nomes[0],
    ...(mudouData ? { visita_lembrete_em: null } : {}),
  }).eq("id", f.id);
  if (error) return NextResponse.json({ erro: error.message }, { status: 500 });

  const anteriores = f.visita_resp_ids || [];
  const avisar = mudouData ? ids : ids.filter((i) => !anteriores.includes(i));
  const saiu = anteriores.filter((i) => !ids.includes(i));
  const quem = f.quem || "morador(a)";
  const corpo = `${diaLongo(inicio)} às ${hora(inicio)} · ${f.rua}.${f.pedido ? ` Pedido de oração: ${f.pedido}.` : ""}${ids.length > 1 ? ` Com: ${nomes.join(", ")}.` : ""}`;
  const aparelhos = await notificar(a.db, avisar, { titulo: `Visita do evangelismo: ${quem}`, corpo, url: "/visitas?aba=agendadas", tag: `visita-${f.id}` });
  if (saiu.length) await notificar(a.db, saiu, { titulo: `Visita do evangelismo: ${quem}`, corpo: `Você não está mais escalado(a) para a visita a ${quem} (${f.rua}).`, url: "/visitas", tag: `visita-${f.id}` });
  return NextResponse.json({ ok: true, visita_resp: nomes.join(", "), avisados: avisar.length, aparelhos });
}

export async function DELETE(req: Request) {
  const a = await usuarioDaRequisicao(req);
  if (a instanceof NextResponse) return a;
  if (!["lider", "admin"].includes(a.u.papel)) return NextResponse.json({ erro: "Só líderes e administradores." }, { status: 403 });
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!UUID.test(id)) return NextResponse.json({ erro: "Dados inválidos." }, { status: 400 });
  const { data } = await a.db.from("evangelismo_fichas").select("id, quem, rua, pedido, whatsapp, visita_em, visita_resp_ids").eq("id", id).maybeSingle();
  const f = data as FichaV | null;
  if (!f) return NextResponse.json({ erro: "Ficha não encontrada." }, { status: 404 });
  const { error } = await a.db.from("evangelismo_fichas").update({
    status: "novo", visita_em: null, visita_resp: null, visita_resp_ids: [], visita_lembrete_em: null,
  }).eq("id", id).eq("status", "agendado");
  if (error) return NextResponse.json({ erro: error.message }, { status: 500 });
  const quem = f.quem || "morador(a)";
  if (f.visita_resp_ids?.length && f.visita_em) {
    await notificar(a.db, f.visita_resp_ids.filter((x) => x !== a.u.id), {
      titulo: `Visita cancelada: ${quem}`,
      corpo: `A visita de ${diaLongo(f.visita_em)} às ${hora(f.visita_em)} (${f.rua}) foi cancelada por ${a.u.nome || "um líder"}.`,
      url: "/visitas", tag: `visita-${f.id}`,
    });
  }
  return NextResponse.json({ ok: true });
}
