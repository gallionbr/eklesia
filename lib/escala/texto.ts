// Textos e datas da escala (cliente e servidor).
export type Funcao = "palavra" | "louvor" | "musico";
export const FUNCOES: Funcao[] = ["palavra", "louvor", "musico"];
/** Nome da função na escala. */
export const NOME_FUNCAO: Record<Funcao, string> = { palavra: "Palavra", louvor: "Louvor", musico: "Música" };
/** Nome da equipe (área) de quem tem a função. */
export const NOME_EQUIPE: Record<Funcao, string> = { palavra: "Pastores e líderes", louvor: "Ministros de louvor", musico: "Músicos" };
export const VERBO_FUNCAO: Record<Funcao, string> = { palavra: "ministrar a Palavra", louvor: "ministrar o louvor", musico: "tocar" };
export const DICA_DETALHE: Record<Funcao, string> = { palavra: "Pastor, Presbítero, Líder…", louvor: "Voz, Back vocal…", musico: "Teclado, Bateria, Violão…" };
export const STATUS_ESCALA: Record<string, { rotulo: string; cor: string }> = {
  escalado: { rotulo: "aguardando confirmação", cor: "amarelo" },
  confirmado: { rotulo: "confirmado ✓", cor: "verde" },
  nao_posso: { rotulo: "não pode", cor: "vermelho" },
};
const TZ = "America/Fortaleza";
/** Só a primeira letra maiúscula ("Domingo, 6 de dezembro"). */
export const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const diaCurto = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: TZ }).replace(".", "");
export const diaLongo = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });
export const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
/** AAAA-MM-DD no fuso da igreja. */
export const diaLocal = (d: Date | string) => new Date(d).toLocaleDateString("en-CA", { timeZone: TZ });
/** Data e hora locais de Fortaleza (UTC-3, sem horário de verão) → ISO UTC. */
export const paraISO = (data: string, hhmm: string) => new Date(`${data}T${hhmm}:00-03:00`).toISOString();

export function textoAviso(funcao: Funcao, culto: string, inicio: string, tema?: string | null) {
  return `Você foi escalado(a) para ${VERBO_FUNCAO[funcao]} no ${culto}, ${diaLongo(inicio)} às ${hora(inicio)}.${tema ? ` Tema: ${tema}.` : ""} Toque para confirmar.`;
}
