"use client";
// Cartões do Painel: próximos passos, projetos e ministérios (Início e Participe).
import { useEffect, useState } from "react";
import { sb } from "./supabase";
import { useAuth } from "./auth";
import { degrade, nomeCurto } from "./igreja";
import type { Config } from "./types";

export type TipoCartao = "passo" | "projeto" | "ministerio";
export interface Cartao {
  id: string; tipo: TipoCartao; slug: string; titulo: string; sub: string | null; texto: string | null;
  icone: string; fundo: string | null; cor: string | null; foto_url: string | null;
  acao: "nenhuma" | "pagina" | "whatsapp" | "link"; destino: string | null; doar: string | null; lider: string | null;
  ordem: number; ativo: boolean;
}

export const NOME_TIPO: Record<TipoCartao, { um: string; varios: string }> = {
  passo: { um: "Próximo passo", varios: "Próximos passos" },
  projeto: { um: "Projeto", varios: "Projetos" },
  ministerio: { um: "Ministério", varios: "Ministérios" },
};

export const linkZap = (numero: string | null | undefined, msg: string) =>
  numero ? `https://wa.me/${numero.replace(/\D/g, "")}?text=${encodeURIComponent(msg)}` : null;

/** Fundo do cartão: foto (com véu) ou degradê. */
export function fundoDe(c: Pick<Cartao, "fundo" | "cor" | "foto_url">): React.CSSProperties {
  const grad = c.fundo || degrade(c.cor || "#666666");
  return c.foto_url ? { backgroundImage: `linear-gradient(180deg, rgba(0,0,0,.05) 30%, rgba(0,0,0,.65) 100%), url("${c.foto_url}")`, backgroundSize: "cover", backgroundPosition: "center" } : { background: grad };
}

/** Para onde o cartão leva. */
export function destinoDe(c: Cartao, config?: Partial<Config> | null): { href: string; externo: boolean } | null {
  const d = (c.destino || "").replace(/\{igreja\}/g, nomeCurto(config));
  if (c.acao === "pagina" && d) return { href: d.startsWith("/") ? d : `/${d}`, externo: false };
  if (c.acao === "link" && d) return { href: d, externo: true };
  if (c.acao === "whatsapp") { const z = linkZap(config?.whatsapp, d); return z ? { href: z, externo: true } : null; }
  return null;
}

let cache: Promise<Cartao[]> | null = null;
export function limparCartoes() { cache = null; }

/** Cartões ativos (uma busca por sessão do app). */
/** Páginas só para membros da igreja: o cartão some para visitantes e não membros. */
const SO_MEMBRO = ["/caminhada"];

export function useCartoes(tipo: TipoCartao): Cartao[] | null {
  const { perfil } = useAuth();
  const membro = !!perfil && (perfil.vinculo === "membro" || perfil.papel === "lider" || perfil.papel === "admin");
  const [todos, setTodos] = useState<Cartao[] | null>(null);
  useEffect(() => {
    cache ??= Promise.resolve(sb().from("cartoes").select("*").eq("ativo", true).order("ordem").order("criado_em"))
      .then(({ data }) => (data as Cartao[]) || []).catch(() => []);
    cache.then((t) => setTodos(t.filter((c) => c.tipo === tipo)));
  }, [tipo]);
  return todos && todos.filter((c) => membro || !(c.acao === "pagina" && SO_MEMBRO.some((p) => (c.destino || "").startsWith(p))));
}

export interface TextosParticipe { sub: string; projetos_titulo: string; projetos_sub: string; ministerios_titulo: string; ministerios_sub: string }
export const PARTICIPE_PADRAO: TextosParticipe = {
  sub: "Encontre o seu próximo passo na {igreja}",
  projetos_titulo: "Projetos da {igreja}",
  projetos_sub: "Servimos a comunidade com amor e ações práticas",
  ministerios_titulo: "Ministérios",
  ministerios_sub: "Encontre um lugar para servir com os seus dons",
};
export function textosParticipe(c?: Partial<Config> | null): TextosParticipe {
  const t = { ...PARTICIPE_PADRAO, ...((c?.participe || {}) as Partial<TextosParticipe>) };
  const n = nomeCurto(c);
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, String(v || "").replace(/\{igreja\}/g, n)])) as unknown as TextosParticipe;
}
