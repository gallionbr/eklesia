import Link from "next/link";

import { lerConfigServidor } from "@/lib/config-servidor";
import { logoDe, nomeCompleto, nomeCurto } from "@/lib/igreja";

export const revalidate = 300;
export async function generateMetadata() { return { title: `Termos de uso · ${nomeCurto(await lerConfigServidor())}` }; }

export default async function Termos() {
  const c = await lerConfigServidor();
  const nome = nomeCurto(c), completo = nomeCompleto(c);
  return (
    <main className="pagina" style={{ maxWidth: 680, margin: "0 auto" }}>
      <Link href="/" className="linha" style={{ gap: 10 }}>
        <img src={logoDe(c)} alt="" height={45} style={{ width: "auto", maxWidth: 60, objectFit: "contain" }} />
        <b>{nome}</b>
      </Link>
      <h1>Termos de uso</h1>
      <p className="muted peq">Última atualização: 5 de novembro de 2026</p>
      <p>O app {nome} é oferecido gratuitamente pela {completo} para seus membros e visitantes.</p>
      <ul style={{ display: "flex", flexDirection: "column", gap: 8, paddingLeft: 20 }}>
        <li>Use o app com respeito. Pedidos de oração e informações devem ser verdadeiros e não ofender ninguém.</li>
        <li>A liderança pode remover conteúdos do mural e ajustar cadastros quando necessário.</li>
        <li>Doações (dízimos, ofertas, missões e primícias) por Pix ou cartão são processadas pelo Asaas e vão direto para as contas da igreja; o app não guarda dados de cartão nem bancários.</li>
        <li>O texto bíblico é da Bíblia Livre (BLIVRE), © Diego Santos, Mario Sérgio e Marco Teles, sob a Licença Creative Commons Atribuição 4.0 Brasil (CC BY 4.0), usado sem alterações no texto.</li>
        <li>Podemos atualizar o app e estes termos; mudanças importantes serão avisadas no próprio app.</li>
      </ul>
      <p className="muted peq"><Link href="/privacidade" style={{ color: "var(--primaria)" }}>Política de privacidade</Link></p>
    </main>
  );
}
