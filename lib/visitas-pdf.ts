// Relatório em PDF das visitas agendadas do evangelismo (A4 deitado).
import { setorDe, type Ficha, type Setor } from "./evangelismo";
import { logoNoPdf, logoRelatorio } from "./logo-relatorio";

const TZ = "America/Fortaleza";
const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: TZ }).replace(".", "");
const zap = (d?: string | null) => (d ? `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}` : "");

export async function baixarPdfVisitas(lista: Ficha[], geradoPor: string, igreja = "Igreja", setores?: Setor[]) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const L = doc.internal.pageSize.getWidth();
  const agora = new Date();
  doc.setFillColor(201, 79, 31); doc.rect(0, 0, L, 64, "F");
  const logo = await logoRelatorio();
  if (logo) { doc.setFillColor(255, 255, 255); doc.roundedRect(L - 36 - 44, 6, 44, 52, 6, 6, "F"); logoNoPdf(doc, logo, L - 36 - 44 + 7, 9, 46); }
  doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(18);
  doc.text(`${igreja} · Visitas agendadas do evangelismo`, 36, 30);
  doc.setFont("helvetica", "normal"); doc.setFontSize(10);
  doc.text(`${lista.length} visita${lista.length === 1 ? "" : "s"} · gerado em ${agora.toLocaleString("pt-BR", { timeZone: TZ })}${geradoPor ? ` por ${geradoPor}` : ""}`, 36, 48);
  const ord = [...lista].sort((a, b) => (a.visita_em || "").localeCompare(b.visita_em || ""));
  autoTable(doc, {
    startY: 84,
    head: [["Data e hora", "Pessoa", "Endereço", "Setor", "WhatsApp", "Pedido de oração", "Quem vai visitar"]],
    body: ord.length ? ord.map((f) => [
      f.visita_em ? quando(f.visita_em) : "", f.quem || "Morador(a)", f.rua, f.setor === 0 ? "Outro" : `${f.setor} · ${setorDe(f.setor, setores).nome}`,
      zap(f.whatsapp), f.pedido || "", f.visita_resp || "",
    ]) : [["Nenhuma visita agendada", "", "", "", "", "", ""]],
    headStyles: { fillColor: [40, 40, 40], textColor: 255, fontStyle: "bold" },
    styles: { fontSize: 9, cellPadding: 5, valign: "top", overflow: "linebreak" },
    columnStyles: { 0: { cellWidth: 92 }, 1: { cellWidth: 100 }, 2: { cellWidth: 150 }, 3: { cellWidth: 70 }, 4: { cellWidth: 84 }, 6: { cellWidth: 110 } },
    alternateRowStyles: { fillColor: [248, 243, 239] },
    margin: { left: 36, right: 36 },
    didDrawPage: () => {
      const n = doc.getNumberOfPages();
      doc.setFontSize(8); doc.setTextColor(120);
      doc.text(`Uso interno da liderança — contém dados pessoais. Página ${n}`, 36, doc.internal.pageSize.getHeight() - 18);
    },
  });
  doc.save(`visitas-agendadas-${agora.toLocaleDateString("en-CA", { timeZone: TZ })}.pdf`);
}

export interface Encontro { id: string; ficha_id: string; visita_em: string; acompanhantes: string; relato: string }

const SITUACAO: Record<string, string> = { novo: "Aguarda visita", agendado: "Visita agendada", retorno_feito: "Visitada", nao_voltar: "Não quer mais visita" };
const data = (d?: string | null) => (d ? new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString("pt-BR", { timeZone: TZ }) : "");

