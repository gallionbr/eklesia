// Evangelismo de casa em casa: setores do raio de 500 m ao redor da igreja (Av. das Acerolas, Vila Apaco).
// O mapa é uma montagem de capturas do Google Maps (17z) com a igreja no centro: 922 px = ~1,1 km, 500 m = 419 px.

export interface Setor {
  n: number;
  nome: string;
  sub: string;
  /** ângulos em graus, sentido horário a partir do norte */
  a: [number, number];
  cor: string;
  ref: string[];
  ruas: string[];
  nota: string;
}

export const SETORES: Setor[] = [
  { n: 1, nome: "Norte", sub: "Av. das Acerolas norte", a: [330, 30], cor: "#c8102e",
    ref: ["Arena da Família", "Vila Apaco (norte)"],
    ruas: ["Av. das Acerolas (trecho norte)", "R. Sargento Padilha (trecho leste)", "Ruas entre a Padilha e a João Alberto", "R. João Alberto (limite)"],
    nota: "Começa na porta da igreja e sobe a avenida. A R. João Alberto marca o limite de 500 m." },
  { n: 2, nome: "Nordeste", sub: "R. Nice Lobão norte", a: [30, 90], cor: "#e07b00",
    ref: ["Arena Ceará", "Arena Premier (limite)"],
    ruas: ["R. Nice Lobão (trecho norte)", "R. Leo Franklin", "R. João Alberto (trecho leste)", "R. Edson Lobão (trecho norte)", "R. Amores (limite)"],
    nota: "Quadras grandes entre a Av. das Acerolas e a R. Edson Lobão; algumas ruas internas não têm nome no mapa." },
  { n: 3, nome: "Leste", sub: "R. Alberto Franco leste", a: [90, 150], cor: "#1f6fd1",
    ref: ["Centro de Saúde Santa Clara (logo depois do limite)"],
    ruas: ["R. Alberto Franco (trecho leste)", "R. André Luís", "R. Santo Antônio", "R. Luci Sarney", "R. Castro", "R. Edson Lobão (trecho sul)", "R. São Raimundo", "R. do Campo (limite)"],
    nota: "Ruas residenciais apertadas, muitas casas por quadra. Bom setor para o trio mais experiente." },
  { n: 4, nome: "Sul", sub: "Entrada da Santa Clara", a: [150, 210], cor: "#0e8f6e",
    ref: ["Santa Clara (parte oeste)"],
    ruas: ["Av. das Acerolas (trecho sul)", "R. Nice Lobão (trecho sul)", "R. Um", "R. 1", "R. 02", "R. Santa Clara", "R. Três Amigos (limite)"],
    nota: "Desce a avenida e entra nas ruas da Santa Clara. A R. Três Amigos fica no limite." },
  { n: 5, nome: "Sudoeste", sub: "Vila Apaco", a: [210, 270], cor: "#7a3fc4",
    ref: ["Vila Apaco"],
    ruas: ["R. Nazaré", "R. São Sebastião", "R. da Secretaria (trecho próximo)", "Rua São João", "Ruas entre a Nazaré e a avenida"],
    nota: "O bairro da própria igreja. Vizinhos que já conhecem a Eklésia de vista." },
  { n: 6, nome: "Noroeste", sub: "Tv. da Secretaria", a: [270, 330], cor: "#b5368f",
    ref: ["Arena Acerolas", "Sítio Oz Pereiraz"],
    ruas: ["R. Alberto Franco (trecho oeste)", "Tv. da Secretaria", "R. Sargento Padilha (trecho oeste)", "R. Dr. Josemar Lima", "R. João Pinheiro", "R. Um (noroeste)"],
    nota: "Mais espaçado, com terrenos e área verde a oeste. Menos casas: o trio pode reforçar o setor 5 se terminar cedo." },
];

/** Setor 0: casas fora dos 6 setores (outro bairro, além dos 500 m, visita combinada). */
export const SETOR_OUTRO: Setor = {
  n: 0, nome: "Outro", sub: "Fora dos 6 setores", a: [0, 0], cor: "#6b7280",
  ref: [], ruas: [],
  nota: "Para casas fora do raio de 500 m ou de outro bairro. Escreva na ficha a rua, o número e o bairro.",
};
/** Opções de setor nas seleções: 0 · Outro e os 6 setores. */
export const OPCOES_SETOR: Setor[] = [SETOR_OUTRO, ...SETORES];
export const opcoesSetor = (lista: Setor[] = SETORES): Setor[] => [SETOR_OUTRO, ...lista];
export const setorDe = (n: number, lista: Setor[] = SETORES): Setor =>
  (n === 0 ? SETOR_OUTRO : lista.find((x) => x.n === n) || { ...SETOR_OUTRO, n, nome: `Setor ${n}`, sub: "" });

