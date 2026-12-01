"use client";
// Início: aviso da próxima escala da pessoa (nos próximos 14 dias).
import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarCheck, ChevronRight } from "lucide-react";
import { sb } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { NOME_FUNCAO, STATUS_ESCALA, diaCurto, hora, type Funcao } from "@/lib/escala/texto";

export default function ProximaEscala() {
  const { session } = useAuth();
  const [e, setE] = useState<{ inicio: string; culto: string; funcao: Funcao; status: string } | null>(null);
  useEffect(() => {
    if (!session?.user) return;
    sb().from("escalas").select("inicio, culto, funcao, status").eq("user_id", session.user.id)
      .gte("inicio", new Date(Date.now() - 3 * 3600e3).toISOString()).lt("inicio", new Date(Date.now() + 14 * 86400e3).toISOString())
      .neq("status", "nao_posso").order("inicio").limit(1)
      .then(({ data }) => setE(((data as typeof e[]) || [])[0] || null));
  }, [session?.user]);  // eslint-disable-line react-hooks/exhaustive-deps
  if (!e) return null;
  const st = STATUS_ESCALA[e.status];
  return (
    <Link href="/escala" className="card linha" style={{ gap: 12, margin: "0 16px 16px", textDecoration: "none", color: "inherit" }}>
      <CalendarCheck size={28} style={{ color: "var(--primaria)", flexShrink: 0 }} />
      <span className="cresce">
        <b className="peq" style={{ display: "block" }}>Você está na escala · {NOME_FUNCAO[e.funcao]}</b>
        <span className="peq">{e.culto} · <span style={{ textTransform: "capitalize" }}>{diaCurto(e.inicio)}</span> às {hora(e.inicio)}</span>
        {e.status === "escalado" && <span className={`selo ${st.cor}`} style={{ marginTop: 4 }}>Toque para confirmar</span>}
      </span>
      <ChevronRight size={18} />
    </Link>
  );
}
