"use client";
// Botão "Adicionar à agenda": no iPhone abre o Calendário, no Android o app de agenda.
// Em outros aparelhos (ou em "Outras opções"), mostra as três escolhas.
import { useState } from "react";
import { CalendarPlus } from "lucide-react";
import { Folha } from "@/components/ui";
import { linkAndroid, linkGoogle, linkIcs, plataforma, type Compromisso } from "@/lib/calendario";

const standalone = () => typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);

export default function AdicionarAgenda({ c, rotulo = "Adicionar à agenda", className = "btn sec" }: { c: Compromisso; rotulo?: string; className?: string }) {
  const [opcoes, setOpcoes] = useState(false);

  function abrirIos() {
    // No app instalado, abre no Safari (que mostra "Adicionar ao Calendário"); no navegador, na própria aba.
    if (standalone()) window.open(linkIcs(c), "_blank");
    else window.location.href = linkIcs(c);
  }
  function abrir() {
    const p = plataforma();
    if (p === "ios") return abrirIos();
    if (p === "android") { window.location.href = linkAndroid(c); return; }
    setOpcoes(true);
  }

  return (
    <>
      <button type="button" className={className} onClick={abrir}
        onContextMenu={(e) => { e.preventDefault(); setOpcoes(true); }}><CalendarPlus size={16} />{rotulo}</button>
      {opcoes && (
        <Folha aberta fechar={() => setOpcoes(false)} titulo="Adicionar à agenda">
          <div className="form">
            <button className="btn" onClick={() => { abrirIos(); setOpcoes(false); }}>Calendário do iPhone / Mac</button>
            <a className="btn sec" href={linkGoogle(c)} target="_blank" rel="noreferrer" onClick={() => setOpcoes(false)}>Google Agenda</a>
            <a className="btn sec" href={linkIcs(c)} download onClick={() => setOpcoes(false)}>Outro app (arquivo .ics)</a>
          </div>
        </Folha>
      )}
    </>
  );
}

/** Link pequeno para quem quer escolher outro calendário. */
export function OutrasAgendas({ c }: { c: Compromisso }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button type="button" className="muted peq" style={{ background: "none", border: 0, textDecoration: "underline", cursor: "pointer" }} onClick={() => setAberto(true)}>outras agendas</button>
      {aberto && (
        <Folha aberta fechar={() => setAberto(false)} titulo="Adicionar à agenda">
          <div className="form">
            <a className="btn" href={linkIcs(c)} target={standalone() ? "_blank" : undefined}>Calendário do iPhone / Mac</a>
            <a className="btn sec" href={linkGoogle(c)} target="_blank" rel="noreferrer">Google Agenda</a>
            <a className="btn sec" href={linkIcs(c)} download>Outro app (arquivo .ics)</a>
          </div>
        </Folha>
      )}
    </>
  );
}
