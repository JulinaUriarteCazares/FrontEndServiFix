import { calculateServiceCommission } from '../src/commission.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSignInInput(email, password) {
  return String(email || '').trim() && String(password || '') ? null : 'required';
}

export function validateRegistrationInput({ name, email, phone, password, selectedState, selectedMunicipality }) {
  const account = String(email || '').trim();
  if (!String(name || '').trim() || !account || !String(phone || '').trim() || !String(password || '')) return 'required';
  if (!selectedState || !selectedMunicipality) return 'location';
  if (!EMAIL_PATTERN.test(account)) return 'email';
  if (String(password).length < 8) return 'password';
  return null;
}

export function validateServiceInput({ name, price, duration }) {
  if (!String(name || '').trim() || !String(duration || '').trim()) return 'required';
  if (!Number.isFinite(Number(price)) || Number(price) <= 0) return 'price';
  return null;
}

export function validateProductInput({ name, price, stock }) {
  if (!String(name || '').trim()) return 'name';
  if (!Number.isFinite(Number(price)) || Number(price) <= 0) return 'price';
  if (!Number.isInteger(Number(stock)) || Number(stock) < 1) return 'stock';
  return null;
}

export function validateAppointmentInput({ date, time, address, requiresAddress = false, now = new Date() }) {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || '').trim());
  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(time || '').trim());
  if (!dateMatch || !timeMatch) return 'date-time';

  const [, year, month, day] = dateMatch.map(Number);
  const [, hour, minute] = timeMatch.map(Number);
  const appointment = new Date(year, month - 1, day, hour, minute);
  if (
    appointment.getFullYear() !== year
    || appointment.getMonth() !== month - 1
    || appointment.getDate() !== day
    || appointment.getTime() <= now.getTime()
  ) return 'date-time';
  if (requiresAddress && !String(address || '').trim()) return 'address';
  return null;
}

export function getServicePreview(services = []) {
  return {
    visible: services.slice(0, 2),
    additional: services.slice(2),
  };
}

export function sameMunicipality(user, technician) {
  const userLocation = user?.location;
  const technicianLocation = technician?.location;
  if (!userLocation || !technicianLocation) return false;
  const userState = String(userLocation.stateCode || '');
  const technicianState = String(technicianLocation.stateCode || '');
  const userMunicipality = String(userLocation.municipalityCode || '');
  const technicianMunicipality = String(technicianLocation.municipalityCode || '');
  return Boolean(userState && technicianState && userMunicipality && technicianMunicipality)
    && userState === technicianState
    && userMunicipality === technicianMunicipality;
}

export function createServicePayment(order, clientId, paidAt = new Date().toISOString()) {
  if (!order?.id || !clientId || !order.service || order.clientId !== clientId || order.status !== 'terminado' || order.paid) return null;
  const total = Number(order.price);
  if (!order.techId || !Number.isFinite(total) || total <= 0) return null;
  return {
    id: `service-${order.id}`,
    clientId,
    techId: order.techId,
    concept: order.service,
    total,
    commission: calculateServiceCommission(total),
    status: 'Pagado',
    kind: 'servicio',
    orderId: order.id,
    paidAt,
  };
}

export function getNextAppointmentStatus(status, actor, action) {
  const transitions = {
    'tecnico:accept': { 'por aceptar': 'aceptado', esperando: 'aceptado' },
    'tecnico:propose': { 'por aceptar': 'reagendar', esperando: 'reagendar' },
    'tecnico:start': { confirmado: 'en camino' },
    'tecnico:complete': { 'en camino': 'terminado' },
    'cliente:confirm': { aceptado: 'confirmado', reagendar: 'confirmado' },
    'cliente:cancel': {
      'por aceptar': 'cancelado',
      esperando: 'cancelado',
      aceptado: 'cancelado',
      reagendar: 'cancelado',
      confirmado: 'cancelado',
    },
  };
  return transitions[`${actor}:${action}`]?.[status] || null;
}
