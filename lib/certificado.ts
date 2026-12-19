// Certificado de etapa concluída (PDF A4 deitado), com o logotipo da igreja.
import { logoNoPdf, logoRelatorio } from "./logo-relatorio";

export async function baixarCertificado(o: { nome: string; etapa: string; igreja: string; data: string; cor: string }) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const hex = o.cor.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) || 0);
  doc.setDrawColor(r, g, b); doc.setLineWidth(6); doc.rect(24, 24, W - 48, H - 48);
  doc.setLineWidth(1.2); doc.rect(36, 36, W - 72, H - 72);
  const logo = await logoRelatorio();
  if (logo) logoNoPdf(doc, logo, W / 2 - 30, 60, 90);
  doc.setTextColor(40, 40, 40);
  doc.setFont("helvetica", "normal"); doc.setFontSize(14);
  doc.text(o.igreja.toUpperCase(), W / 2, 178, { align: "center" });
  doc.setFont("helvetica", "bold"); doc.setFontSize(34); doc.setTextColor(r, g, b);
  doc.text("Certificado", W / 2, 222, { align: "center" });
  doc.setTextColor(40, 40, 40); doc.setFont("helvetica", "normal"); doc.setFontSize(14);
  doc.text("Certificamos que", W / 2, 266, { align: "center" });
  doc.setFont("helvetica", "bold"); doc.setFontSize(28);
  doc.text(o.nome, W / 2, 306, { align: "center" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(14);
  doc.text("concluiu a etapa", W / 2, 340, { align: "center" });
  doc.setFont("helvetica", "bold"); doc.setFontSize(22);
  doc.text(o.etapa, W / 2, 374, { align: "center" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(12);
  doc.text(`da Caminhada, em ${o.data}.`, W / 2, 402, { align: "center" });
  doc.setDrawColor(120, 120, 120); doc.setLineWidth(0.6); doc.line(W / 2 - 120, H - 92, W / 2 + 120, H - 92);
  doc.setFontSize(10); doc.text("Liderança", W / 2, H - 78, { align: "center" });
  doc.save(`certificado-${o.etapa.normalize("NFD").replace(/[^\w]+/g, "-").toLowerCase()}.pdf`);
}
