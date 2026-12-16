// Logotipo da igreja para os relatórios (PDF e Excel): o do Painel → Igreja, ou o padrão.
export interface LogoRel { dataUrl: string; base64: string; w: number; h: number; formato: "PNG" | "JPEG" }
const PADRAO = "/logo-relatorio.png";
let urlAtual: string | null = null;
let cache: { url: string; p: Promise<LogoRel | null> } | null = null;

/** O app avisa qual é o logotipo atual (vem da configuração da igreja). */
export function definirLogoRelatorio(url: string | null) { urlAtual = url; }

async function carregar(url: string): Promise<LogoRel | null> {
  const r = await fetch(url);
  if (!r.ok) return null;
  const b = await r.blob();
  const dataUrl: string = await new Promise((ok, erro) => {
    const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = erro; fr.readAsDataURL(b);
  });
  // Tamanho real da imagem (para manter a proporção no PDF).
  let w = 147, h = 240;
  if (typeof Image !== "undefined") {
    await new Promise<void>((ok) => { const i = new Image(); i.onload = () => { w = i.naturalWidth || w; h = i.naturalHeight || h; ok(); }; i.onerror = () => ok(); i.src = dataUrl; });
  }
  const formato = /image\/jpe?g/.test(dataUrl.slice(0, 30)) ? "JPEG" : "PNG";
  if (!/image\/(png|jpe?g)/.test(dataUrl.slice(0, 30))) return null;   // SVG/WebP não entram no PDF
  return { dataUrl, base64: dataUrl.split(",")[1], w, h, formato };
}

export function logoRelatorio(): Promise<LogoRel | null> {
  const url = urlAtual || PADRAO;
  if (!cache || cache.url !== url) {
    cache = { url, p: carregar(url).then((l) => l || (url !== PADRAO ? carregar(PADRAO) : null)).catch(() => (url !== PADRAO ? carregar(PADRAO).catch(() => null) : null)) };
  }
  return cache.p;
}

/** Desenha o logotipo num PDF (jsPDF), cabendo numa caixa (altura máx.; largura máx. = altura). */
export function logoNoPdf(doc: { addImage: (img: string, fmt: string, x: number, y: number, w: number, h: number) => unknown }, logo: LogoRel | null, x: number, y: number, altura: number) {
  if (!logo) return;
  let h = altura, w = (altura * logo.w) / logo.h;
  if (w > altura) { w = altura; h = (altura * logo.h) / logo.w; }
  try { doc.addImage(logo.dataUrl, logo.formato, x + (altura * 0.6 - w) / 2 > x ? x : x, y + (altura - h) / 2, w, h); } catch { /* sem logo, segue o relatório */ }
}
