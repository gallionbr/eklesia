"use client";
// Destaque da Início no estilo stories: barras de progresso no topo, avança sozinho,
// toque à direita/esquerda para passar/voltar, segure para pausar, arraste para os lados.
// Ordem: culto ao vivo, banners do Painel e os vídeos mais recentes do YouTube.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Pause, Play, Radio } from "lucide-react";
import { capaGrande, capaMedia, type Video } from "@/lib/youtube";
import type { Banner } from "@/lib/types";

interface Slide { id: string | null; vertical?: boolean; titulo: string; rotulo: string; aoVivo?: boolean; href: string; imagem?: string; botao?: string | null; externo?: boolean; quando?: string }

const DURACAO = 6000;

function haQuanto(iso?: string) {
  if (!iso) return "";
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (d <= 0) return "hoje";
  if (d === 1) return "ontem";
  if (d < 7) return `há ${d} dias`;
  if (d < 30) return `há ${Math.floor(d / 7)} sem.`;
  return new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
}

export default function HeroCarrossel({ videos, aoVivo, reserva, capa, banners = [], qtdVideos = 12, excluir = [], rotulo = "Mensagem", logo, tipos = {} }: {
  videos: Video[]; aoVivo: string | null; reserva: string; capa?: string | null;
  banners?: Banner[]; qtdVideos?: number; excluir?: string[]; rotulo?: string; logo?: string; tipos?: Record<string, string>;
}) {
  const sermoes = videos.filter((v) => !excluir.includes(v.tipo)).slice(0, qtdVideos);
  const slides: Slide[] = [
    ...(aoVivo ? [{ id: aoVivo === "url" ? null : aoVivo, titulo: "Culto ao vivo", rotulo: "", aoVivo: true, href: "/assistir" }] : []),
    ...banners.map((b) => ({
      id: null, titulo: b.titulo || "", rotulo: b.rotulo || "", imagem: b.imagem_url, botao: b.botao,
      href: b.link || "#", externo: !!b.link && /^https?:/.test(b.link),
    })),
    ...sermoes.map((v, i) => ({ id: v.id, vertical: v.vertical, titulo: v.titulo, rotulo: i === 0 ? "Mais recente" : tipos[v.tipo] || rotulo, href: `/assistir?v=${v.id}`, quando: v.publicado })),
  ];
  if (!slides.length) slides.push({ id: null, titulo: reserva, rotulo: "Bem-vindo", href: "/assistir" });
  const n = slides.length;

  const [atual, setAtual] = useState(0);
  const [pausa, setPausa] = useState(false);
  const toque = useRef<{ x: number; y: number; t: number } | null>(null);
  const segurando = useRef<ReturnType<typeof setTimeout> | null>(null);
  const segurou = useRef(false);

  useEffect(() => { if (atual >= n) setAtual(0); }, [n, atual]);
  const ir = useCallback((d: number) => setAtual((a) => (a + d + n) % n), [n]);

  // Avança sozinho (a barra do slide atual enche em DURACAO); a pausa congela.
  useEffect(() => {
    if (n < 2 || pausa) return;
    const t = setTimeout(() => ir(1), DURACAO);
    return () => clearTimeout(t);
  }, [atual, pausa, n, ir]);

  // Pré-carrega a próxima capa.
  useEffect(() => {
    const p = slides[(atual + 1) % n];
    if (p?.id && !p.imagem) { const i = new Image(); i.src = capaGrande(p.id); }
  }, [atual]); // eslint-disable-line react-hooks/exhaustive-deps

  function inicio(e: React.PointerEvent) {
    if ((e.target as HTMLElement).closest("a,button")) return;
    toque.current = { x: e.clientX, y: e.clientY, t: Date.now() };
    segurou.current = false;
    segurando.current = setTimeout(() => { segurou.current = true; setPausa(true); }, 220);
  }
  function fim(e: React.PointerEvent) {
    if (segurando.current) clearTimeout(segurando.current);
    const t = toque.current;
    toque.current = null;
    if (!t) return;
    if (segurou.current) { setPausa(false); return; }
    const dx = e.clientX - t.x, dy = e.clientY - t.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { ir(dx < 0 ? 1 : -1); return; }
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      ir(e.clientX - r.left < r.width * 0.3 ? -1 : 1);
    }
  }

  const s = slides[Math.min(atual, n - 1)];
  return (
    <div className="hero-stories" onPointerDown={inicio} onPointerUp={fim} onPointerCancel={() => { toque.current = null; setPausa(false); }}
      onContextMenu={(e) => e.preventDefault()}>
      <div className="hero">
        {s.imagem ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={s.imagem} src={s.imagem} alt="" draggable={false} />
        ) : s.id ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={s.id} src={capaGrande(s.id)} alt="" draggable={false} className={s.vertical ? "capa-vertical" : undefined} onError={(e) => {
            const img = e.target as HTMLImageElement;
            if (img.src.includes("hqdefault")) img.style.display = "none"; else img.src = capaMedia(s.id!);
          }} />
        ) : capa ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={capa} alt="" draggable={false} />
        ) : null}
        <span className="hero-veu topo" />
        {(!s.imagem || s.titulo || s.rotulo || s.botao) && <span className="hero-veu" />}

        {n > 1 && (
          <div className="stories-barras" aria-hidden>
            {slides.map((_, i) => (
              <span key={i}><i className={i < atual ? "cheia" : i === atual ? `anda${pausa ? " parada" : ""}` : ""}
                style={i === atual ? { animationDuration: `${DURACAO}ms` } : undefined} key={i === atual ? `a${atual}` : i} /></span>
            ))}
          </div>
        )}
        <div className="stories-cab">
          {logo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" className="stories-logo" />
          )}
          <span className="cresce">{s.aoVivo ? "Ao vivo" : s.rotulo || "Destaque"}{s.quando ? <small> · {haQuanto(s.quando)}</small> : null}</span>
          {n > 1 && <button type="button" className="stories-pausa" aria-label={pausa ? "Continuar" : "Pausar"} onClick={() => setPausa(!pausa)}>
            {pausa ? <Play size={16} fill="currentColor" /> : <Pause size={16} fill="currentColor" />}
          </button>}
        </div>

        <span className="hero-txt">
          {s.aoVivo && <span className="selo-aovivo"><Radio size={14} /> AO VIVO AGORA</span>}
          {s.titulo && <b>{s.titulo}</b>}
          {s.imagem
            ? (s.botao && s.href !== "#" ? <Link className="hero-btn" href={s.href} target={s.externo ? "_blank" : undefined} rel={s.externo ? "noreferrer" : undefined}>{s.botao}</Link> : null)
            : <Link className="hero-btn" href={s.href}><Play size={16} fill="currentColor" /> Assistir</Link>}
        </span>
      </div>
      {n > 1 && <span className="stories-contador" aria-live="polite">{atual + 1}/{n}</span>}
    </div>
  );
}
