import assert from "node:assert/strict";
import test from "node:test";
import { buildDashboardMetrics, calculateServiceCommission } from "./dashboard-metrics.js";

const localTech = {
  id: "local-tech",
  name: "Técnico local",
  oficio: "Electricista",
  location: { stateCode: "26", municipalityCode: "26055" },
  services: [{ name: "Revisión eléctrica" }],
};

test("calculates a 10% service commission and excludes other municipalities", () => {
  const payments = [
    { id: "service", techId: "local-tech", kind: "servicio", concept: "Revisión eléctrica", total: 500, status: "Pagado", paidAt: "2026-11-14T10:00:00-07:00" },
    { id: "part", techId: "local-tech", kind: "refaccion", concept: "Foco LED 9W · refacción", total: 90, status: "Pagado", paidAt: "2026-11-14T11:00:00-07:00", items: [{ name: "Foco LED 9W", quantity: 2, unitPrice: 45, total: 90 }] },
    { id: "outside", techId: "outside-tech", kind: "servicio", concept: "Servicio externo", total: 900, status: "Pagado", paidAt: "2026-11-14T12:00:00-07:00" },
  ];
  const metrics = buildDashboardMetrics({
    payments,
    technicians: [
      localTech,
      { ...localTech, id: "outside-tech", location: { stateCode: "26", municipalityCode: "26018" } },
      { ...localTech, id: "other-state-tech", location: { stateCode: "08", municipalityCode: "26055" } },
    ],
    products: [],
  });

  assert.equal(calculateServiceCommission(500), 50);
  assert.equal(metrics.totals.grossSales, 590);
  assert.equal(metrics.totals.commission, 50);
  assert.equal(metrics.totals.technicianEarnings, 540);
  assert.equal(metrics.totals.partsUnits, 2);
  assert.equal(metrics.totals.parts[0].technician, "Técnico local");
});

test("groups paid local transactions by day, month, and year", () => {
  const payments = [
    { id: "first", techId: "local-tech", kind: "servicio", concept: "Revisión eléctrica", total: 500, status: "Pagado", paidAt: "2026-11-14T10:00:00-07:00" },
    { id: "second", techId: "local-tech", kind: "servicio", concept: "Revisión eléctrica", total: 300, status: "Pagado", paidAt: "2026-11-15T10:00:00-07:00" },
    { id: "last-year", techId: "local-tech", kind: "servicio", concept: "Revisión eléctrica", total: 100, status: "Pagado", paidAt: "2025-12-10T10:00:00-07:00" },
    { id: "unpaid", techId: "local-tech", kind: "servicio", concept: "Cambio de contacto", total: 200, status: "Por pagar", paidAt: "2026-11-15T11:00:00-07:00" },
  ];
  const technicians = [localTech];
  const week = buildDashboardMetrics({ payments, technicians, granularity: "day", selectedDate: "2026-11-14" });
  const months = buildDashboardMetrics({ payments, technicians, granularity: "month", selectedYear: 2026 });
  const years = buildDashboardMetrics({ payments, technicians, granularity: "year", selectedYear: 2026 });

  assert.equal(week.trend.length, 7);
  assert.equal(week.trend[0].details.grossSales, 0);
  assert.equal(week.totals.grossSales, 800);
  assert.equal(months.trend.length, 12);
  assert.equal(months.trend.find((bucket) => bucket.key === "2026-01").details.grossSales, 0);
  assert.equal(months.trend.find((bucket) => bucket.key === "2026-11").details.serviceCount, 2);
  assert.equal(months.totals.grossSales, 800);
  assert.equal(years.trend.length, 2);
  assert.equal(years.trend.find((bucket) => bucket.key === "2025").details.grossSales, 100);
  assert.equal(years.totals.grossSales, 800);
  assert.equal(buildDashboardMetrics({ payments, technicians, granularity: "year", selectedYear: 2025 }).totals.grossSales, 100);
});
