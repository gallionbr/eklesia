import type { MetadataRoute } from "next";
import { lerConfigServidor } from "@/lib/config-servidor";
import { nomeCompleto, nomeCurto, PADRAO } from "@/lib/igreja";

// Manifest do app instalado: nome, cores e ícones vêm do Painel → Igreja.
export const revalidate = 300;

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const c = await lerConfigServidor();
  return {
    name: nomeCompleto(c),
    short_name: nomeCurto(c).slice(0, 12),
    description: `App da ${nomeCompleto(c)}: avisos, agenda, grupos, doações, Bíblia e oração.`,
    lang: "pt-BR",
    start_url: "/inicio",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: c?.icone_fundo || PADRAO.fundoIcone,
    theme_color: c?.cor_primaria || PADRAO.cor,
    icons: [
      { src: "/icones/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icones/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icones/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
