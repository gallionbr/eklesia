import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { lerConfigServidor } from "@/lib/config-servidor";
import { PADRAO } from "@/lib/igreja";

// Ícones PNG do app. Usa o ícone enviado no Painel → Igreja (ou, sem ele, o logotipo);
// sem nenhum dos dois, o logotipo padrão em public/logo.svg.
const TAMANHOS: Record<string, { lado: number; margem: number }> = {
  "192.png": { lado: 192, margem: 0.1 },
  "512.png": { lado: 512, margem: 0.1 },
  "maskable-512.png": { lado: 512, margem: 0.24 },
  "apple-180.png": { lado: 180, margem: 0.1 },
  "favicon-64.png": { lado: 64, margem: 0.04 },
};

export const revalidate = 300;
export function generateStaticParams() {
  return Object.keys(TAMANHOS).map((tam) => ({ tam }));
}

async function imagem(c: Awaited<ReturnType<typeof lerConfigServidor>>): Promise<{ src: string; quadrado: boolean; w: number; h: number }> {
  const url = c?.icone_url || c?.logo_url;
  if (url) {
    try {
      const r = await fetch(url, { next: { revalidate: 300, tags: ["config"] } });
      if (r.ok) {
        const tipo = r.headers.get("content-type") || "image/png";
        const b = Buffer.from(await r.arrayBuffer());
        return { src: `data:${tipo};base64,${b.toString("base64")}`, quadrado: !!c?.icone_url, w: 1, h: 1 };
      }
    } catch { /* usa o padrão */ }
  }
  const svg = await readFile(path.join(process.cwd(), "public", "logo.svg"), "utf8");
  return { src: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`, quadrado: false, w: 496, h: 800 };
}

export async function GET(_req: Request, ctx: { params: Promise<{ tam: string }> }) {
  const { tam } = await ctx.params;
  const t = TAMANHOS[tam];
  if (!t) return new Response("Não encontrado", { status: 404 });
  const c = await lerConfigServidor();
  const img = await imagem(c);
  const lado = Math.round(t.lado * (1 - 2 * t.margem));
  const fundo = tam.startsWith("favicon") ? "transparent" : c?.icone_fundo || PADRAO.fundoIcone;
  // Ícone quadrado: ocupa a área toda (menos a margem do "maskable"); logotipo: cabe pela altura.
  const caixa = img.quadrado
    ? { width: tam.startsWith("maskable") ? lado : t.lado, height: tam.startsWith("maskable") ? lado : t.lado }
    : { width: lado, height: lado };
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: fundo }}>
        <img src={img.src} width={caixa.width} height={caixa.height} style={{ objectFit: "contain" }} alt="" />
      </div>
    ),
    { width: t.lado, height: t.lado }
  );
}
