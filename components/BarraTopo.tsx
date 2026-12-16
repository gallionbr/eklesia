"use client";
// Barra do topo no estilo das abas principais: ajuda à esquerda; busca, criar (liderança) e perfil à direita.
import { useState } from "react";
import Link from "next/link";
import { CircleHelp, Search, Plus, MapPin, Clock, MessageCircle } from "lucide-react";
import { useAuth } from "@/lib/auth";
import Avatar from "./Avatar";
import { Folha } from "./ui";
import ComoChegar from "./ComoChegar";
import BuscaBiblia from "./BuscaBiblia";
import { logoDe, nomeCompleto, nomeCurto } from "@/lib/igreja";

export default function BarraTopo({ titulo }: { titulo?: string }) {
  const { perfil, isLider, config, session } = useAuth();
  const [ajuda, setAjuda] = useState(false);
  const zap = config?.whatsapp ? `https://wa.me/${config.whatsapp.replace(/\D/g, "")}` : null;
  const mapa = config?.maps_url || (config?.endereco ? `https://maps.google.com/?q=${encodeURIComponent(config.endereco)}` : null);
  return (
    <>
      <header className="barra-el">
        <button className="redondo" aria-label="Ajuda e informações" onClick={() => setAjuda(true)}><CircleHelp size={22} /></button>
        {titulo ? <span className="barra-el-tit">{titulo}</span> : <BuscaBiblia />}
        <div className="linha" style={{ gap: 8 }}>
          {isLider && <button className="redondo" aria-label="Criar" onClick={() => window.dispatchEvent(new Event("eklesia:criar"))}><Plus size={22} /></button>}
          {session
            ? <Link className="redondo av-redondo" href="/perfil" aria-label="Meu perfil"><Avatar src={perfil?.avatar_url} nome={perfil?.nome} tam={32} /></Link>
            : <Link className="btn peq" href="/entrar" style={{ minHeight: 36, borderRadius: 999 }}>Entrar</Link>}
        </div>
      </header>
      <Folha aberta={ajuda} fechar={() => setAjuda(false)} titulo={nomeCompleto(config)}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {(config?.bio || config?.slogan) && <p className="quebra" style={{ fontSize: 16, lineHeight: 1.6 }}>{config?.bio || config?.slogan}</p>}
          <div className="opcoes">
            <div className="opcao"><Clock size={22} aria-hidden /><span className="cresce"><b>Cultos</b><span className="muted peq quebra">{config?.horarios_culto || "Horários ainda não cadastrados."}</span></span></div>
            {config?.endereco && <div className="opcao"><MapPin size={22} aria-hidden /><span className="cresce"><b>Endereço</b><span className="muted peq">{config.endereco}</span></span></div>}
          </div>
          <ComoChegar />
          <Link className="btn contorno bloco" href="/explorar" onClick={() => setAjuda(false)}><Search size={16} />Pesquisar no app</Link>
          {zap && <a className="btn sec bloco" href={zap} target="_blank" rel="noreferrer"><MessageCircle size={16} />Falar com a igreja</a>}
        </div>
      </Folha>
    </>
  );
}
