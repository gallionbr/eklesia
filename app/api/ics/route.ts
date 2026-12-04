// Gera o arquivo de calendário (.ics) de um compromisso. No iPhone, abrir este link mostra
// direto a tela "Adicionar ao Calendário". Os dados vêm no próprio link (nada é lido do banco).
import { NextResponse } from "next/server";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
const utc = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
// Linhas de no máximo 75 bytes (RFC 5545), sem quebrar acentos.
function dobrar(l: string) {
  const out: string[] = []; let atual = "", tam = 0;
  for (const ch of l) {
    const b = Buffer.byteLength(ch);
    if (tam + b > (out.length ? 74 : 75)) { out.push(atual); atual = ""; tam = 0; }
    atual += ch; tam += b;
  }
  out.push(atual);
  return out.join("\r\n ");
}

export function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const ini = new Date(q.get("i") || ""), fim = new Date(q.get("f") || "");
  const titulo = (q.get("t") || "").slice(0, 150);
  if (!titulo || isNaN(ini.getTime())) return NextResponse.json({ erro: "Compromisso inválido." }, { status: 400 });
  const termino = isNaN(fim.getTime()) || fim <= ini ? new Date(ini.getTime() + 2 * 3600e3) : fim;
  const uid = (q.get("uid") || utc(ini)).replace(/[^\w.-]/g, "").slice(0, 80);
  const local = (q.get("l") || "").slice(0, 200), desc = (q.get("d") || "").slice(0, 600);
  const linhas = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Eklesia//App//PT", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT", `UID:${uid}@eklesia.international`, `DTSTAMP:${utc(new Date())}`, `DTSTART:${utc(ini)}`, `DTEND:${utc(termino)}`,
    `SUMMARY:${esc(titulo)}`, ...(local ? [`LOCATION:${esc(local)}`] : []), ...(desc ? [`DESCRIPTION:${esc(desc)}`] : []),
    "URL:https://eklesia.international",
    "BEGIN:VALARM", "TRIGGER:-PT1H", "ACTION:DISPLAY", `DESCRIPTION:${esc(titulo)}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].map(dobrar);
  return new NextResponse(linhas.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="${uid.slice(0, 40) || "evento"}.ics"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
