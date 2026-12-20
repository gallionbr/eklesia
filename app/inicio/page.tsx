"use client";
// Início em vitrine: destaque grande (ao vivo ou última mensagem) e faixas horizontais
// com agenda, próximos passos, mensagens, novidades da liderança e projetos.
import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, MapPin, Play, Radio, Clock } from "lucide-react";
import { sb } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import type { Banner, Evento, Post } from "@/lib/types";
import { inicioCfg, tiposVideo, tituloSecao, type IdSecao } from "@/lib/conteudo";
import { useYoutube, capaGrande, capaMedia } from "@/lib/youtube";
import { destinoDe, fundoDe, useCartoes } from "@/lib/cartoes";
import { CartaoQuiz } from "@/components/Quiz";
import { icone } from "@/lib/icones";
import BarraTopo from "@/components/BarraTopo";
import ComoChegar from "@/components/ComoChegar";
import HeroCarrossel from "@/components/HeroCarrossel";
import Aniversariantes from "@/components/Aniversariantes";
import ProximaEscala from "@/components/ProximaEscala";
import { logoDe, nomeCompleto, nomeCurto } from "@/lib/igreja";
import { useTexto } from "@/lib/useTexto";

const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", timeZone: "America/Fortaleza" });
const mes = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { month: "short", timeZone: "America/Fortaleza" }).replace(".", "");
const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Fortaleza" });

function Faixa({ titulo, href, children }: { titulo: string; href?: string; children: React.ReactNode }) {
  return (
    <section className="faixa">
      <div className="faixa-tit">
        <h2>{titulo}</h2>
        {href && <Link href={href} aria-label={`Ver tudo: ${titulo}`}>Ver tudo <ChevronRight size={16} /></Link>}
      </div>
      <div className="faixa-rolo">{children}</div>
    </section>
  );
}

