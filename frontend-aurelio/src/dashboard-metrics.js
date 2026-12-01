import { isInServiceArea } from "./data/region.js";
import { calculateServiceCommission } from "./commission.js";

export { calculateServiceCommission } from "./commission.js";

function paymentDate(payment) {
  if (!payment.paidAt) return null;
  const date = new Date(payment.paidAt);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateFromValue(value, fallback = new Date()) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (match) {
    const [, year, month, day] = match.map(Number);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) return date;
  }
  return new Date(fallback.getFullYear(), fallback.getMonth(), fallback.getDate());
}

function periodFor(date, granularity) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const key = granularity === "day"
    ? dateKey(date)
    : granularity === "year"
      ? String(year)
      : `${year}-${month}`;
  const label = granularity === "day"
    ? new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(date)
    : granularity === "year"
      ? String(year)
      : new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric" }).format(date);
  const shortLabel = granularity === "day"
    ? `${new Intl.DateTimeFormat("es-MX", { weekday: "short" }).format(date).replace(".", "")} ${date.getDate()}`
    : granularity === "year"
      ? String(year)
      : new Intl.DateTimeFormat("es-MX", { month: "short" }).format(date).replace(".", "");
  return { key, label, shortLabel };
}

function addDays(date, amount) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
}

function startOfWeek(date) {
  const mondayOffset = (date.getDay() + 6) % 7;
  return addDays(date, -mondayOffset);
}

function isPaid(payment) {
  return String(payment.status || "").toLowerCase() === "pagado";
}

function summarizePayments(payments, technicians, products) {
  const techById = new Map(technicians.map((tech) => [tech.id, tech]));
  const productById = new Map(products.map((product) => [product.id, product]));
  const technicianTotals = new Map(technicians.map((tech) => [tech.id, {
    id: tech.id,
    name: tech.name,
    trade: tech.oficio,
    offeredServices: (tech.services || []).map((service) => service.name),
    serviceCount: 0,
    serviceRevenue: 0,
    commission: 0,
    partsRevenue: 0,
    partsUnits: 0,
  }]));
  const services = new Map();
  const parts = new Map();
  let grossSales = 0;
  let serviceRevenue = 0;
  let partsRevenue = 0;
  let commission = 0;
  let serviceCount = 0;
  let partsUnits = 0;

  payments.forEach((payment) => {
    if (!isPaid(payment) || !techById.has(payment.techId)) return;
    const total = Number(payment.total) || 0;
    const technician = technicianTotals.get(payment.techId);
    grossSales += total;

    if (payment.kind !== "refaccion") {
      const fee = calculateServiceCommission(total);
      const name = payment.serviceName || payment.concept || "Servicio";
      const key = `${payment.techId}\u0000${name}`;
      const service = services.get(key) || {
        name,
        technician: technician.name,
        count: 0,
        revenue: 0,
        commission: 0,
      };
      service.count += 1;
      service.revenue += total;
      service.commission += fee;
      services.set(key, service);
      technician.serviceCount += 1;
      technician.serviceRevenue += total;
      technician.commission += fee;
      serviceRevenue += total;
      commission += fee;
      serviceCount += 1;
      return;
    }

    partsRevenue += total;
    const items = Array.isArray(payment.items) && payment.items.length
      ? payment.items
      : [{
        productId: payment.productId,
        name: payment.concept?.replace(/\s+·\s+refacción$/i, "") || "Refacción",
        quantity: payment.quantity || 1,
        total,
      }];
    items.forEach((item) => {
      const product = productById.get(item.productId);
      const name = item.name || product?.name || "Refacción";
      const quantity = Math.max(1, Number(item.quantity) || 1);
      const lineTotal = Number(item.total)
        || (Number(item.unitPrice ?? product?.price) || 0) * quantity
        || total;
      const key = `${payment.techId}\u0000${item.productId || name}`;
      const part = parts.get(key) || {
        name,
        technician: technician.name,
        quantity: 0,
        revenue: 0,
      };
      part.quantity += quantity;
      part.revenue += lineTotal;
      parts.set(key, part);
      technician.partsRevenue += lineTotal;
      technician.partsUnits += quantity;
      partsUnits += quantity;
    });
  });

  const techniciansByEarnings = [...technicianTotals.values()]
    .map((tech) => ({
      ...tech,
      netEarnings: tech.serviceRevenue - tech.commission + tech.partsRevenue,
    }))
    .sort((a, b) => b.netEarnings - a.netEarnings || a.name.localeCompare(b.name, "es-MX"));

  return {
    grossSales,
    serviceRevenue,
    partsRevenue,
    commission,
    technicianEarnings: serviceRevenue - commission + partsRevenue,
    serviceCount,
    partsUnits,
    technicians: techniciansByEarnings,
    services: [...services.values()].sort((a, b) => b.count - a.count || b.revenue - a.revenue),
    parts: [...parts.values()].sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue),
  };
}

