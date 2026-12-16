// Cadastro da pessoa evangelizada (líderes e administradores):
// edita nome, WhatsApp, endereço e e-mail; marca como membro com a data de decisão (aceitou a Cristo);
// e, se tiver e-mail, cria o usuário dela no app. O link de acesso volta para o líder enviar pelo
// WhatsApp (o convite por e-mail do Supabase nem sempre chega), e a pessoa cria a própria senha.
import { NextResponse } from "next/server";
import { usuarioDaRequisicao, SITE } from "@/lib/dizimo/servidor/rotas";
import { normalizarZap } from "@/lib/evangelismo";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f-]{36}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const txt = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: Request) {
  const a = await usuarioDaRequisicao(req);
  if (a instanceof NextResponse) return a;
  if (!["lider", "admin"].includes(a.u.papel)) return NextResponse.json({ erro: "Só líderes e administradores." }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const id = txt(b.id, 40);
  if (!UUID.test(id)) return NextResponse.json({ erro: "Ficha inválida." }, { status: 400 });

  const nome = txt(b.nome, 120), rua = txt(b.rua, 200);
  const email = txt(b.email, 160).toLowerCase();
  const zapBruto = txt(b.whatsapp, 30), whatsapp = zapBruto ? normalizarZap(zapBruto) : "";
  const membro = b.membro === true;
  const decisao = txt(b.data_decisao, 10);
  if (!nome) return NextResponse.json({ erro: "Escreva o nome da pessoa." }, { status: 400 });
  if (!rua) return NextResponse.json({ erro: "Escreva o endereço." }, { status: 400 });
  if (email && !EMAIL.test(email)) return NextResponse.json({ erro: "Confira o e-mail." }, { status: 400 });
  if (zapBruto && !whatsapp) return NextResponse.json({ erro: "Confira o WhatsApp: DDD + número." }, { status: 400 });
  if (decisao && !/^\d{4}-\d{2}-\d{2}$/.test(decisao)) return NextResponse.json({ erro: "Data de decisão inválida." }, { status: 400 });
  if (b.criar_usuario === true && !email) return NextResponse.json({ erro: "Para criar o acesso ao app, informe o e-mail." }, { status: 400 });

  const { data: atual } = await a.db.from("evangelismo_fichas").select("id, membro_user_id").eq("id", id).maybeSingle();
  if (!atual) return NextResponse.json({ erro: "Ficha não encontrada." }, { status: 404 });
  let userId = (atual as { membro_user_id: string | null }).membro_user_id;
  let link: string | null = null, jaTinhaConta = false;

  if (b.criar_usuario === true && !userId) {
    const meta = { nome, vinculo: membro ? "membro" : "nao_membro", telefone: whatsapp ? `+55${whatsapp}` : "", data_decisao: membro ? decisao : "" };
    const r = await a.db.auth.admin.generateLink({ type: "invite", email, options: { data: meta, redirectTo: `${SITE}/perfil/editar?senha=1` } });
    if (r.error) {
      // E-mail já cadastrado: liga a ficha à conta que já existe.
      const { data: p } = await a.db.from("profiles").select("id").eq("email", email).maybeSingle();
      if (!p) return NextResponse.json({ erro: `Não foi possível criar o acesso: ${r.error.message}` }, { status: 400 });
      userId = (p as { id: string }).id; jaTinhaConta = true;
    } else {
      userId = r.data.user?.id || null;
      link = r.data.properties?.action_link || null;
    }
  }

  const { error } = await a.db.from("evangelismo_fichas").update({
    quem: nome, rua, email: email || null, whatsapp: whatsapp || null,
    membro, data_decisao: membro && decisao ? decisao : null, membro_user_id: userId,
  }).eq("id", id);
  if (error) return NextResponse.json({ erro: error.message }, { status: 500 });

  // A conta da pessoa acompanha a ficha: membro / não membro e data de decisão.
  if (userId) {
    await a.db.from("profiles").update({
      vinculo: membro ? "membro" : "nao_membro", data_decisao: membro && decisao ? decisao : null,
      ...(whatsapp ? { telefone: `+55${whatsapp}` } : {}),
    }).eq("id", userId);
  }
  return NextResponse.json({ ok: true, user_id: userId, link, ja_tinha_conta: jaTinhaConta });
}
