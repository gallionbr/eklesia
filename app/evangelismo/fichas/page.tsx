"use client";
// Fichas do evangelismo para líderes e administradores (a página /evangelismo é pública; esta exige login).
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import EvangelismoAdmin from "@/components/admin/Evangelismo";
import { Carregando, Topo, Vazio } from "@/components/ui";

export default function FichasEvangelismo() {
  const { carregando, isLider } = useAuth();
  if (carregando) return <Carregando />;
  return (
    <main className="pagina">
      <Topo titulo="Fichas do evangelismo" sub="Casas visitadas, pedidos de oração e retornos" voltar />
      {isLider && <p style={{ marginBottom: 12 }}><Link className="btn peq" href="/visitas">Visitas: quem aceitou nova visita</Link></p>}
      {isLider ? <EvangelismoAdmin /> : (
        <Vazio>Esta área é só para líderes e administradores. <Link href="/evangelismo" style={{ color: "var(--primaria)" }}>Voltar ao mapa</Link></Vazio>
      )}
    </main>
  );
}
