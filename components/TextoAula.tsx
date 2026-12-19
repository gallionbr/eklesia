// Texto da aula: blocos e trechos simples (sem HTML vindo do banco).
import { blocos, trechos } from "@/lib/caminhada";

function Linha({ s }: { s: string }) {
  return <>{trechos(s).map((t, i) =>
    t.t === "b" ? <strong key={i}>{t.x}</strong>
    : t.t === "i" ? <em key={i}>{t.x}</em>
    : t.t === "a" ? <a key={i} href={t.href} target="_blank" rel="noreferrer">{t.x}</a>
    : <span key={i}>{t.x}</span>)}</>;
}

export default function TextoAula({ texto }: { texto: string }) {
  return (
    <div className="texto-aula">
      {blocos(texto).map((b, i) =>
        b.t === "h1" ? <h2 key={i}><Linha s={b.x} /></h2>
        : b.t === "h2" ? <h3 key={i}><Linha s={b.x} /></h3>
        : b.t === "cit" ? <blockquote key={i}><Linha s={b.x} /></blockquote>
        : b.t === "lista" ? <ul key={i}>{b.itens.map((x, k) => <li key={k}><Linha s={x} /></li>)}</ul>
        : <p key={i}><Linha s={b.x} /></p>)}
    </div>
  );
}
