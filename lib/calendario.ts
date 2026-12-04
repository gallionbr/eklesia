// "Adicionar à agenda": abre direto o app de calendário do celular.
// iPhone: arquivo .ics servido pelo app → o iOS mostra a tela "Adicionar ao Calendário".
// Android: intent do Chrome → abre a tela de novo evento do app de agenda padrão
//          (Google Agenda, Samsung Calendário…), com o Google Agenda na web como reserva.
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
  return `/api/ics?${p}`;
}

export function linkAndroid(c: Compromisso) {
  const s = (v: string) => encodeURIComponent(v).replace(/;/g, "%3B");
  const partes = [
    "action=android.intent.action.INSERT", "type=vnd.android.cursor.item/event",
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
