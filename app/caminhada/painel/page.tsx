"use client";
// Painel da Caminhada para professores (e admins): aprovações, etapas e aulas, teste de nível.
import { useProfessor } from "@/lib/useCaminhada";
import { Carregando, Topo, Vazio } from "@/components/ui";
import CaminhadaAdmin from "@/components/admin/Caminhada";

export default function PainelCaminhada() {
  const prof = useProfessor();
  return (
    <main className="pagina caminhada">
      <Topo titulo="Painel da Caminhada" sub="Aprovações, aulas e teste de nível" voltar />
      {prof === null ? <Carregando /> : prof ? <CaminhadaAdmin /> : <Vazio>Só professores da Caminhada e administradores.</Vazio>}
    </main>
  );
}
