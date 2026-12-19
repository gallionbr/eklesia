// Parte 6: menu de baixo e títulos das páginas, editáveis no Painel (config.textos).
import { BookOpen, CalendarDays, Hand, Heart, Home, MessageCircleHeart, MonitorPlay, Users, type LucideIcon } from "lucide-react";
import { nomeCurto } from "./igreja.ts";
import type { Config } from "./types";

/** Páginas que podem estar no menu de baixo, com o ícone e as telas que "acendem" cada uma. */
export const PAGINAS_NAV: Record<string, { rotulo: string; Icone: LucideIcon; grupo: string[]; cheio?: boolean }> = {
  "/inicio": { rotulo: "Início", Icone: Home, grupo: ["/inicio", "/post", "/igreja", "/explorar"], cheio: true },
  "/participe": { rotulo: "Participe", Icone: Hand, grupo: ["/participe", "/agenda", "/oracao", "/biblia", "/caminhada"] },
  "/assistir": { rotulo: "Assistir", Icone: MonitorPlay, grupo: ["/assistir"] },
  "/ofertas": { rotulo: "Doar", Icone: Heart, grupo: ["/ofertas", "/doacoes"], cheio: true },
  "/celulas": { rotulo: "Grupos", Icone: Users, grupo: ["/celulas"] },
  "/agenda": { rotulo: "Agenda", Icone: CalendarDays, grupo: ["/agenda"] },
  "/biblia": { rotulo: "Bíblia", Icone: BookOpen, grupo: ["/biblia"] },
  "/oracao": { rotulo: "Oração", Icone: MessageCircleHeart, grupo: ["/oracao"] },
};
export interface ItemNav { href: string; rotulo: string }
export const NAV_PADRAO: ItemNav[] = ["/inicio", "/participe", "/assistir", "/ofertas", "/celulas"].map((href) => ({ href, rotulo: PAGINAS_NAV[href].rotulo }));

/** Títulos e frases das páginas. {igreja} vira o nome curto; {nome} o primeiro nome de quem entrou. */
export const TEXTOS_PADRAO = {
  "inicio.ola": "Olá, {nome}",
  "inicio.bemvindo": "Bem-vindo",
  "participe.titulo": "Participe",
  "assistir.titulo": "Assistir",
  "assistir.sub": "Cultos, pregações e louvor da {igreja}",
  "doar.titulo": "Doações",
  "grupos.titulo": "Grupos",
  "grupos.sub": "Pequenos Grupos perto de você, durante a semana.",
  "agenda.titulo": "Agenda",
  "agenda.sub": "Cultos, encontros e eventos",
  "biblia.titulo": "Bíblia",
  "biblia.sub": "Palavra para cada dia",
  "oracao.titulo": "Oração",
  "oracao.sub": "Levai as cargas uns dos outros",
  "convite.texto": "Crie sua conta grátis {acao}. Leva menos de um minuto, e você pode se cadastrar como membro ou visitante.",
} as const;
export type ChaveTexto = keyof typeof TEXTOS_PADRAO;
export const ROTULO_TEXTO: Record<ChaveTexto, string> = {
  "inicio.ola": "Início · saudação de quem entrou",
  "inicio.bemvindo": "Início · saudação do visitante",
  "participe.titulo": "Participe · título",
  "assistir.titulo": "Assistir · título",
  "assistir.sub": "Assistir · frase",
  "doar.titulo": "Doar · título",
  "grupos.titulo": "Grupos · título",
  "grupos.sub": "Grupos · frase",
  "agenda.titulo": "Agenda · título",
  "agenda.sub": "Agenda · frase",
  "biblia.titulo": "Bíblia · título",
  "biblia.sub": "Bíblia · frase",
  "oracao.titulo": "Oração · título",
  "oracao.sub": "Oração · frase",
  "convite.texto": "Convite para criar conta ({acao} = o que a pessoa tentou fazer)",
};

export interface TextosCfg { nav?: ItemNav[]; paginas?: Partial<Record<ChaveTexto, string>> }

export function navDe(c?: Partial<Config> | null): ItemNav[] {
  const n = (c?.textos?.nav || []).filter((x) => x && x.href in PAGINAS_NAV);
  const unicos = n.filter((x, i) => n.findIndex((y) => y.href === x.href) === i).slice(0, 5);
  return unicos.length >= 2 ? unicos.map((x) => ({ href: x.href, rotulo: x.rotulo?.trim() || PAGINAS_NAV[x.href].rotulo })) : NAV_PADRAO;
}

/** Qual item do menu acende nesta tela: a própria página, se estiver no menu; senão o grupo dela. */
export function itemAtivo(nav: ItemNav[], path: string): string | null {
  const bate = (p: string) => path === p || path.startsWith(p + "/");
  return nav.find((x) => bate(x.href))?.href || nav.find((x) => PAGINAS_NAV[x.href].grupo.some(bate))?.href || null;
}

export function textoDe(c: Partial<Config> | null | undefined, k: ChaveTexto, vars: Record<string, string> = {}): string {
  const salvo = c?.textos?.paginas?.[k];
  // Frases (.sub) podem ficar vazias de propósito; títulos e saudações vazios voltam ao padrão.
  let t: string = salvo != null && (salvo.trim() !== "" || k.endsWith(".sub")) ? salvo.trim() : TEXTOS_PADRAO[k];
  t = t.replace(/\{igreja\}/g, nomeCurto(c));
  for (const [v, val] of Object.entries(vars)) t = t.replace(new RegExp(`\\{${v}\\}`, "g"), val);
  return t;
}
