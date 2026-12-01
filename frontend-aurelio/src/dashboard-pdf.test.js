import assert from "node:assert/strict";
import test from "node:test";
import { createDashboardPdf } from "./dashboard-pdf.js";

test("creates a downloadable report with the selected period and zero-sales rows", () => {
  const report = createDashboardPdf({
    granularity: "day",
    periodLabel: "9 nov – 15 nov 2026",
    summary: {
      grossSales: 90,
      commission: 0,
      technicianEarnings: 90,
      serviceCount: 0,
      partsUnits: 2,
    },
    periods: [
      { label: "lunes, 9 de noviembre de 2026", details: { grossSales: 0 } },
      { label: "sábado, 14 de noviembre de 2026", details: { grossSales: 90 } },
    ],
    technicians: [],
    services: [],
    parts: [],
  });
  const contents = report.pdf.output();

  assert.match(contents, /^%PDF-/);
  assert.equal(report.filename, "servifix-reporte-day-9-nov-15-nov-2026.pdf");
  assert.ok(contents.includes("Ventas totales"));
  assert.ok(contents.includes("lunes, 9 de noviembre de 2026"));
});
