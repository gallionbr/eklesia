// Logotipo da Eklésia para os relatórios (PDF e Excel). Arquivo em /public/logo-relatorio.png (147×240).
export interface LogoRel { dataUrl: string; base64: string; w: number; h: number }
let cache: Promise<LogoRel | null> | null = null;

export function logoRelatorio(): Promise<LogoRel | null> {
  if (!cache) {
    cache = (async () => {
      try {
        const r = await fetch("/logo-relatorio.png");
        if (!r.ok) return null;
        const b = await r.blob();
        const dataUrl: string = await new Promise((ok, erro) => {
          const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = erro; fr.readAsDataURL(b);
        });
        return { dataUrl, base64: dataUrl.split(",")[1], w: 147, h: 240 };
      } catch { return null; }
    })();
  }
  return cache;
}

/** Desenha o logotipo num PDF (jsPDF), pela altura. */
export function logoNoPdf(doc: { addImage: (img: string, fmt: string, x: number, y: number, w: number, h: number) => unknown }, logo: LogoRel | null, x: number, y: number, altura: number) {
  if (!logo) return;
  try { doc.addImage(logo.dataUrl, "PNG", x, y, (altura * logo.w) / logo.h, altura); } catch { /* sem logo, segue o relatório */ }
}