export const IGREJA = { lat: -2.5950788, lng: -44.2034945, placeId: "ChIJM9weMmGa9gcRVhFzQRj1drc" };
export const MAPA = { lado: 922, centro: 461, raio: 419 };
export const CONVITE_IMG = "/evangelismo/convite.jpg";
export const PDF_A4 = "/evangelismo/mapa-evangelismo-eklesia-a4.pdf";

const rad = (d: number) => (d * Math.PI) / 180;
export function vao(s: Setor): [number, number] {
  const [a, b] = s.a;
  return b < a ? [a, b + 360] : [a, b];
}
export function ponto(b: number, r = MAPA.raio): [number, number] {
  return [MAPA.centro + r * Math.sin(rad(b)), MAPA.centro - r * Math.cos(rad(b))];
}
export function fatia(s: Setor): string {
  const [a, b] = vao(s);
  const [x1, y1] = ponto(a);
  const [x2, y2] = ponto(b);
  const { centro: c, raio: r } = MAPA;
  return `M${c} ${c} L${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
}
export function meio(s: Setor): number {
  const [a, b] = vao(s);
  return (a + b) / 2;
}
/** Link do Google Maps no meio do setor, a ~300 m da igreja. */
export function linkMapa(s: Setor, centro: { lat: number; lng: number } = IGREJA): string {
  const m = rad(meio(s));
  const km = 0.3;
  const lat = centro.lat + km * Math.cos(m) * 0.009044;
  const lng = centro.lng + km * Math.sin(m) * 0.008993;
  return `https://www.google.com/maps/@${lat.toFixed(5)},${lng.toFixed(5)},18z`;
}
export const linkIgreja = `https://www.google.com/maps/place/?q=place_id:${IGREJA.placeId}`;

/** Só dígitos, sem o 55 do Brasil. Devolve "" se não for um celular/fixo com DDD. */
export function normalizarZap(v: string): string {
  let d = (v || "").replace(/\D/g, "");
  if (d.startsWith("55") && d.length > 11) d = d.slice(2);
  return d.length === 10 || d.length === 11 ? d : "";
}

export const MENSAGEM_PADRAO = "Olá{, nome}! Foi uma alegria visitar sua casa hoje. Somos da Eklésia Ministério Internacional, aqui na Av. das Acerolas. Segue o convite para o nosso culto: será uma honra receber você e sua família! Deus abençoe.";

/** Modelo do Painel: "{, nome}" vira ", Maria" (ou nada sem nome), "{nome}" o primeiro nome e "{igreja}" o nome curto. */
export function mensagemConvite(nome: string, modelo = MENSAGEM_PADRAO, igreja = ""): string {
  const n = (nome || "").trim().split(/\s+/)[0];
  return modelo.replace(/\{, ?nome\}/g, n ? `, ${n}` : "").replace(/\{nome\}/g, n).replace(/\{igreja\}/g, igreja);
}

export function linkConvite(zap: string, texto: string): string {
  const d = normalizarZap(zap);
  return d ? `https://wa.me/55${d}?text=${encodeURIComponent(texto)}` : "";
}

/** Maior número de trios com 2 mulheres + 1 homem ou 2 homens + 1 mulher. a = trios 2M+1H. */
export function planoTrios(H: number, M: number) {
  const n = Math.min(Math.floor((H + M) / 3), H, M);
  const a = Math.min(Math.max(0, 2 * n - H), n, Math.max(0, M - n));
  return { n, a, b: n - a };
}

export interface Ficha {
  id: string;
  criado_em: string;
  setor: number;
  trio: string | null;
  rua: string;
  quem: string | null;
  whatsapp: string | null;
  pedido: string | null;
  aceita_voltar: boolean | null;
  consentiu: boolean;
  convite_enviado: boolean;
  status: "novo" | "agendado" | "retorno_feito" | "nao_voltar";
  obs_lideranca: string | null;
  visita_em?: string | null;
  visita_resp?: string | null;
  visita_resp_ids?: string[] | null;
  email?: string | null;
  membro?: boolean;
  data_decisao?: string | null;
  membro_user_id?: string | null;
  visitado_em?: string | null;
}

