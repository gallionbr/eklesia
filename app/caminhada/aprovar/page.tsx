"use client";
// Aprovações da Caminhada para líderes (os admins também têm no Painel).
import { useAuth } from "@/lib/auth";
import { Topo, Vazio } from "@/components/ui";
import Aprovacoes from "@/components/caminhada/Aprovacoes";

export default function AprovarCaminhada() {
  const { isLider, carregando } = useAuth();
  return (
    <main className="pagina caminhada">
      <Topo titulo="Caminhada" sub="Aprovar etapas e acompanhar o progresso" voltar />
      {carregando ? null : isLider ? <Aprovacoes /> : <Vazio>Só líderes e administradores.</Vazio>}
    </main>
  );
}
