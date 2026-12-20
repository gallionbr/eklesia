// Vídeos do canal da Eklésia no YouTube (sem chave de API): feed RSS público do canal
// + checagem de transmissão ao vivo. Fica em cache por alguns minutos.

import { NextResponse } from "next/server";

import { dbServico } from "@/lib/dizimo/servidor/rotas";

// Dinâmico (nunca congela um resultado vazio do build); a CDN guarda 10 min só quando deu certo.
export const dynamic = "force-dynamic";

import { canalYoutube, classificar, tiposVideo, type TipoVideo } from "@/lib/conteudo";
import type { Config } from "@/lib/types";
const CABECALHOS = { "Accept-Language": "pt-BR,pt;q=0.9", "User-Agent": "Mozilla/5.0 (compatible; EklesiaApp/1.0)" };

export interface Video {
  id: string; titulo: string; publicado: string; capa: string; descricao: string; views: number;
  tipo: string;
}

const ENTIDADES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
const texto = (s = "") => s.replace(/&(amp|lt|gt|quot|#39);/g, (m) => ENTIDADES[m] || m).trim();
const tag = (xml: string, nome: string) => xml.match(new RegExp(`<${nome}[^>]*>([\\s\\S]*?)</${nome}>`))?.[1] || "";


/** Canal e tipos de vídeo vêm do Painel (config.youtube e config.video_tipos). */
async function lerPainel(): Promise<{ handle?: string; id?: string; tipos: TipoVideo[] }> {
  const { data } = (await dbServico()?.from("config").select("youtube, video_tipos").eq("id", 1).maybeSingle()) || { data: null };
  const c = data as Partial<Config> | null;
  const canal = canalYoutube(c?.youtube) || (process.env.YOUTUBE_CHANNEL_ID ? { id: process.env.YOUTUBE_CHANNEL_ID } : process.env.YOUTUBE_HANDLE ? { handle: process.env.YOUTUBE_HANDLE } : {});
  return { ...canal, tipos: tiposVideo(c) };
}

async function idDoCanal(p: { handle?: string; id?: string }): Promise<string> {
  if (p.id) return p.id;
  const HANDLE = p.handle;
  if (!HANDLE) throw new Error("Informe o canal do YouTube no Painel → Igreja.");
  for (const url of [`https://www.youtube.com/@${HANDLE}`, `https://www.youtube.com/${HANDLE}`]) {
    const r = await fetch(url, { headers: CABECALHOS, next: { revalidate: 86400 } }).catch(() => null);
    const html = r?.ok ? await r.text() : "";
    const id = html.match(/"externalId":"(UC[\w-]{22})"/)?.[1] || html.match(/youtube\.com\/channel\/(UC[\w-]{22})/)?.[1];
    if (id) return id;
  }
  throw new Error("Canal do YouTube não encontrado.");
}

async function aoVivo(canal: string): Promise<string | null> {
  const r = await fetch(`https://www.youtube.com/channel/${canal}/live`, { headers: CABECALHOS, next: { revalidate: 120 } }).catch(() => null);
  const html = r?.ok ? await r.text() : "";
  if (!/"isLiveNow":true/.test(html)) return null;
  return html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/)?.[1] || null;
}

/** Feed RSS do canal (às vezes o YouTube responde 404/500 por instantes: tenta de novo). */
async function lerFeed(canal: string): Promise<string> {
  for (let t = 0; t < 3; t++) {
    const r = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${canal}&t=${Date.now()}`, { headers: CABECALHOS, cache: "no-store" }).catch(() => null);
    const xml = r?.ok ? await r.text() : "";
    if (xml.includes("<entry>")) return xml;
    await new Promise((ok) => setTimeout(ok, 500 * (t + 1)));
  }
  return "";
}

export async function GET() {
  try {
    const painel = await lerPainel();
    const canal = await idDoCanal(painel);
    const [feed, live] = await Promise.all([lerFeed(canal), aoVivo(canal)]);
    const videos: Video[] = feed.split("<entry>").slice(1).map((e) => {
      const titulo = texto(tag(e, "title"));
      const descricao = texto(tag(e, "media:description"));
      return {
        id: tag(e, "yt:videoId"),
        titulo,
        publicado: tag(e, "published"),
        capa: e.match(/<media:thumbnail url="([^"]+)"/)?.[1] || "",
        descricao: descricao.slice(0, 400),
        views: Number(e.match(/<media:statistics views="(\d+)"/)?.[1] || 0),
        tipo: classificar(titulo, descricao, painel.tipos),
        vertical: e.includes("/shorts/"),
      };
    }).filter((v) => v.id);
    const db = dbServico();
    const corpo = { canal, url: painel.handle ? `https://www.youtube.com/@${painel.handle}` : `https://www.youtube.com/channel/${canal}`, aoVivo: live, videos };
    if (videos.length) {
      await db?.from("cache_json").upsert({ chave: "youtube", dados: corpo, atualizado_em: new Date().toISOString() });
      return NextResponse.json(corpo, { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } });
    }
    // YouTube falhou agora: usa a última lista boa (com o "ao vivo" atual).
    const { data } = (await db?.from("cache_json").select("dados").eq("chave", "youtube").maybeSingle()) || { data: null };
    const antigo = (data as { dados?: typeof corpo } | null)?.dados;
    return NextResponse.json(antigo && antigo.canal === canal ? { ...antigo, aoVivo: live } : corpo, { headers: { "Cache-Control": "public, s-maxage=60" } });
  } catch (e) {
    const db = dbServico();
    const { data } = (await db?.from("cache_json").select("dados").eq("chave", "youtube").maybeSingle()) || { data: null };
    const antigo = (data as { dados?: unknown } | null)?.dados;
    if (antigo) return NextResponse.json(antigo, { headers: { "Cache-Control": "public, s-maxage=60" } });
    return NextResponse.json({ erro: (e as Error).message, videos: [] }, { status: 502 });
  }
}
