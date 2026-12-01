export const SERVICE_COMMISSION_RATE = 0.1;

export function calculateServiceCommission(amount) {
  const value = Number(amount);
  return Number.isFinite(value) && value > 0 ? Math.round(value * SERVICE_COMMISSION_RATE) : 0;
}