/** Relatório completo: resumo e, para cada pessoa, os dados e o histórico de todas as visitas. */
export async function baixarRelatorioCompleto(fichas: Ficha[], historico: Record<string, Encontro[]>, geradoPor: string, igreja = "Igreja", setores?: Setor[]) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const L = doc.internal.pageSize.getWidth(), A = doc.internal.pageSize.getHeight(), M = 40;
  const agora = new Date();
  const fimY = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const totalVisitas = Object.values(historico).reduce((t, l) => t + l.length, 0);

  doc.setFillColor(201, 79, 31); doc.rect(0, 0, L, 70, "F");
  const logo = await logoRelatorio();
  if (logo) { doc.setFillColor(255, 255, 255); doc.roundedRect(L - M - 46, 7, 46, 56, 6, 6, "F"); logoNoPdf(doc, logo, L - M - 46 + 7, 10, 50); }
  doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(18);
  doc.text(`${igreja} · Relatório das visitas do evangelismo`, M, 34);
  doc.setFont("helvetica", "normal"); doc.setFontSize(10);
  doc.text(`Gerado em ${agora.toLocaleString("pt-BR", { timeZone: TZ })}${geradoPor ? ` por ${geradoPor}` : ""} · uso interno da liderança`, M, 54);

  const n = (st: string) => fichas.filter((f) => f.status === st).length;
  autoTable(doc, {
    startY: 90, theme: "grid",
    head: [["Pessoas que aceitaram visita", "Aguardam", "Agendadas", "Visitadas", "Visitas registradas", "Novos membros"]],
    body: [[String(fichas.length), String(n("novo")), String(n("agendado")), String(n("retorno_feito")), String(totalVisitas), String(fichas.filter((f) => f.membro).length)]],
    headStyles: { fillColor: [40, 40, 40], fontSize: 8.5 }, styles: { fontSize: 12, halign: "center" }, margin: { left: M, right: M },
  });

  const ordem = [...fichas].sort((a, b) => (historico[b.id]?.length || 0) - (historico[a.id]?.length || 0) || (a.quem || "").localeCompare(b.quem || ""));
  let y = fimY() + 26;
  for (const f of ordem) {
    const vis = historico[f.id] || [];
    if (y > A - 160) { doc.addPage(); y = 50; }
    doc.setTextColor(20); doc.setFont("helvetica", "bold"); doc.setFontSize(13);
    doc.text(f.quem || "Morador(a)", M, y);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(110);
    doc.text(`${SITUACAO[f.status] || f.status} · ${vis.length} visita${vis.length === 1 ? "" : "s"}${vis.length ? ` · última em ${data(vis[0].visita_em)}` : ""}`, L - M, y, { align: "right" });
    const linhas: [string, string][] = [
      ["Endereço", f.rua],
      ["Setor", f.setor === 0 ? "Outro" : `${f.setor} · ${setorDe(f.setor, setores).nome}`],
      ["WhatsApp", zap(f.whatsapp)],
      ["E-mail", f.email || ""],
      ["Pedido de oração", f.pedido || ""],
      ["Primeiro contato", `${data(f.criado_em)}${f.trio ? ` · trio: ${f.trio}` : ""}`],
      ["Decisão por Cristo", f.membro ? `Sim · membro${f.data_decisao ? ` · decisão em ${data(f.data_decisao)}` : ""}${f.membro_user_id ? " · tem acesso ao app" : ""}` : "Ainda não"],
      ["Próxima visita", f.status === "agendado" && f.visita_em ? `${quando(f.visita_em)}${f.visita_resp ? ` · ${f.visita_resp}` : ""}` : ""],
      ["Anotações", f.obs_lideranca || ""],
    ];
    autoTable(doc, {
      startY: y + 8, theme: "plain", body: linhas.filter(([, v]) => v),
      styles: { fontSize: 9, cellPadding: 2.5 }, columnStyles: { 0: { cellWidth: 110, textColor: 110 }, 1: { textColor: 20 } },
      margin: { left: M, right: M },
    });
    if (vis.length) {
      autoTable(doc, {
        startY: fimY() + 4,
        head: [["#", "Data e hora", "Quem acompanhou", "Relatório"]],
        body: [...vis].reverse().map((e, i) => [String(i + 1), quando(e.visita_em), e.acompanhantes, e.relato]),
        headStyles: { fillColor: [201, 79, 31], fontSize: 8.5 }, styles: { fontSize: 8.5, cellPadding: 4, valign: "top" },
        columnStyles: { 0: { cellWidth: 18 }, 1: { cellWidth: 88 }, 2: { cellWidth: 110 } },
        alternateRowStyles: { fillColor: [248, 243, 239] }, margin: { left: M, right: M },
      });
    } else {
      doc.setFontSize(8.5); doc.setTextColor(140); doc.text("Nenhuma visita registrada ainda.", M, fimY() + 12);
    }
    y = fimY() + (vis.length ? 26 : 34);
    doc.setDrawColor(220); doc.line(M, y - 12, L - M, y - 12);
  }
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i); doc.setFontSize(8); doc.setTextColor(130);
    doc.text(`Contém dados pessoais — não compartilhar fora da liderança · página ${i} de ${total}`, M, A - 18);
  }
  doc.save(`relatorio-visitas-${agora.toLocaleDateString("en-CA", { timeZone: TZ })}.pdf`);
}
