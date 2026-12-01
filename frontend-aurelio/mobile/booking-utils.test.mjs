import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createServicePayment,
  getNextAppointmentStatus,
  getServicePreview,
  sameMunicipality,
  validateAppointmentInput,
  validateProductInput,
  validateRegistrationInput,
  validateServiceInput,
  validateSignInInput,
} from './booking-utils.mjs';

test('validates required login and registration fields', () => {
  assert.equal(validateSignInInput('', ''), 'required');
  assert.equal(validateSignInInput('user@example.com', 'password'), null);
  assert.equal(validateRegistrationInput({ name: '', email: '', phone: '', password: '' }), 'required');
  assert.equal(validateRegistrationInput({
    name: 'Cliente',
    email: 'cliente@example.com',
    phone: '6441234567',
    password: '12345678',
    selectedState: { id: '26' },
    selectedMunicipality: { id: '26018' },
  }), null);
});

test('rejects invalid registration email, location, and short passwords', () => {
  const input = {
    name: 'Cliente',
    email: 'cliente@example.com',
    phone: '6441234567',
    password: '12345678',
    selectedState: { id: '26' },
    selectedMunicipality: { id: '26018' },
  };
  assert.equal(validateRegistrationInput({ ...input, email: 'not-an-email' }), 'email');
  assert.equal(validateRegistrationInput({ ...input, selectedMunicipality: null }), 'location');
  assert.equal(validateRegistrationInput({ ...input, password: 'short' }), 'password');
});

test('validates service and inventory form values', () => {
  assert.equal(validateServiceInput({ name: ' ', price: 250, duration: '1 h' }), 'required');
  assert.equal(validateServiceInput({ name: 'Instalación', price: 0, duration: '1 h' }), 'price');
  assert.equal(validateServiceInput({ name: 'Instalación', price: '250', duration: '1 h' }), null);
  assert.equal(validateProductInput({ name: 'Cinta', price: 40, stock: 0 }), 'stock');
  assert.equal(validateProductInput({ name: 'Cinta', price: 'no', stock: 3 }), 'price');
  assert.equal(validateProductInput({ name: 'Cinta', price: 40, stock: '3' }), null);
});

test('validates appointment date, time, address, and future schedule', () => {
  const now = new Date(2026, 10, 30, 12, 0);
  assert.equal(validateAppointmentInput({ date: '2026-02-30', time: '10:00', now }), 'date-time');
  assert.equal(validateAppointmentInput({ date: '2026-12-01', time: '25:00', now }), 'date-time');
  assert.equal(validateAppointmentInput({ date: '2026-11-30', time: '11:59', now }), 'date-time');
  assert.equal(validateAppointmentInput({
    date: '2026-12-01',
    time: '10:00',
    requiresAddress: true,
    now,
  }), 'address');
  assert.equal(validateAppointmentInput({
    date: '2026-12-01',
    time: '10:00',
    address: 'Calle 1',
    requiresAddress: true,
    now,
  }), null);
});

test('limits technician cards to two services and separates additional services', () => {
  const services = [{ id: '1' }, { id: '2' }, { id: '3' }];
  const preview = getServicePreview(services);
  assert.deepEqual(preview.visible, services.slice(0, 2));
  assert.deepEqual(preview.additional, services.slice(2));
  assert.deepEqual(getServicePreview(services.slice(0, 2)).additional, []);
});

test('matches services only within the same state and municipality', () => {
  const sanLuisClient = { location: { stateCode: '26', municipalityCode: '26055' } };
  const sanLuisTech = { location: { stateCode: 26, municipalityCode: 26055 } };
  const cajemeTech = { location: { stateCode: '26', municipalityCode: '26018' } };
  const otherStateTech = { location: { stateCode: '08', municipalityCode: '26055' } };

  assert.equal(sameMunicipality(sanLuisClient, sanLuisTech), true);
  assert.equal(sameMunicipality(sanLuisClient, cajemeTech), false);
  assert.equal(sameMunicipality(sanLuisClient, otherStateTech), false);
  assert.equal(sameMunicipality(sanLuisClient, {}), false);
});

test('records the 10% commission only when the client pays a completed service', () => {
  const order = { id: 'order-1', clientId: 'client-1', techId: 'tech-1', service: 'Revisión', price: 500, status: 'terminado', paid: false };
  const payment = createServicePayment(order, 'client-1', '2026-11-14T12:00:00-07:00');
  assert.equal(payment.commission, 50);
  assert.equal(payment.total, 500);
  assert.equal(payment.status, 'Pagado');
  assert.equal(payment.paidAt, '2026-11-14T12:00:00-07:00');
  assert.equal(createServicePayment({ ...order, status: 'por aceptar' }, 'client-1'), null);
  assert.equal(createServicePayment(order, 'other-client'), null);
  assert.equal(createServicePayment({ ...order, paid: true }, 'client-1'), null);
});

test('allows only the intended technician and client appointment transitions', () => {
  assert.equal(getNextAppointmentStatus('por aceptar', 'tecnico', 'accept'), 'aceptado');
  assert.equal(getNextAppointmentStatus('aceptado', 'cliente', 'confirm'), 'confirmado');
  assert.equal(getNextAppointmentStatus('reagendar', 'cliente', 'confirm'), 'confirmado');
  assert.equal(getNextAppointmentStatus('aceptado', 'cliente', 'cancel'), 'cancelado');
  assert.equal(getNextAppointmentStatus('confirmado', 'tecnico', 'start'), 'en camino');
  assert.equal(getNextAppointmentStatus('por aceptar', 'cliente', 'start'), null);
  assert.equal(getNextAppointmentStatus('en camino', 'cliente', 'cancel'), null);
});
