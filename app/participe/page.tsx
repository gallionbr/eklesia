"use client";
// Participe: próximos passos, projetos e ministérios, todos cadastrados no Painel.
import Link from "next/link";
import { ChevronRight, HandHeart, MessageCircle, ExternalLink, UserRound } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { destinoDe, fundoDe, textosParticipe, useCartoes, type Cartao } from "@/lib/cartoes";
import { icone } from "@/lib/icones";
import BarraTopo from "@/components/BarraTopo";
import { Carregando } from "@/components/ui";
import { useTexto } from "@/lib/useTexto";

function Grande({ c, botao, sempreDoar }: { c: Cartao; botao: string; sempreDoar?: boolean }) {
  const { config } = useAuth();
  const Icone = icone(c.icone);
  const d = destinoDe(c, config);
  const doar = c.doar || sempreDoar;
  return (
    <article id={c.slug} className="projeto">
      <div className="projeto-capa" style={fundoDe(c)}>
        {!c.foto_url && <Icone size={56} strokeWidth={1.2} aria-hidden />}
        <span className="hero-veu" />
        <span className="projeto-tit"><b>{c.titulo}</b>{c.sub && <span>{c.sub}</span>}</span>
      </div>
      <div className="projeto-corpo">
        {c.lider && <p className="muted peq linha" style={{ gap: 6 }}><UserRound size={14} /> Responsável: {c.lider}</p>}
        {c.texto && <p className="quebra">{c.texto}</p>}
        {(d || doar) && (
          <div className="linha" style={{ gap: 8, flexWrap: "wrap" }}>
            {d && (d.externo
              ? <a className="btn" href={d.href} target="_blank" rel="noreferrer">{c.acao === "whatsapp" ? <MessageCircle size={16} /> : <ExternalLink size={16} />}{botao}</a>
              : <Link className="btn" href={d.href}>{botao}</Link>)}
            {doar && <Link className="btn sec" href={c.doar ? `/ofertas?para=${c.doar}` : "/ofertas"}><HandHeart size={16} />Doar</Link>}
          </div>
        )}
      </div>
    </article>
  );
}

export default function Participe() {
  const tx = useTexto();
  const { config } = useAuth();
  const passos = useCartoes("passo");
  const projetos = useCartoes("projeto");
  const ministerios = useCartoes("ministerio");
  const t = textosParticipe(config);
  return (
    <main className="el-pagina">
      <BarraTopo />
      <div className="saudacao">
        <h1>{tx("participe.titulo")}</h1>
        <p>{t.sub}</p>
      </div>

      {!passos ? <Carregando /> : passos.length > 0 && (
        <section className="lista-passos">
          {passos.map((p) => {
            const d = destinoDe(p, config);
            const Icone = icone(p.icone);
            const conteudo = (
              <>
                <span className="passo-ico" style={fundoDe(p)}>{!p.foto_url && <Icone size={24} strokeWidth={1.8} aria-hidden />}</span>
                <span className="cresce"><b>{p.titulo}</b>{p.sub && <span className="muted peq">{p.sub}</span>}</span>
                {d && <ChevronRight size={20} aria-hidden />}
              </>
            );
            return d
              ? <a key={p.id} href={d.href} target={d.externo ? "_blank" : undefined} rel={d.externo ? "noreferrer" : undefined} className="passo-linha">{conteudo}</a>
              : <div key={p.id} className="passo-linha">{conteudo}</div>;
          })}
        </section>
      )}

      {!!projetos?.length && (
        <>
          <div className="saudacao" id="projetos" style={{ marginTop: 8 }}>
            <h1 style={{ fontSize: 26 }}>{t.projetos_titulo}</h1>
            {t.projetos_sub && <p>{t.projetos_sub}</p>}
          </div>
          {projetos.map((p) => <Grande key={p.id} c={p} botao="Quero ajudar" sempreDoar />)}
        </>
      )}

      {!!ministerios?.length && (
        <>
          <div className="saudacao" id="ministerios" style={{ marginTop: 8 }}>
            <h1 style={{ fontSize: 26 }}>{t.ministerios_titulo}</h1>
            {t.ministerios_sub && <p>{t.ministerios_sub}</p>}
          </div>
          {ministerios.map((m) => <Grande key={m.id} c={m} botao="Quero servir" />)}
        </>
      )}
    </main>
  );
}
