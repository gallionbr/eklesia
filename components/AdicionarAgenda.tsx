"use client";
// Dois botões diretos: "Google Agenda" e "Calendário iPhone / Mac".
// Google Agenda: no Android abre o app (com o site como reserva); nos outros, o site.
// Calendário iPhone / Mac: arquivo .ics que o iOS/macOS abre em "Adicionar ao Calendário".
import { CalendarPlus } from "lucide-react";
import { linkAndroid, linkGoogle, linkIcs, plataforma, type Compromisso } from "@/lib/calendario";

const standalone = () => typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);

export default function AdicionarAgenda({ c, pequeno }: { c: Compromisso; pequeno?: boolean; bloco?: boolean }) {
  const cls = `btn sec${pequeno ? " peq" : ""}`;
  // No modo pequeno (listas), sem ícone e fonte menor para caber lado a lado num celular.
  const estilo: React.CSSProperties = pequeno ? { whiteSpace: "nowrap", paddingInline: 8, fontSize: 13, minWidth: 0 } : { whiteSpace: "nowrap", paddingInline: 10, minWidth: 0 };
  function google() {
    if (plataforma() === "android") window.location.href = linkAndroid(c, "com.google.android.calendar");
    else window.open(linkGoogle(c), "_blank", "noopener");
  }
  function apple() {
    // No app instalado, abre no Safari (que mostra "Adicionar ao Calendário"); no navegador, na própria aba.
    if (standalone()) window.open(linkIcs(c), "_blank");
    else window.location.href = linkIcs(c);
  }
  return (
    // Sempre lado a lado, ocupando a linha toda.
    <div style={{ display: "flex", gap: 8, width: "100%", flexBasis: "100%" }}>
      <button type="button" className={cls} style={{ ...estilo, flex: 1 }} onClick={google}>{!pequeno && <CalendarPlus size={16} />}Google Agenda</button>
      <button type="button" className={cls} style={{ ...estilo, flex: 1.4 }} onClick={apple}>{!pequeno && <CalendarPlus size={16} />}Calendário iPhone / Mac</button>
    </div>
  );
}
