// Lê a configuração da igreja no servidor (metadados, manifest, ícones, cores iniciais).
// Cache de 5 minutos; o Painel limpa o cache ao salvar (revalidateTag("config")).
import type { Config } from "./types";

export async function lerConfigServidor(): Promise<Partial<Config> | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !chave) return null;
  try {
    const r = await fetch(`${url}/rest/v1/config?id=eq.1&select=*`, {
      headers: { apikey: chave, Authorization: `Bearer ${chave}` },
      next: { revalidate: 300, tags: ["config"] },
    });
    if (!r.ok) return null;
    const l = (await r.json()) as Partial<Config>[];
    return l[0] || null;
  } catch { return null; }
}
