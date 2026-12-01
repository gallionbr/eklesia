// Painel → Escalas. Só administradores.
// GET:  equipe (Palavra e Louvor), membros que podem entrar nela e a escala de 7 dias atrás a 4 meses à frente.
// POST: { acao: "equipe", user_id, funcao, incluir }      põe/tira alguém da equipe
//       { acao: "criar", inicio, culto, tema, palavra: [ids], louvor: [ids], musico: [ids] }   monta um culto e avisa cada um
//       { acao: "trocar", id, user_id }                   troca a pessoa de um item e avisa a nova
//       { acao: "editar", ids, inicio, culto, tema }      muda data/nome/tema de um culto (avisa todos)
//       { acao: "apagar", ids }                           tira itens da escala (avisa quem saiu)
//       { acao: "reavisar", ids }                         manda a notificação de novo
import { NextResponse } from "next/server";
import { usuarioDaRequisicao } from "@/lib/dizimo/servidor/rotas";
import { notificar } from "@/lib/escala/push";
import { textoAviso, diaLongo, hora, type Funcao } from "@/lib/escala/texto";

export const dynamic = "force-dynamic";
const FUNCOES: string[] = ["palavra", "louvor", "musico"];
const UUID = /^[0-9a-f-]{36}$/i;
const so = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");

interface Item { id: string; inicio: string; culto: string; funcao: Funcao; user_id: string; tema: string | null }

async function avisar(db: Parameters<typeof notificar>[0], itens: Item[]) {
  let aparelhos = 0;
  for (const e of itens) {
    aparelhos += await notificar(db, [e.user_id], { titulo: `Escala: ${e.culto}`, corpo: textoAviso(e.funcao, e.culto, e.inicio, e.tema), tag: `escala-${e.id}` });
  }
  if (itens.length) await db.from("escalas").update({ avisado_em: new Date().toISOString() }).in("id", itens.map((e) => e.id));
  return aparelhos;
}

export async function GET(req: Request) {
  const a = await usuarioDaRequisicao(req, "admin");
  if (a instanceof NextResponse) return a;
  const de = new Date(Date.now() - 7 * 86400e3).toISOString(), ate = new Date(Date.now() + 120 * 86400e3).toISOString();
  const [equipe, membros, escalas, push] = await Promise.all([
    a.db.from("equipe_escala").select("user_id, funcao, detalhe"),
    a.db.from("profiles").select("id, nome, avatar_url").order("nome"),
    a.db.from("escalas").select("id, inicio, culto, funcao, user_id, tema, status, resposta, avisado_em").gte("inicio", de).lt("inicio", ate).order("inicio"),
    a.db.from("push_inscricoes").select("user_id"),
  ]);
  const erro = equipe.error || membros.error || escalas.error;
  if (erro) return NextResponse.json({ erro: erro.message }, { status: 500 });
  const comPush = new Set(((push.data || []) as { user_id: string }[]).map((p) => p.user_id));
  return NextResponse.json({
    equipe: equipe.data, escalas: escalas.data,
    membros: ((membros.data || []) as { id: string; nome: string; avatar_url: string | null }[])
      .filter((m) => m.nome).map((m) => ({ ...m, notificacoes: comPush.has(m.id) })),
  });
}