export function buildDashboardMetrics({
  payments = [],
  technicians = [],
  products = [],
  granularity = "month",
  selectedDate,
  selectedYear,
}) {
  const localTechnicians = technicians.filter((tech) => isInServiceArea(tech.location));
  const localTechIds = new Set(localTechnicians.map((tech) => tech.id));
  const localPaid = payments.filter((payment) => isPaid(payment) && localTechIds.has(payment.techId));
  const datedPayments = [];
  let undatedCount = 0;

  localPaid.forEach((payment) => {
    const date = paymentDate(payment);
    if (!date) {
      undatedCount += 1;
      return;
    }
    datedPayments.push({ payment, date });
  });

  const today = new Date();
  const anchorDate = dateFromValue(selectedDate, today);
  const requestedYear = Number(selectedYear);
  const year = Number.isInteger(requestedYear) && requestedYear >= 1900 && requestedYear <= 9999
    ? requestedYear
    : anchorDate.getFullYear();
  const paymentYears = datedPayments.map(({ date }) => date.getFullYear());
  const firstAvailableYear = Math.min(year, today.getFullYear(), ...(paymentYears.length ? paymentYears : [year]));
  const lastAvailableYear = Math.max(year, today.getFullYear(), ...(paymentYears.length ? paymentYears : [year]));
  const years = Array.from({ length: lastAvailableYear - firstAvailableYear + 1 }, (_, index) => String(firstAvailableYear + index)).reverse();
  let periodDates;
  let rangeLabel;

  if (granularity === "day") {
    const monday = startOfWeek(anchorDate);
    periodDates = Array.from({ length: 7 }, (_, index) => addDays(monday, index));
    const weekStart = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short" }).format(monday);
    const weekEnd = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric" }).format(addDays(monday, 6));
    rangeLabel = `${weekStart} – ${weekEnd}`;
  } else if (granularity === "month") {
    periodDates = Array.from({ length: 12 }, (_, index) => new Date(year, index, 1));
    rangeLabel = `Año ${year}`;
  } else {
    const firstYear = Math.min(year, ...(paymentYears.length ? paymentYears : [year]));
    const lastYear = Math.max(year, today.getFullYear(), ...(paymentYears.length ? paymentYears : [year]));
    periodDates = Array.from({ length: lastYear - firstYear + 1 }, (_, index) => new Date(firstYear + index, 0, 1));
    rangeLabel = `Año ${year}`;
  }

  const groupedPayments = new Map();
  datedPayments.forEach(({ payment, date }) => {
    const key = periodFor(date, granularity).key;
    const group = groupedPayments.get(key) || [];
    group.push(payment);
    groupedPayments.set(key, group);
  });
  const trend = periodDates.map((date) => {
    const period = periodFor(date, granularity);
    return {
      ...period,
      details: summarizePayments(groupedPayments.get(period.key) || [], localTechnicians, products),
    };
  });

  const scopedPayments = granularity === "day"
    ? datedPayments
      .filter(({ date }) => date >= periodDates[0] && date < addDays(periodDates[6], 1))
      .map(({ payment }) => payment)
    : granularity === "month"
      ? datedPayments.filter(({ date }) => date.getFullYear() === year).map(({ payment }) => payment)
      : datedPayments.filter(({ date }) => date.getFullYear() === year).map(({ payment }) => payment);

  return {
    totals: summarizePayments(scopedPayments, localTechnicians, products),
    trend,
    undatedCount,
    years,
    selectedYear: year,
    rangeLabel,
  };
}
