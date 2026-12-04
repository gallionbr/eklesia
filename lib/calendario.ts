// Adicionar à agenda do celular.
// Calendário iPhone / Mac: arquivo .ics servido pelo app → "Adicionar ao Calendário".
// Google Agenda: no Android, intent do Chrome que abre o app Google Agenda já preenchido
//                (o site do Google Agenda é a reserva); nos outros aparelhos, o site.
export interface Compromisso { uid: string; titulo: string; inicio: string; fim?: string | null; local?: string | null; descricao?: string | null }

const fimDe = (c: Compromisso) => c.fim || new Date(new Date(c.inicio).getTime() + 2 * 3600e3).toISOString();
const utc = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function linkGoogle(c: Compromisso) {
  const p = new URLSearchParams({ action: "TEMPLATE", text: c.titulo, dates: `${utc(c.inicio)}/${utc(fimDe(c))}`, details: c.descricao || "", location: c.local || "" });
  return `https://calendar.google.com/calendar/render?${p}`;
}

export function linkIcs(c: Compromisso) {
  const p = new URLSearchParams({ uid: c.uid, t: c.titulo, i: c.inicio, f: fimDe(c) });
  if (c.local) p.set("l", c.local);
  if (c.descricao) p.set("d", c.descricao.slice(0, 600));
  const nome = c.uid.replace(/[^\w-]/g, "").slice(0, 60) || "evento";
  return `/api/ics/${nome}.ics?${p}`;
}

export function linkAndroid(c: Compromisso, pacote?: string) {
  const s = (v: string) => encodeURIComponent(v).replace(/;/g, "%3B");
  const partes = [
    "action=android.intent.action.INSERT", "type=vnd.android.cursor.item/event", ...(pacote ? [`package=${pacote}`] : []),
    `S.title=${s(c.titulo)}`, `l.beginTime=${new Date(c.inicio).getTime()}`, `l.endTime=${new Date(fimDe(c)).getTime()}`,
    ...(c.local ? [`S.eventLocation=${s(c.local)}`] : []), ...(c.descricao ? [`S.description=${s(c.descricao.slice(0, 600))}`] : []),
    `S.browser_fallback_url=${s(linkGoogle(c))}`,
  ];
  return `intent://#Intent;${partes.join(";")};end`;
}

export type Plataforma = "ios" | "android" | "outro";
export function plataforma(): Plataforma {
  if (typeof navigator === "undefined") return "outro";
  const ua = navigator.userAgent;
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/android/i.test(ua)) return "android";
  return "outro";
}