export async function POST(req: Request) {
  const a = await usuarioDaRequisicao(req, "admin");
  if (a instanceof NextResponse) return a;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const ids = (Array.isArray(b.ids) ? b.ids : []).filter((x): x is string => typeof x === "string" && UUID.test(x));
  const sel = "id, inicio, culto, funcao, user_id, tema";

  try {
    if (b.acao === "equipe") {
      const uid = so(b.user_id), f = so(b.funcao);
      if (!UUID.test(uid) || !FUNCOES.includes(f)) return NextResponse.json({ erro: "Dados inválidos." }, { status: 400 });
      const r = b.incluir === false
        ? await a.db.from("equipe_escala").delete().eq("user_id", uid).eq("funcao", f)
        : await a.db.from("equipe_escala").upsert({ user_id: uid, funcao: f, detalhe: so(b.detalhe, 40) || null });
      if (r.error) throw new Error(r.error.message);
      return NextResponse.json({ ok: true });
    }

    if (b.acao === "criar") {
      const inicio = so(b.inicio), culto = so(b.culto, 80) || "Culto", tema = so(b.tema) || null;
      if (isNaN(Date.parse(inicio))) return NextResponse.json({ erro: "Data inválida." }, { status: 400 });
      const lista = (k: string) => (Array.isArray(b[k]) ? (b[k] as unknown[]) : []).filter((x): x is string => typeof x === "string" && UUID.test(x));
      const linhas = FUNCOES.flatMap((f) => [...new Set(lista(f))].map((u) => ({ funcao: f, user_id: u, inicio, culto, tema })));
      if (!linhas.length) return NextResponse.json({ erro: "Escolha ao menos uma pessoa." }, { status: 400 });
      const { data, error } = await a.db.from("escalas").insert(linhas).select(sel);
      if (error) throw new Error(error.message);
      const aparelhos = await avisar(a.db, data as Item[]);
      return NextResponse.json({ ok: true, criados: data?.length, aparelhos });
    }

    if (b.acao === "trocar") {
      const id = so(b.id), uid = so(b.user_id);
      if (!UUID.test(id) || !UUID.test(uid)) return NextResponse.json({ erro: "Dados inválidos." }, { status: 400 });
      const { data: antes } = await a.db.from("escalas").select(sel).eq("id", id).maybeSingle();
      const { data, error } = await a.db.from("escalas").update({ user_id: uid, status: "escalado", resposta: null, lembrete_antes_em: null, lembrete_dia_em: null })
        .eq("id", id).select(sel);
      if (error) throw new Error(error.message);
      const v = antes as Item | null;
      if (v && v.user_id !== uid) {
        await notificar(a.db, [v.user_id], { titulo: `Escala: ${v.culto}`, corpo: `Você não está mais escalado(a) no ${v.culto}, ${diaLongo(v.inicio)}.`, tag: `escala-${id}` });
      }
      const aparelhos = await avisar(a.db, data as Item[]);
      return NextResponse.json({ ok: true, aparelhos });
    }

    if (b.acao === "editar") {
      if (!ids.length) return NextResponse.json({ erro: "Nada para editar." }, { status: 400 });
      const mud: Record<string, unknown> = {};
      if (b.inicio !== undefined) {
        if (isNaN(Date.parse(so(b.inicio)))) return NextResponse.json({ erro: "Data inválida." }, { status: 400 });
        Object.assign(mud, { inicio: so(b.inicio), lembrete_antes_em: null, lembrete_dia_em: null });
      }
      if (b.culto !== undefined) mud.culto = so(b.culto, 80) || "Culto";
      if (b.tema !== undefined) mud.tema = so(b.tema) || null;
      const { data, error } = await a.db.from("escalas").update(mud).in("id", ids).select(sel);
      if (error) throw new Error(error.message);
      for (const e of (data || []) as Item[]) {
        await notificar(a.db, [e.user_id], { titulo: `Escala atualizada: ${e.culto}`, corpo: `Agora é ${diaLongo(e.inicio)} às ${hora(e.inicio)}.${e.tema ? ` Tema: ${e.tema}.` : ""}`, tag: `escala-${e.id}` });
      }
      return NextResponse.json({ ok: true });
    }

    if (b.acao === "apagar") {
      const { data } = await a.db.from("escalas").select(sel).in("id", ids);
      const { error } = await a.db.from("escalas").delete().in("id", ids);
      if (error) throw new Error(error.message);
      for (const e of (data || []) as Item[]) {
        if (new Date(e.inicio).getTime() > Date.now()) {
          await notificar(a.db, [e.user_id], { titulo: `Escala: ${e.culto}`, corpo: `Você não está mais escalado(a) no ${e.culto}, ${diaLongo(e.inicio)}.`, tag: `escala-${e.id}` });
        }
      }
      return NextResponse.json({ ok: true });
    }

    if (b.acao === "reavisar") {
      const { data } = await a.db.from("escalas").select(sel).in("id", ids);
      const aparelhos = await avisar(a.db, (data || []) as Item[]);
      return NextResponse.json({ ok: true, aparelhos });
    }
  } catch (e) {
    return NextResponse.json({ erro: (e as Error).message }, { status: 500 });
  }
  return NextResponse.json({ erro: "Ação inválida." }, { status: 400 });
}
