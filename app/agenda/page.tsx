"use client";
import { useCallback, useEffect, useState } from "react";
import { MapPin, Clock, Users } from "lucide-react";
import AdicionarAgenda from "@/components/AdicionarAgenda";
import { sb, msgErro } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { semConta } from "@/lib/auth";
import type { Evento } from "@/lib/types";
import { diaMes, diaSemana, hora } from "@/lib/format";
import { Carregando, Topo, Vazio, toast } from "@/components/ui";
import { useTexto } from "@/lib/useTexto";

export default function Agenda() {
  const tx = useTexto();
  const { session } = useAuth();
  const [eventos, setEventos] = useState<Evento[] | null>(null);
  const [inscritos, setInscritos] = useState<Record<string, number>>({});
  const [minhas, setMinhas] = useState<Set<string>>(new Set());
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [passados, setPassados] = useState(false);

  const carregar = useCallback(async () => {
    const agora = new Date().toISOString();
    let q = sb().from("eventos").select("*");
    q = passados ? q.lt("inicio", agora).order("inicio", { ascending: false }).limit(30) : q.gte("inicio", agora).order("inicio");
    const [e, c, m] = await Promise.all([
      q,
      sb().rpc("inscritos_por_evento"),
      session ? sb().from("inscricoes").select("evento_id").eq("user_id", session.user.id).eq("status", "confirmada") : Promise.resolve({ data: [] }),
    ]);
    setEventos((e.data as Evento[]) || []);
    setInscritos(Object.fromEntries(((c.data as { evento_id: string; total: number }[]) || []).map((r) => [r.evento_id, Number(r.total)])));
    setMinhas(new Set(((m.data as { evento_id: string }[]) || []).map((r) => r.evento_id)));
  }, [session, passados]);

  useEffect(() => { carregar(); }, [carregar]);

  useEffect(() => {
    if (eventos && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: "center" });
  }, [eventos]);

  async function alternar(e: Evento) {
    if (semConta("para se inscrever nos eventos")) return;
    setOcupado(e.id);
    try {
      if (minhas.has(e.id)) {
        const { error } = await sb().from("inscricoes").delete().match({ evento_id: e.id, user_id: session!.user.id });
        if (error) throw error;
        toast("Inscrição cancelada");
      } else {
        const { error } = await sb().from("inscricoes").insert({ evento_id: e.id, user_id: session!.user.id });
        if (error) throw error;
        toast("Inscrição confirmada 🙌");
      }
      await carregar();
    } catch (err) {
      toast(msgErro(err));
    } finally {
      setOcupado(null);
    }
  }

  return (
    <main className="pagina">
      <Topo titulo={tx("agenda.titulo")} sub={tx("agenda.sub")} />
      <div className="abas">
        <button className={`aba ${!passados ? "ativa" : ""}`} onClick={() => setPassados(false)}>Próximos</button>
        <button className={`aba ${passados ? "ativa" : ""}`} onClick={() => setPassados(true)}>Anteriores</button>
      </div>

      {eventos === null ? <Carregando /> : eventos.length === 0 ? (
        <Vazio>{passados ? "Nenhum evento anterior." : "Nenhum evento marcado por enquanto."}</Vazio>
      ) : (
        <div className="lista">
          {eventos.map((e) => {
            const { dia, mes } = diaMes(e.inicio);
            const total = inscritos[e.id] || 0;
            const restam = e.vagas != null ? Math.max(0, e.vagas - total) : null;
            const inscrito = minhas.has(e.id);
            return (
              <article key={e.id} id={e.id} className="card" style={{ cursor: "pointer" }}
                onClick={(ev) => { if (!(ev.target as HTMLElement).closest("button, a")) location.href = `/agenda/${e.id}`; }}>
                {e.banner_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={e.banner_url} alt="" className="agenda-banner" loading="lazy" />
                )}
                <div className="linha" style={{ alignItems: "flex-start" }}>
                  <div className="data-bloco"><b>{dia}</b><span>{mes}</span></div>
                  <div className="cresce">
                    <h3>{e.titulo}</h3>
                    <p className="muted peq linha" style={{ gap: 4, marginTop: 4 }}>
                      <Clock size={14} />{diaSemana(e.inicio)} · {hora(e.inicio)}{e.fim ? ` – ${hora(e.fim)}` : ""}
                    </p>
                    {e.local && <p className="muted peq linha" style={{ gap: 4 }}><MapPin size={14} />{e.local}</p>}
                  </div>
                </div>
                {e.descricao && <p className="quebra" style={{ marginTop: 10 }}>{e.descricao}</p>}

                {!passados && (
                  <div className="linha" style={{ marginTop: 12, flexWrap: "wrap" }}>
                    {e.inscricao_aberta && (e.valor_centavos ? (
                      <a className="btn peq" href={`/agenda/${e.id}`}>
                        {inscrito ? "Ver inscrição" : `Inscrever-se · R$ ${(e.valor_centavos / 100).toFixed(2).replace(".", ",")}`}
                      </a>
                    ) : (
                      <button className={`btn peq ${inscrito ? "sec" : ""}`} disabled={ocupado === e.id || (!inscrito && restam === 0)}
                        onClick={() => alternar(e)}>
                        {inscrito ? "Cancelar inscrição" : restam === 0 ? "Vagas esgotadas" : "Quero participar"}
                      </button>
                    ))}
                    <AdicionarAgenda pequeno c={{ uid: `evento-${e.id}`, titulo: e.titulo, inicio: e.inicio, fim: e.fim, local: e.local, descricao: e.descricao }} />
                    {e.inscricao_aberta && (
                      <span className="muted peq linha" style={{ gap: 4, marginLeft: "auto" }}>
                        <Users size={14} />{total}{e.vagas != null ? `/${e.vagas}` : ""} inscritos
                      </span>
                    )}
                  </div>
                )}
                {inscrito && <p className="selo verde" style={{ marginTop: 10 }}>Você está inscrito</p>}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
