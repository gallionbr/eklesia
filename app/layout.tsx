import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import AppShell from "@/components/AppShell";
import { lerConfigServidor } from "@/lib/config-servidor";
import { cssTema, nomeCompleto, nomeCurto } from "@/lib/igreja";

// Nome, descrição e cores vêm do Painel → Igreja.
export async function generateMetadata(): Promise<Metadata> {
  const c = await lerConfigServidor();
  const nome = nomeCurto(c), completo = nomeCompleto(c);
  const desc = c?.slogan || `App da ${completo}: avisos, agenda, grupos, doações, Bíblia e oração.`;
  return {
    title: nome,
    description: desc,
    manifest: "/manifest.webmanifest",
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://eklesia.international"),
    icons: { icon: "/icones/favicon-64.png", apple: "/icones/apple-180.png" },
    appleWebApp: { capable: true, title: nome, statusBarStyle: "default" },
    openGraph: { title: nome, description: desc, images: ["/icones/512.png"] },
    // Verificação do domínio no portfólio da Meta (definida por variável de ambiente em cada instalação).
    ...(process.env.NEXT_PUBLIC_META_DOMINIO ? { other: { "facebook-domain-verification": process.env.NEXT_PUBLIC_META_DOMINIO } } : {}),
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const c = await lerConfigServidor();
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Newsreader:opsz,wght@6..72,500;6..72,600&display=swap"
        />
        <style id="tema-igreja" dangerouslySetInnerHTML={{ __html: cssTema(c) }} />
      </head>
      <body>
        <AuthProvider>
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
