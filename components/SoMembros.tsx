"use client";
// Aviso para quem não é membro tentando abrir uma área só de membros (ex.: Caminhada).
import { Lock, MessageCircle } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { nomeCurto } from "@/lib/igreja";
import { linkZap } from "@/lib/cartoes";
import { Topo } from "@/components/ui";

export default function SoMembros() {
  const { config } = useAuth();
  const nome = nomeCurto(config);
  const zap = linkZap(config?.whatsapp, `Olá! Quero ser membro da ${nome} e fazer a Caminhada no app.`);
  return (
    <main className="pagina">
      <Topo titulo="Sua caminhada" voltar />
      <section className="card cam-comecar">
        <Lock size={34} />
        <h2>Área de membros</h2>
        <p>A Caminhada é o passo a passo de crescimento para membros da {nome}. Se você já é membro, peça à liderança para atualizar seu cadastro. Se ainda não é, vamos conversar!</p>
        {zap && <a className="btn bloco" href={zap} target="_blank" rel="noreferrer"><MessageCircle size={18} /> Falar com a igreja</a>}
      </section>
    </main>
  );
}