export default function Inicio() {
  const tx = useTexto();
  const { config, perfil, session } = useAuth();
  const yt = useYoutube();
  const passos = useCartoes("passo");
  const projetos = useCartoes("projeto");
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);

  useEffect(() => {
    sb().from("eventos").select("*").gte("inicio", new Date().toISOString()).order("inicio").limit(10)
      .then(({ data }) => setEventos((data as Evento[]) || []));
    sb().from("posts").select("*").order("criado_em", { ascending: false }).limit(12)
      .then(({ data }) => setPosts((data as Post[]) || []));
    const agora = new Date().toISOString();
    sb().from("banners").select("*").eq("ativo", true).order("ordem").order("criado_em")
      .then(({ data }) => setBanners(((data as Banner[]) || []).filter((b) => (!b.inicio || b.inicio <= agora) && (!b.fim || b.fim >= agora))));
  }, []);

  const primeiroNome = perfil?.nome?.split(" ")[0];
  const mapa = config?.maps_url || (config?.endereco ? `https://maps.google.com/?q=${encodeURIComponent(config.endereco)}` : null);

  const ini = inicioCfg(config);
  const t = (id: IdSecao) => tituloSecao(ini.secoes.find((x) => x.id === id) || { id, titulo: "", visivel: true }, config);
  const secoes: Record<IdSecao, React.ReactNode> = {
    escala: <ProximaEscala />,
    aniversariantes: session ? <Aniversariantes /> : null,
    quiz: <section className="faixa"><div className="faixa-tit"><h2>{t("quiz")}</h2></div><div style={{ padding: "0 16px" }}><CartaoQuiz /></div></section>,
    agenda: (
      <>
        {eventos.length > 0 && (
        <Faixa titulo={t("agenda")} href="/agenda">
          {eventos.map((e) => e.banner_url ? (
            <Link key={e.id} href={`/agenda/${e.id}`} className="cartao-ev com-banner">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={e.banner_url} alt="" loading="lazy" />
              <span className="hero-veu" />
              <span className="data"><b>{dia(e.inicio)}</b>{mes(e.inicio)}</span>
              <span className="ev-txt">
                <b className="tit">{e.titulo}</b>
                <span className="muted peq"><Clock size={12} /> {hora(e.inicio)}{e.local ? ` · ${e.local}` : ""}</span>
              </span>
            </Link>
          ) : (
            <Link key={e.id} href={`/agenda/${e.id}`} className="cartao-ev">
              <span className="data"><b>{dia(e.inicio)}</b>{mes(e.inicio)}</span>
              <b className="tit">{e.titulo}</b>
              <span className="muted peq"><Clock size={12} /> {hora(e.inicio)}{e.local ? ` · ${e.local}` : ""}</span>
            </Link>
          ))}
        </Faixa>
      )}
      </>
    ),
    passos: passos?.length ? (
      <Faixa titulo={t("passos")} href="/participe">
        {passos.map((p) => {
          const d = destinoDe(p, config);
          const Icone = icone(p.icone);
          return (
            <a key={p.id} href={d?.href || "/participe"} target={d?.externo ? "_blank" : undefined} rel={d?.externo ? "noreferrer" : undefined}
              className="cartao-passo" style={fundoDe(p)}>
              {p.foto_url ? <span /> : <Icone size={30} strokeWidth={1.6} aria-hidden />}
              <b>{p.titulo}</b>
              {p.sub && <span>{p.sub}</span>}
            </a>
          );
        })}
      </Faixa>
    ) : null,
    mensagens: (
      <>
        {!!yt?.videos?.length && (
        <Faixa titulo={t("mensagens")} href="/assistir">
          {yt.videos.slice(0, 8).map((v) => (
            <Link key={v.id} href={`/assistir?v=${v.id}`} className="cartao-video">
              <span className="capa">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={v.capa || capaMedia(v.id)} alt="" loading="lazy" />
                <Play size={20} fill="currentColor" aria-hidden />
              </span>
              <b>{v.titulo}</b>
            </Link>
          ))}
        </Faixa>
      )}
      </>
    ),
    novidades: (
      <>
        {posts.length > 0 && (
        <Faixa titulo={t("novidades")}>
          {posts.map((p) => {
            const m = p.midias?.[0];
            return (
              <Link key={p.id} href={`/post/${p.id}`} className="cartao-novo">
                {m ? (
                  m.tipo === "video"
                    ? <video src={m.url} muted playsInline preload="metadata" />
                    // eslint-disable-next-line @next/next/no-img-element
                    : <img src={m.url} alt="" loading="lazy" />
                ) : <span className="sem-foto" />}
                <span className="hero-veu" />
                <span className="legenda">{p.legenda || "Ver publicação"}</span>
              </Link>
            );
          })}
        </Faixa>
      )}
      </>
    ),
    projetos: projetos?.length ? (
      <Faixa titulo={t("projetos")} href="/participe#projetos">
        {projetos.map((p) => {
          const Icone = icone(p.icone);
          return (
            <Link key={p.id} href={`/participe#${p.slug}`} className="cartao-passo largo" style={fundoDe(p)}>
              {p.foto_url ? <span /> : <Icone size={30} strokeWidth={1.6} aria-hidden />}
              <b>{p.titulo}</b>
              {p.sub && <span>{p.sub}</span>}
            </Link>
          );
        })}
      </Faixa>
    ) : null,
    visite: (
      <>
        <section className="visite">
        <h2>{t("visite")}</h2>
        <p className="quebra">{config?.horarios_culto || "Horários dos cultos em breve."}</p>
        {config?.endereco && <p className="muted">{config.endereco}</p>}
        <ComoChegar />
      </section>
      </>
    ),
  };

  return (
    <main className="el-pagina">
      <BarraTopo />

      <div className="saudacao">
        <p>{primeiroNome ? tx("inicio.ola", { nome: primeiroNome }) : tx("inicio.bemvindo")}</p>
        <h1>{nomeCompleto(config)}</h1>
      </div>

      <HeroCarrossel videos={yt?.videos || []} aoVivo={yt?.aoVivo || (config?.ao_vivo ? "url" : null)}
        reserva={config?.slogan || `Bem-vindo à ${nomeCurto(config)}`} capa={config?.capas?.igreja}
        banners={banners} qtdVideos={ini.destaque.videos} excluir={ini.destaque.excluir} rotulo={ini.destaque.rotulo} logo={logoDe(config)}
        tipos={Object.fromEntries(tiposVideo(config).map((t) => [t.id, t.rotulo]))} />

      {ini.secoes.filter((x) => x.visivel).map((x) => <Fragment key={x.id}>{secoes[x.id]}</Fragment>)}
    </main>
  );
}
