// Depois de salvar o Painel → Igreja: limpa o cache da configuração (nome, cores, ícones, manifest).
import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { usuarioDaRequisicao } from "@/lib/dizimo/servidor/rotas";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const a = await usuarioDaRequisicao(req, "admin");
  if (a instanceof NextResponse) return a;
  revalidateTag("config", "max");
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true });
}
