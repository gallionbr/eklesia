// Ficha de cada casa visitada no evangelismo. Página pública: qualquer pessoa com o link envia,
// mas ninguém de fora lê. A ficha entra com service role; o aparelho recebe uma chave que só serve
// para marcar "convite enviado" naquela ficha.

import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { dbServico } from "@/lib/dizimo/servidor/rotas";
import { normalizarZap } from "@/lib/evangelismo";

export const dynamic = "force-dynamic";

const LIMITE = 40; // fichas por aparelho/rede a cada 15 minutos

const txt = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function origem(req: Request): string {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "?";
  return createHash("sha256").update(`evangelismo:${ip}`).digest("hex").slice(0, 32);
}

export async function POST(req: Request) {
  const db = dbServico();
  if (!db) return NextResponse.json({ erro: "O sistema ainda não está configurado. Use a ficha de papel." }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (txt(b.site, 50)) return NextResponse.json({ ok: true }); // campo-isca: robôs preenchem

  const setor = Number(b.setor);
  const rua = txt(b.rua, 160);
  const quem = txt(b.quem, 80);
  const zapBruto = txt(b.whatsapp, 30);
  const whatsapp = normalizarZap(zapBruto);
  const consentiu = b.consentiu === true;
  if (!(Number.isInteger(setor) && setor >= 0 && setor <= 12)) return NextResponse.json({ erro: "Escolha o setor." }, { status: 400 });
  if (rua.length < 2) return NextResponse.json({ erro: "Escreva a rua e o número da casa." }, { status: 400 });
  if (zapBruto && !whatsapp) return NextResponse.json({ erro: "Confira o WhatsApp: DDD + número." }, { status: 400 });
  if (whatsapp && !consentiu) return NextResponse.json({ erro: "Marque que a pessoa autorizou o contato pelo WhatsApp." }, { status: 400 });

  const hash = origem(req);
  const desde = new Date(Date.now() - 15 * 60e3).toISOString();
  const { count } = await db.from("evangelismo_fichas").select("id", { count: "exact", head: true }).eq("origem_hash", hash).gte("criado_em", desde);
  if ((count || 0) >= LIMITE) return NextResponse.json({ erro: "Muitas fichas em sequência. Espere alguns minutos e tente de novo." }, { status: 429 });

  const aceita = b.aceita_voltar === true ? true : b.aceita_voltar === false ? false : null;
  const { data, error } = await db.from("evangelismo_fichas").insert({
    setor, rua,
    trio: txt(b.trio, 120) || null,
    quem: quem || null,
    whatsapp: whatsapp || null,
    pedido: txt(b.pedido, 600) || null,
    aceita_voltar: aceita,
    consentiu: Boolean(whatsapp) && consentiu,
    origem_hash: hash,
  }).select("id, chave").single();
  if (error || !data) return NextResponse.json({ erro: "Não foi possível salvar. Anote na ficha de papel e tente de novo depois." }, { status: 500 });
  return NextResponse.json({ id: data.id, chave: data.chave });
}

/** Marca "convite enviado" na ficha criada por este aparelho. */
export async function PATCH(req: Request) {
  const db = dbServico();
  if (!db) return NextResponse.json({ erro: "Sistema não configurado." }, { status: 503 });
  const b = (await req.json().catch(() => ({}))) as { id?: string; chave?: string };
  const uuid = /^[0-9a-f-]{36}$/i;
  if (!uuid.test(b.id || "") || !uuid.test(b.chave || "")) return NextResponse.json({ erro: "Ficha inválida." }, { status: 400 });
  const { error } = await db.from("evangelismo_fichas").update({ convite_enviado: true }).match({ id: b.id, chave: b.chave });
  if (error) return NextResponse.json({ erro: "Não foi possível marcar." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