// ───────── Página do evangelismo editável pelo Painel (config.evangelismo)
export interface Passo { titulo: string; texto: string }
export interface EvCfg {
  titulo: string; sub: string; raio_txt: string; rodape: string;
  mapa_url: string; convite_url: string; pdf_url: string;
  /** raio do círculo em % da metade da imagem do mapa (padrão: 500 m = 419 de 461 px) */
  raio_pct: number;
  centro: { lat: number; lng: number };
  mensagem: string;
  como_funciona: Passo[];
  setores: Setor[];
}
export const COMO_FUNCIONA_PADRAO: Passo[] = [
  { titulo: "Um setor por trio", texto: "Com 6 trios, os 6 setores saem juntos e o raio de 500 m é coberto numa manhã. Cada trio fica com o mesmo setor por 4 semanas, para voltar às mesmas famílias." },
  { titulo: "Na porta", texto: "Apresentar-se como da Eklésia, ali na Av. das Acerolas. Perguntar: \"Podemos orar pela sua família?\" Pedir o WhatsApp de quem atendeu." },
  { titulo: "Ficha e convite", texto: "Preencher a ficha aqui na página (ou no papel), enviar a imagem do convite pelo WhatsApp e marcar a rua como visitada." },
  { titulo: "Base na igreja", texto: "Quem não entrou num trio intercede durante a saída, recebe os trios na volta e ajuda a organizar os retornos." },
];
export const EV_PADRAO: EvCfg = {
  titulo: "Evangelismo {igreja}",
  sub: "Raio de 500 m ao redor da igreja · 6 setores, um para cada trio",
  raio_txt: "até 500 m da igreja",
  rodape: "Mapa: Google Maps (capturas de dez/2026). Eklésia Ministério Internacional · Av. das Acerolas, Vila Apaco, São Luís – MA",
  mapa_url: "/evangelismo/mapa-ruas.jpg",
  convite_url: CONVITE_IMG,
  pdf_url: PDF_A4,
  raio_pct: Math.round((MAPA.raio / MAPA.centro) * 1000) / 10,
  centro: { lat: IGREJA.lat, lng: IGREJA.lng },
  mensagem: MENSAGEM_PADRAO,
  como_funciona: COMO_FUNCIONA_PADRAO,
  setores: SETORES,
};

/** Junta o Painel com o padrão (campos vazios ficam com o padrão; setores inválidos são descartados). */
export function evCfg(c?: { evangelismo?: Partial<EvCfg> | null } | null): EvCfg {
  const e = (c?.evangelismo || {}) as Partial<EvCfg>;
  const setores = (Array.isArray(e.setores) ? e.setores : []).filter((x) =>
    x && Number.isInteger(x.n) && x.n >= 1 && x.n <= 12 && Array.isArray(x.a) && x.a.length === 2).map((x) => ({
    ...x, nome: x.nome || `Setor ${x.n}`, sub: x.sub || "", cor: /^#[0-9a-f]{6}$/i.test(x.cor) ? x.cor : "#6b7280",
    ref: Array.isArray(x.ref) ? x.ref : [], ruas: Array.isArray(x.ruas) ? x.ruas : [], nota: x.nota || "",
  }));
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  return {
    titulo: e.titulo ?? EV_PADRAO.titulo,
    sub: e.sub ?? EV_PADRAO.sub,
    raio_txt: e.raio_txt ?? EV_PADRAO.raio_txt,
    rodape: e.rodape ?? EV_PADRAO.rodape,
    mapa_url: e.mapa_url || EV_PADRAO.mapa_url,
    convite_url: e.convite_url || EV_PADRAO.convite_url,
    pdf_url: e.pdf_url ?? EV_PADRAO.pdf_url,
    raio_pct: Math.min(100, Math.max(10, num(e.raio_pct, EV_PADRAO.raio_pct))),
    centro: { lat: num(e.centro?.lat, IGREJA.lat), lng: num(e.centro?.lng, IGREJA.lng) },
    mensagem: e.mensagem?.trim() || MENSAGEM_PADRAO,
    como_funciona: Array.isArray(e.como_funciona) ? e.como_funciona.filter((p) => p && p.titulo) : COMO_FUNCIONA_PADRAO,
    setores: setores.length ? setores : SETORES,
  };
}

/** Fatia do setor para um raio em pixels (o mapa pode ter outro tamanho de círculo). */
export function fatiaRaio(s: Setor, r: number): string {
  const [a, b] = vao(s);
  const c = MAPA.centro;
  const p = (g: number): [number, number] => [c + r * Math.sin(rad(g)), c - r * Math.cos(rad(g))];
  const [x1, y1] = p(a), [x2, y2] = p(b);
  const grande = b - a > 180 ? 1 : 0;
  return `M${c} ${c} L${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 ${grande} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
}
