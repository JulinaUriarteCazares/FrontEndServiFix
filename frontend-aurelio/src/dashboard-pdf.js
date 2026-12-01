import { jsPDF } from "jspdf";

function money(value) {
  return `$${Number(value || 0).toLocaleString("es-MX")} MXN`;
}

export function createDashboardPdf({ granularity, periodLabel, summary, periods, technicians, services, parts }) {
  const pdf = new jsPDF({ format: "a4", unit: "mm" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const margin = 16;
  const right = pageWidth - margin;
  let y = 16;

  const ensureSpace = (height) => {
    if (y + height > 280) {
      pdf.addPage();
      y = 18;
    }
  };
  const section = (title) => {
    ensureSpace(14);
    y += 3;
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12);
    pdf.setTextColor(13, 64, 60);
    pdf.text(title, margin, y);
    y += 7;
  };
  const row = (label, value, detail = "") => {
    const lines = pdf.splitTextToSize(label, pageWidth - margin * 2 - 38);
    ensureSpace(lines.length * 5 + (detail ? 11 : 6));
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9.5);
    pdf.setTextColor(31, 47, 43);
    pdf.text(lines, margin, y);
    pdf.setFont("helvetica", "bold");
    if (String(value)) pdf.text(String(value), right, y, { align: "right" });
    y += Math.max(5, lines.length * 4.5);
    if (detail) {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.setTextColor(102, 119, 116);
      pdf.text(pdf.splitTextToSize(detail, pageWidth - margin * 2), margin, y);
      y += 5;
    }
    y += 1;
  };

  pdf.setFillColor(13, 64, 60);
  pdf.rect(0, 0, pageWidth, 34, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(17);
  pdf.setTextColor(255, 255, 255);
  pdf.text("ServiFix · Reporte de actividad", margin, y);
  y += 8;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.text("San Luis Río Colorado, Sonora", margin, y);
  pdf.text(`Periodo: ${periodLabel}`, right, y, { align: "right" });
  y = 43;

  section("Resumen");
  row("Ventas totales", money(summary.grossSales));
  row("Comisión ServiFix (10%)", money(summary.commission));
  row("Ingreso neto de técnicos", money(summary.technicianEarnings));
  row("Servicios pagados", summary.serviceCount);
  row("Unidades de refacciones vendidas", summary.partsUnits);

  section(granularity === "day" ? "Ventas por día" : granularity === "month" ? "Ventas por mes" : "Ventas por año");
  periods.forEach((period) => row(period.label, money(period.details.grossSales)));

  section("Ingreso por técnico");
  technicians.forEach((tech) => row(
    tech.name,
    money(tech.netEarnings),
    `${tech.trade} · ${tech.serviceCount} servicios · comisión ${money(tech.commission)} · refacciones ${money(tech.partsRevenue)}`,
  ));

  section("Servicios contratados");
  services.length
    ? services.forEach((service) => row(`${service.name} · ${service.technician}`, `${service.count} · ${money(service.revenue)}`, `Comisión: ${money(service.commission)}`))
    : row("Sin servicios pagados en este periodo", "");

  section("Refacciones vendidas");
  parts.length
    ? parts.forEach((part) => row(`${part.name} · ${part.technician}`, `${part.quantity} uds · ${money(part.revenue)}`))
    : row("Sin refacciones vendidas en este periodo", "");

  const periodSlug = String(periodLabel || granularity)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  const filename = `servifix-reporte-${granularity}-${periodSlug || "periodo"}.pdf`;
  return { pdf, filename };
}

export function downloadDashboardPdf(options) {
  const { pdf, filename } = createDashboardPdf(options);
  pdf.save(filename);
  return filename;
}
