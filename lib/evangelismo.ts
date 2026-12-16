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
export const setorDe = (n: number): Setor => (n === 0 ? SETOR_OUTRO : SETORES.find((x) => x.n === n) || SETOR_OUTRO);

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
export function linkMapa(s: Setor): string {
  const m = rad(meio(s));
  const km = 0.3;
  const lat = IGREJA.lat + km * Math.cos(m) * 0.009044;
  const lng = IGREJA.lng + km * Math.sin(m) * 0.008993;
  return `https://www.google.com/maps/@${lat.toFixed(5)},${lng.toFixed(5)},18z`;
}
export const linkIgreja = `https://www.google.com/maps/place/?q=place_id:${IGREJA.placeId}`;

/** Só dígitos, sem o 55 do Brasil. Devolve "" se não for um celular/fixo com DDD. */
export function normalizarZap(v: string): string {
  let d = (v || "").replace(/\D/g, "");
  if (d.startsWith("55") && d.length > 11) d = d.slice(2);
  return d.length === 10 || d.length === 11 ? d : "";
}

export function mensagemConvite(nome: string): string {
  const n = (nome || "").trim().split(/\s+/)[0];
  return `Olá${n ? `, ${n}` : ""}! Foi uma alegria visitar sua casa hoje. Somos da Eklésia Ministério Internacional, aqui na Av. das Acerolas. Segue o convite para o nosso culto: será uma honra receber você e sua família! Deus abençoe.`;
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
