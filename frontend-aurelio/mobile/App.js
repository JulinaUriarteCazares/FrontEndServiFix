import { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Image, Modal, Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import Manrope from '@expo-google-fonts/manrope/400Regular/Manrope_400Regular.ttf';
import ManropeSemiBold from '@expo-google-fonts/manrope/600SemiBold/Manrope_600SemiBold.ttf';
import ManropeBold from '@expo-google-fonts/manrope/700Bold/Manrope_700Bold.ttf';
import ManropeExtraBold from '@expo-google-fonts/manrope/800ExtraBold/Manrope_800ExtraBold.ttf';
import OutfitBold from '@expo-google-fonts/outfit/700Bold/Outfit_700Bold.ttf';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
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
import { calculateServiceCommission } from '../src/commission.js';
import seed from '../src/data/db.json';
import { isInServiceArea, SERVICE_AREA } from '../src/data/region.js';

const STORAGE_KEY = 'servifix-mobile-v1';
const COLORS = {
  ink: '#14221f',
  green: '#0d403c',
  teal: '#0f5c56',
  mint: '#e7f2f0',
  orange: '#e07a2f',
  paper: '#f4f7f6',
  white: '#ffffff',
  muted: '#667774',
  line: '#e3ecea',
  red: '#a11f1f',
};
const CATEGORY_ICONS = { Electricidad: 'zap', Plomería: 'tool', Jardín: 'wind', Mecánica: 'truck' };
const PRODUCT_IMAGES = {
  foco: require('./assets/products/led-bulb.jpg'),
  cinta: require('./assets/products/teflon-tape.jpg'),
  'llave-paso': require('./assets/products/shutoff-valve.jpg'),
  bateria: require('./assets/products/car-battery.jpg'),
};
const DEFAULT_LOCATION = { ...SERVICE_AREA };
const LEGACY_DEFAULT_LOCATION = { state: 'Sonora', stateCode: '26', municipality: 'Cajeme', municipalityCode: '26018' };
const SERVICE_AREA_STATE = { id: SERVICE_AREA.stateCode, name: SERVICE_AREA.state };
const SERVICE_AREA_MUNICIPALITY = { id: SERVICE_AREA.municipalityCode, name: SERVICE_AREA.municipality };
const TABS = {
  cliente: [
    { key: 'home', title: 'Inicio', icon: 'home' },
    { key: 'services', title: 'Servicios', icon: 'search' },
    { key: 'shop', title: 'Refacciones', icon: 'package' },
    { key: 'orders', title: 'Mis citas', icon: 'calendar' },
    { key: 'account', title: 'Cuenta', icon: 'user' },
  ],
  tecnico: [
    { key: 'work', title: 'Servicios', icon: 'briefcase' },
    { key: 'orders', title: 'Agenda', icon: 'calendar' },
    { key: 'shop', title: 'Inventario', icon: 'package' },
    { key: 'account', title: 'Cuenta', icon: 'user' },
  ],
};

function freshState() {
  const data = JSON.parse(JSON.stringify({
    ...seed,
    session: null,
    cart: null,
    notifications: [],
    hiddenTechs: [],
  }));
  return {
    ...data,
    users: data.users.map((user) => ({ ...user, location: user.location || DEFAULT_LOCATION })),
    techs: data.techs.map((tech) => ({ ...tech, location: tech.location || DEFAULT_LOCATION })),
  };
}

function isCompletedService(order) {
  return ['terminado', 'pagado'].includes(order.status);
}

function technicianReviews(state, techId) {
  return state.reviews.filter((review) => review.techId === techId);
}

function technicianRating(state, tech) {
  const reviews = technicianReviews(state, tech.id);
  if (!reviews.length) return null;
  return reviews.reduce((total, review) => total + Number(review.stars || 0), 0) / reviews.length;
}

function makeNotification(recipientId, orderId, title, message) {
  return {
    id: `notification-${Date.now()}-${recipientId}`,
    recipientId,
    orderId,
    title,
    message,
    createdAt: new Date().toISOString(),
    read: false,
  };
}

function serviceStatusLabel(status, role) {
  return {
    'por aceptar': 'Esperando confirmación',
    esperando: 'Esperando confirmación',
    reagendar: 'Horario alternativo propuesto',
    aceptado: role === 'tecnico' ? 'Esperando confirmación del cliente' : 'El técnico aceptó · confirma la cita',
    confirmado: 'Cita confirmada por el cliente',
    'en camino': 'En camino',
    terminado: 'Terminado',
    pagado: 'Pagado',
    cancelado: 'Cancelada por el cliente',
  }[status] || status;
}

function showAppointmentValidationError(error) {
  if (error === 'address') {
    Alert.alert('Falta tu dirección', 'Agrega la dirección donde se realizará el servicio.');
    return;
  }
  Alert.alert('Elige una fecha y hora válidas', 'Usa AAAA-MM-DD y HH:MM; la cita debe ser en el futuro.');
}

function normalizeSearch(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-MX');
}

function money(value) {
  return `$${Number(value || 0).toLocaleString('es-MX')} MXN`;
}

function Button({ children, onPress, secondary = false, disabled = false, compact = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.buttonSecondary,
        compact && styles.buttonCompact,
        disabled && styles.buttonDisabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      <Text style={[styles.buttonText, secondary && styles.buttonSecondaryText]}>{children}</Text>
    </Pressable>
  );
}

function Pill({ children, tone = 'green' }) {
  return (
    <View style={[styles.pill, tone === 'orange' && styles.pillOrange, tone === 'gray' && styles.pillGray]}>
      <Text style={[styles.pillText, tone === 'orange' && styles.pillOrangeText, tone === 'gray' && styles.pillGrayText]}>{children}</Text>
    </View>
  );
}

function SectionTitle({ title, action, onAction }) {
  return (
    <View style={styles.sectionTitleRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action ? <Pressable onPress={onAction}><Text style={styles.linkText}>{action}</Text></Pressable> : null}
    </View>
  );
}

function AppointmentFields({ date, setDate, time, setTime, helperText = 'Elige cuándo te gustaría recibir el servicio. El técnico debe confirmarlo.' }) {
  return (
    <View style={styles.appointmentFields}>
      <Text style={styles.mutedText}>{helperText}</Text>
      <View style={styles.formRow}>
        <View style={styles.formInput}>
          <Text style={styles.inputLabel}>FECHA</Text>
          <TextInput value={date} onChangeText={setDate} style={styles.input} placeholder="AAAA-MM-DD" autoCapitalize="none" autoCorrect={false} keyboardType="numbers-and-punctuation" />
        </View>
        <View style={styles.formInput}>
          <Text style={styles.inputLabel}>HORA (24 H)</Text>
          <TextInput value={time} onChangeText={setTime} style={styles.input} placeholder="HH:MM" autoCapitalize="none" autoCorrect={false} keyboardType="numbers-and-punctuation" />
        </View>
      </View>
    </View>
  );
}

function ServiceBookingModal({ tech, service, user, update, visible, onClose, onBooked }) {
  const [address, setAddress] = useState('');
  const [appointmentDate, setAppointmentDate] = useState('');
  const [appointmentTime, setAppointmentTime] = useState('');

  useEffect(() => {
    if (visible) {
      setAddress('');
      setAppointmentDate('');
      setAppointmentTime('');
    }
  }, [service?.id, visible]);

  if (!tech || !service) return null;
  const commission = calculateServiceCommission(service.price);

  const bookService = () => {
    const validationError = validateAppointmentInput({
      date: appointmentDate,
      time: appointmentTime,
      address,
      requiresAddress: service.home,
    });
    if (validationError) {
      showAppointmentValidationError(validationError);
      return;
    }

    const when = `${appointmentDate.trim()} · ${appointmentTime.trim()}`;
    const order = {
      id: `m-${Date.now()}`,
      clientId: user.id,
      techId: tech.id,
      service: service.name,
      when,
      where: service.home ? 'a domicilio' : 'en su local',
      address: service.home ? address.trim() : tech.place,
      price: service.price,
      commission,
      status: 'por aceptar',
      paid: false,
    };
    update((current) => ({
      ...current,
      orders: [order, ...current.orders],
      notifications: [
        makeNotification(tech.id, order.id, 'Nueva solicitud de servicio', `${user.name} solicita ${service.name} por ${money(service.price)} para ${when}.`),
        makeNotification(user.id, order.id, 'Solicitud enviada', `Tu solicitud de ${service.name} por ${money(service.price)} espera confirmación del técnico.`),
        ...(current.notifications || []),
      ],
    }));
    Alert.alert('Solicitud enviada', `${service.name} cuesta ${money(service.price)}. La cita queda pendiente hasta que ${tech.name} la confirme.`);
    onBooked();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.bookingModal}>
        <View style={styles.locationModalHeader}>
          <View style={styles.flexOne}>
            <Text style={styles.locationModalTitle}>Solicitar servicio</Text>
            <Text style={styles.mutedText}>{tech.name}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar solicitud" onPress={onClose} style={styles.closeButton}>
            <Feather name="x" size={20} color={COLORS.ink} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
          <View style={[styles.infoCard, styles.elevatedCard]}>
            <Text style={styles.cardTitle}>{service.name}</Text>
            <Text style={styles.mutedText}>{service.time} · {service.home ? 'A domicilio' : 'En taller'}</Text>
            <Text style={styles.productPrice}>{money(service.price)}</Text>
            <Text style={styles.mutedText}>Comisión ServiFix (10%): {money(commission)} · El técnico recibe {money(service.price - commission)} al pagar.</Text>
          </View>
          {service.home ? <TextInput value={address} onChangeText={setAddress} style={styles.input} placeholder="Dirección donde se realizará el servicio" /> : null}
          <AppointmentFields date={appointmentDate} setDate={setAppointmentDate} time={appointmentTime} setTime={setAppointmentTime} />
          <Button onPress={bookService}>Enviar solicitud pendiente</Button>
          <Text style={styles.mutedText}>La cita aparecerá en “Mis citas” como pendiente hasta que el técnico responda.</Text>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function AuthScreen({ state, update }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('cliente');
  const selectedState = SERVICE_AREA_STATE;
  const selectedMunicipality = SERVICE_AREA_MUNICIPALITY;

  const signIn = () => {
    if (validateSignInInput(email, password)) {
      Alert.alert('Faltan datos', 'Escribe tu correo y contraseña para iniciar sesión.');
      return;
    }
    const user = state.users.find((item) => item.email.toLowerCase() === email.trim().toLowerCase()
      && item.password === password);
    if (!user) {
      Alert.alert('No pudimos iniciar sesión', 'Revisa el correo y la contraseña.');
      return;
    }
    if (user.role === 'admin') {
      Alert.alert('Cuenta no disponible', 'El acceso administrativo se realiza desde el sitio web.');
      return;
    }
    if (!isInServiceArea(user.location)) {
      Alert.alert('Fuera de cobertura', 'ServiFix opera únicamente en San Luis Río Colorado, Sonora.');
      return;
    }
    update((current) => ({ ...current, session: { userId: user.id, role: user.role } }));
  };

  const signUp = () => {
    const account = email.trim().toLowerCase();
    const validationError = validateRegistrationInput({
      name,
      email: account,
      phone,
      password,
      selectedState,
      selectedMunicipality,
    });
    if (validationError === 'required') {
      Alert.alert('Faltan datos', 'Completa tu nombre, correo, teléfono, ubicación y contraseña.');
      return;
    }
    if (validationError === 'location') {
      Alert.alert('Falta tu ubicación', 'Selecciona el estado y municipio donde te encuentras.');
      return;
    }
    if (validationError === 'email') {
      Alert.alert('Correo inválido', 'Escribe un correo electrónico válido.');
      return;
    }
    if (validationError === 'password') {
      Alert.alert('Contraseña muy corta', 'Usa al menos 8 caracteres.');
      return;
    }
    if (state.users.some((item) => item.email.toLowerCase() === account)) {
      Alert.alert('Cuenta existente', 'Ya existe una cuenta con ese correo. Inicia sesión.');
      return;
    }
    const id = `mobile-${Date.now()}`;
    const location = {
      state: selectedState.name,
      stateCode: selectedState.id,
      municipality: selectedMunicipality.name,
      municipalityCode: selectedMunicipality.id,
    };
    const user = { id, name: name.trim(), email: account, phone: phone.trim(), password, role, address: '', location };
    const technician = role === 'tecnico' ? {
      id, name: user.name, oficio: 'Técnico', initials: user.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase(),
      rating: 0, jobs: 0, zone: location.municipality, place: 'Punto de atención por definir', phone: user.phone,
      email: user.email, bio: 'Perfil nuevo de técnico.', services: [], location,
    } : null;
    update((current) => ({
      ...current,
      users: [...current.users, user],
      techs: technician ? [...current.techs, technician] : current.techs,
      session: { userId: id, role },
    }));
  };

  return (
    <SafeAreaView style={styles.loginSafe}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.paper} />
      <ScrollView contentContainerStyle={styles.loginContent} keyboardShouldPersistTaps="handled">
        <View style={styles.loginHero}>
          <View style={styles.brandMarkWrap}><Feather name="tool" size={18} color={COLORS.white} /><Text style={styles.brandMark}>ServiFix</Text></View>
          <Text style={styles.loginHeadline}>Servicios técnicos,{'\n'}sin complicaciones.</Text>
          <Text style={styles.loginSubheading}>Especialistas locales y refacciones en un solo lugar.</Text>
        </View>
        <View style={styles.loginPanel}>
          <Text style={styles.loginTitle}>{mode === 'login' ? 'Inicia sesión' : 'Crea tu cuenta'}</Text>
          <Text style={styles.mutedText}>{mode === 'login' ? 'Ingresa con el correo y contraseña de tu cuenta.' : 'Elige cómo quieres usar ServiFix.'}</Text>
          {mode === 'register' ? (
            <>
              <View style={styles.roleRow}>
                {['cliente', 'tecnico'].map((item) => (
                  <Pressable key={item} onPress={() => setRole(item)} style={[styles.roleChoice, role === item && styles.roleChoiceActive]}>
                    <Feather name={item === 'cliente' ? 'user' : 'tool'} size={16} color={role === item ? COLORS.teal : COLORS.muted} />
                    <Text style={[styles.roleChoiceText, role === item && styles.roleChoiceTextActive]}>{item === 'cliente' ? 'Cliente' : 'Técnico'}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.inputLabel}>NOMBRE COMPLETO</Text>
              <TextInput autoCapitalize="words" onChangeText={setName} value={name} style={styles.input} placeholder="Tu nombre" />
              <Text style={styles.inputLabel}>TELÉFONO</Text>
              <TextInput keyboardType="phone-pad" onChangeText={setPhone} value={phone} style={styles.input} placeholder="Tu número de teléfono" />
              <Text style={styles.inputLabel}>UBICACIÓN</Text>
              <View style={styles.locationSelect}>
                <Feather name="map-pin" size={16} color={COLORS.teal} />
                <Text style={styles.locationSelectValue}>{SERVICE_AREA.municipality}, {SERVICE_AREA.state}</Text>
              </View>
              <Text style={styles.locationHint}>ServiFix brinda servicio únicamente en esta zona.</Text>
            </>
          ) : null}
          <Text style={styles.inputLabel}>CORREO ELECTRÓNICO</Text>
          <TextInput autoCapitalize="none" autoCorrect={false} autoComplete="off" importantForAutofill="no" keyboardType="email-address" onChangeText={setEmail} value={email} style={styles.input} placeholder="tu@correo.com" textContentType="none" />
          <Text style={styles.inputLabel}>CONTRASEÑA</Text>
          <TextInput autoCapitalize="none" autoCorrect={false} autoComplete="off" importantForAutofill="no" onChangeText={setPassword} secureTextEntry value={password} style={styles.input} placeholder="Tu contraseña" textContentType="none" />
          <Button onPress={mode === 'login' ? signIn : signUp}>{mode === 'login' ? 'Entrar' : 'Crear cuenta'}</Button>
          <Pressable onPress={() => setMode(mode === 'login' ? 'register' : 'login')} style={styles.authSwitch}>
            <Text style={styles.mutedText}>{mode === 'login' ? '¿Aún no tienes cuenta?' : '¿Ya tienes una cuenta?'}</Text>
            <Text style={styles.linkText}>{mode === 'login' ? 'Regístrate' : 'Inicia sesión'}</Text>
          </Pressable>
          {mode === 'login' ? <Text style={styles.demoHint}>Cuenta demo: prueba@gmail.com · contraseña: 12345678</Text> : <Text style={styles.demoHint}>Tu tipo de cuenta queda guardado al registrarte.</Text>}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function HomeScreen({ state, update, user, goTo }) {
  const [category, setCategory] = useState('Todas');
  const [selected, setSelected] = useState(null);
  const [profileTech, setProfileTech] = useState(null);
  const [moreServicesTech, setMoreServicesTech] = useState(null);
  const techs = state.techs.filter((tech) => sameMunicipality(user, tech) && !state.hiddenTechs.includes(tech.id)
    && (category === 'Todas' || tech.oficio.toLowerCase().includes(category.toLowerCase().replace('jardín', 'jardin'))));
  const upcoming = state.orders.find((order) => order.clientId === user.id && !['terminado', 'cancelado'].includes(order.status));
  const selectedTech = state.techs.find((item) => item.id === selected?.techId);
  const selectedService = selectedTech?.services.find((item) => item.id === selected?.serviceId);

  return (
    <ScrollView contentContainerStyle={styles.screenContent}>
      <View style={styles.welcomeCard}>
        <View style={styles.welcomeTop}>
          <View><Text style={styles.welcomeEyebrow}>HOLA, {user.name.split(' ')[0].toUpperCase()}</Text><Text style={styles.welcomeTitle}>¿Qué necesitas{'\n'}resolver hoy?</Text></View>
          <View style={styles.welcomeIcon}><Feather name="tool" size={26} color={COLORS.white} /></View>
        </View>
        <Pressable onPress={() => goTo('services')} style={styles.searchBar}><Feather name="search" size={17} color={COLORS.teal} /><Text style={styles.searchPlaceholder}>Busca plomería, electricidad...</Text></Pressable>
      </View>

      {upcoming ? (
        <Pressable onPress={() => goTo('orders')} style={[styles.nextCard, styles.elevatedCard]}>
          <View style={styles.nextIcon}><Feather name="map-pin" size={17} color={COLORS.orange} /></View>
          <View style={styles.flexOne}><Text style={styles.nextLabel}>{upcoming.status === 'aceptado' ? 'CONFIRMA TU CITA' : ['por aceptar', 'esperando'].includes(upcoming.status) ? 'ESPERANDO CONFIRMACIÓN' : upcoming.status === 'reagendar' ? 'HORARIO POR CONFIRMAR' : upcoming.status === 'confirmado' ? 'CITA CONFIRMADA' : 'SERVICIO EN PROCESO'}</Text><Text style={styles.cardTitle}>{upcoming.service}</Text><Text style={styles.mutedText}>{upcoming.when}</Text></View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      ) : null}

      <SectionTitle title="¿Qué tipo de ayuda?" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
        {['Todas', ...state.categories].map((item) => {
          const active = category === item;
          return (
            <Pressable key={item} onPress={() => { setCategory(item); setSelected(null); }} style={[styles.categoryChip, active && styles.categoryChipActive]}>
                <Feather name={CATEGORY_ICONS[item] || 'tool'} size={19} color={active ? COLORS.white : COLORS.teal} />
              <Text style={[styles.categoryText, active && styles.categoryTextActive]}>{item}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <SectionTitle title="Técnicos cerca de ti" action="Ver todos" onAction={() => goTo('services')} />
      {techs.slice(0, 4).map((tech) => (
        <TechCard
          key={tech.id}
          tech={tech}
          state={state}
          selectedServiceId={selected?.techId === tech.id ? selected.serviceId : null}
          onViewProfile={() => setProfileTech(tech)}
          onViewMoreServices={() => setMoreServicesTech(tech)}
          onSelect={(service) => setSelected({ techId: tech.id, serviceId: service.id })}
        />
      ))}
      {techs.length === 0 ? <EmptyState title="Aún no hay técnicos en tu municipio" text="Vuelve más tarde; estamos ampliando la cobertura de ServiFix." /> : null}

      <View style={[styles.promoCard, styles.elevatedCard]}>
        <View style={styles.flexOne}><Text style={styles.promoEyebrow}>REFACCIONES CERCA</Text><Text style={styles.promoTitle}>Lo que necesitas,{'\n'}a un paso.</Text><Button compact onPress={() => goTo('shop')}>Ir a la tienda</Button></View>
        <View style={styles.promoIcon}><Feather name="tool" size={30} color={COLORS.teal} /></View>
      </View>
      <TechnicianProfileModal
        tech={profileTech}
        state={state}
        onClose={() => setProfileTech(null)}
        onSelectService={(service) => {
          setSelected({ techId: profileTech.id, serviceId: service.id });
          setProfileTech(null);
        }}
        onViewMoreServices={() => { setMoreServicesTech(profileTech); setProfileTech(null); }}
      />
      <MoreServicesModal
        tech={moreServicesTech}
        visible={Boolean(moreServicesTech)}
        onClose={() => setMoreServicesTech(null)}
        onSelect={(service) => {
          setSelected({ techId: moreServicesTech.id, serviceId: service.id });
          setMoreServicesTech(null);
        }}
      />
      <ServiceBookingModal
        tech={selectedTech}
        service={selectedService}
        user={user}
        update={update}
        visible={Boolean(selectedTech && selectedService)}
        onClose={() => setSelected(null)}
        onBooked={() => { setSelected(null); goTo('orders'); }}
      />
    </ScrollView>
  );
}

function TechCard({ tech, state, selectedServiceId, onSelect, onViewProfile, onViewMoreServices }) {
  const rating = technicianRating(state, tech);
  const reviewCount = technicianReviews(state, tech.id).length;
  const completedCount = state.orders.filter((order) => order.techId === tech.id && isCompletedService(order)).length;
  const { visible, additional } = getServicePreview(tech.services || []);
  return (
    <View style={[styles.techCard, styles.elevatedCard]}>
      <View style={styles.techCardHead}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{tech.initials}</Text></View>
        <View style={styles.flexOne}>
          <View style={styles.techNameRow}><Text style={styles.cardTitle}>{tech.name}</Text><Text style={styles.rating}>{rating ? `★ ${rating.toFixed(1)}` : 'Sin reseñas'}</Text></View>
          <Text style={styles.mutedText}>{tech.oficio} · {tech.zone}</Text>
          <Text style={styles.jobsText}>{reviewCount ? `${reviewCount} reseñas` : `${completedCount} trabajos completados`}</Text>
        </View>
      </View>
      <Text style={styles.bioText}>{tech.bio}</Text>
      <Pressable onPress={onViewProfile} style={styles.profileLink}><Feather name="user" size={14} color={COLORS.teal} /><Text style={styles.linkText}>Ver perfil, trabajos y reseñas</Text></Pressable>
      <View style={styles.servicesList}>
        {visible.map((service) => (
          <View key={service.id} style={styles.serviceRow}>
            <View style={styles.flexOne}><Text style={styles.serviceName}>{service.name}</Text><Text style={styles.mutedText}>{service.time} · {service.home ? 'A domicilio' : 'En local'}</Text></View>
            <Text style={styles.servicePrice}>{money(service.price)}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`Solicitar ${service.name}`} onPress={() => onSelect(service)} style={[styles.plusButton, selectedServiceId === service.id && styles.plusButtonSelected]}><Text style={styles.plusText}>{selectedServiceId === service.id ? '✓' : '+'}</Text></Pressable>
          </View>
        ))}
      </View>
      {additional.length > 0 ? (
        <Pressable accessibilityRole="button" onPress={onViewMoreServices} style={styles.moreServicesButton}>
          <Text style={styles.linkText}>Ver más servicios ({additional.length})</Text>
          <Feather name="chevron-right" size={16} color={COLORS.teal} />
        </Pressable>
      ) : null}
    </View>
  );
}

function TechnicianProfileModal({ tech, state, onClose, onSelectService, onViewMoreServices }) {
  if (!tech) return null;
  const jobs = state.orders.filter((order) => order.techId === tech.id && isCompletedService(order));
  const reviews = technicianReviews(state, tech.id);
  const rating = technicianRating(state, tech);
  const { visible, additional } = getServicePreview(tech.services || []);

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.profileModal}>
        <View style={styles.locationModalHeader}>
          <Text style={styles.locationModalTitle}>Perfil del técnico</Text>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.closeButton}>
            <Feather name="x" size={20} color={COLORS.ink} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.screenContent}>
          <View style={[styles.profileCard, styles.elevatedCard]}>
            <View style={styles.profileAvatar}><Text style={styles.profileInitials}>{tech.initials}</Text></View>
            <Text style={styles.profileName}>{tech.name}</Text>
            <Text style={styles.mutedText}>{tech.oficio} · {tech.zone}</Text>
            <Text style={styles.rating}>{rating ? `★ ${rating.toFixed(1)} · ${reviews.length} reseñas` : 'Aún no tiene reseñas'}</Text>
            <Text style={styles.mutedText}>{tech.bio}</Text>
          </View>
          <View style={[styles.infoCard, styles.elevatedCard]}>
            <SectionTitle title="Servicios disponibles" />
            {visible.map((service) => (
              <View key={service.id} style={styles.serviceRow}>
                <View style={styles.flexOne}>
                  <Text style={styles.serviceName}>{service.name}</Text>
                  <Text style={styles.mutedText}>{service.time} · {service.home ? 'A domicilio' : 'En local'}</Text>
                </View>
                <Text style={styles.servicePrice}>{money(service.price)}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={`Solicitar ${service.name}`} onPress={() => onSelectService(service)} style={styles.plusButton}>
                  <Text style={styles.plusText}>+</Text>
                </Pressable>
              </View>
            ))}
            {additional.length > 0 ? (
              <Pressable accessibilityRole="button" onPress={onViewMoreServices} style={styles.moreServicesButton}>
                <Text style={styles.linkText}>Ver más servicios ({additional.length})</Text>
                <Feather name="chevron-right" size={16} color={COLORS.teal} />
              </Pressable>
            ) : null}
            {visible.length === 0 ? <Text style={styles.mutedText}>Este técnico aún no ha publicado servicios.</Text> : null}
          </View>
          <View style={[styles.infoCard, styles.elevatedCard]}>
            <SectionTitle title="Trabajos realizados" />
            {jobs.map((job) => (
              <View key={job.id} style={styles.profileListItem}>
                <Feather name="check-circle" size={16} color={COLORS.teal} />
                <View style={styles.flexOne}><Text style={styles.cardTitle}>{job.service}</Text><Text style={styles.mutedText}>{job.when}</Text></View>
              </View>
            ))}
            {jobs.length === 0 ? <Text style={styles.mutedText}>Todavía no hay servicios completados para mostrar.</Text> : null}
          </View>
          <View style={[styles.infoCard, styles.elevatedCard]}>
            <SectionTitle title="Calificaciones de clientes" />
            {reviews.map((review) => {
              const client = state.users.find((item) => item.id === review.clientId);
              return (
                <View key={review.id} style={styles.reviewItem}>
                  <View style={styles.techNameRow}><Text style={styles.cardTitle}>{client?.name || 'Cliente'}</Text><Text style={styles.rating}>{'★'.repeat(review.stars)}</Text></View>
                  <Text style={styles.mutedText}>{review.text || 'Servicio calificado por el cliente.'}</Text>
                </View>
              );
            })}
            {reviews.length === 0 ? <Text style={styles.mutedText}>Aún no hay calificaciones.</Text> : null}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function MoreServicesModal({ tech, visible, onClose, onSelect }) {
  if (!tech) return null;
  const { additional } = getServicePreview(tech.services || []);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.profileModal}>
        <View style={styles.locationModalHeader}>
          <View style={styles.flexOne}>
            <Text style={styles.locationModalTitle}>Más servicios</Text>
            <Text style={styles.mutedText}>{tech.name}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar servicios" onPress={onClose} style={styles.closeButton}>
            <Feather name="x" size={20} color={COLORS.ink} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.screenContent}>
          {additional.map((service) => (
            <View key={service.id} style={[styles.additionalServiceCard, styles.elevatedCard]}>
              <View style={styles.flexOne}>
                <Text style={styles.cardTitle}>{service.name}</Text>
                <Text style={styles.mutedText}>{service.time} · {service.home ? 'A domicilio' : 'En local'}</Text>
                <Text style={styles.servicePrice}>{money(service.price)}</Text>
              </View>
              <Button compact onPress={() => onSelect(service)}>Elegir</Button>
            </View>
          ))}
          {additional.length === 0 ? <EmptyState title="No hay más servicios" text="Este técnico solo tiene las opciones mostradas en su tarjeta." /> : null}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function ServicesScreen({ state, update, user, goTo }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [profileTech, setProfileTech] = useState(null);
  const [moreServicesTech, setMoreServicesTech] = useState(null);
  const matches = state.techs.filter((tech) => sameMunicipality(user, tech)
    && normalizeSearch(`${tech.name} ${tech.oficio} ${tech.zone} ${tech.services.map((service) => service.name).join(' ')}`).includes(normalizeSearch(query)));
  const selectedTech = state.techs.find((tech) => tech.id === selected?.techId);
  const selectedService = selectedTech?.services.find((service) => service.id === selected?.serviceId);
  return (
    <ScrollView contentContainerStyle={styles.screenContent}>
      <Text style={styles.pageTitle}>Encuentra un técnico</Text>
      <Text style={styles.mutedText}>Personas verificadas, precios claros y servicio cerca.</Text>
      <TextInput value={query} onChangeText={setQuery} style={styles.searchInput} placeholder="Busca por oficio o servicio" />
      {matches.map((tech) => (
        <TechCard
          key={tech.id}
          tech={tech}
          state={state}
          selectedServiceId={selected?.techId === tech.id ? selected.serviceId : null}
          onViewProfile={() => setProfileTech(tech)}
          onViewMoreServices={() => setMoreServicesTech(tech)}
          onSelect={(service) => setSelected({ techId: tech.id, serviceId: service.id })}
        />
      ))}
      {matches.length === 0 ? <EmptyState title="No hay técnicos en tu municipio" text="Prueba con otro servicio más tarde." /> : null}
      <TechnicianProfileModal
        tech={profileTech}
        state={state}
        onClose={() => setProfileTech(null)}
        onSelectService={(service) => {
          setSelected({ techId: profileTech.id, serviceId: service.id });
          setProfileTech(null);
        }}
        onViewMoreServices={() => { setMoreServicesTech(profileTech); setProfileTech(null); }}
      />
      <MoreServicesModal
        tech={moreServicesTech}
        visible={Boolean(moreServicesTech)}
        onClose={() => setMoreServicesTech(null)}
        onSelect={(service) => {
          setSelected({ techId: moreServicesTech.id, serviceId: service.id });
          setMoreServicesTech(null);
        }}
      />
      <ServiceBookingModal
        tech={selectedTech}
        service={selectedService}
        user={user}
        update={update}
        visible={Boolean(selectedTech && selectedService)}
        onClose={() => setSelected(null)}
        onBooked={() => { setSelected(null); goTo('orders'); }}
      />
    </ScrollView>
  );
}

function ShopScreen({ state, update, user }) {
  const [filter, setFilter] = useState('Todas');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('1');
  const [category, setCategory] = useState(state.categories[0] || 'Electricidad');
  const [selectedImage, setSelectedImage] = useState(null);
  const [cartVisible, setCartVisible] = useState(false);
  const cart = state.cart?.clientId === user.id ? state.cart : null;
  const cartLines = (cart?.items || []).map((line) => ({
    ...line,
    product: state.products.find((item) => item.id === line.productId),
  })).filter((line) => line.product);
  const cartCount = cartLines.reduce((total, line) => total + line.quantity, 0);
  const cartTotal = cartLines.reduce((total, line) => total + line.product.price * line.quantity, 0);
  const filtered = state.products.filter((item) => {
    const seller = state.techs.find((tech) => tech.id === item.techId);
    return item.stock > 0
      && sameMunicipality(user, seller)
      && (filter === 'Todas' || item.category === filter);
  });
  const categories = ['Todas', ...new Set(state.products.map((item) => item.category))];
  const technician = state.techs.find((item) => item.id === user.id);

  const chooseProductPhoto = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permiso necesario', 'Permite el acceso a tus fotos para adjuntar una imagen a la refacción.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });
      if (!result.canceled && result.assets[0]) setSelectedImage(result.assets[0].uri);
    } catch (error) {
      console.error('No se pudo seleccionar la foto de la refacción:', error);
      Alert.alert('No se pudo abrir la galería', 'Intenta seleccionar la foto nuevamente.');
    }
  };

  const addProduct = () => {
    const parsedPrice = Number(price);
    const parsedStock = Number(stock);
    const validationError = validateProductInput({ name, price, stock });
    if (validationError) {
      Alert.alert('Revisa los datos', validationError === 'name'
        ? 'Agrega el nombre de la refacción.'
        : validationError === 'price'
          ? 'Agrega un precio mayor a cero.'
          : 'Agrega una existencia entera mayor a cero.');
      return;
    }
    const publish = async () => {
      try {
        let image = null;
        if (selectedImage) {
          if (!FileSystem.documentDirectory) throw new Error('El almacenamiento permanente no está disponible.');
          const asset = selectedImage;
          const extension = asset.toLowerCase().match(/\.(jpe?g|png|webp|heic)(\?|$)/)?.[1] || 'jpg';
          const filename = `product-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
          image = `${FileSystem.documentDirectory}${filename}`;
          await FileSystem.copyAsync({ from: asset, to: image });
        }
        const place = technician?.place || technician?.zone || 'Punto de entrega por confirmar';
        const product = {
          id: `m-product-${Date.now()}`, name: name.trim(), category, price: parsedPrice, stock: parsedStock,
          techId: user.id, place, detail: `Disponible para recoger en ${place}.`,
          image,
        };
        update((current) => ({ ...current, products: [product, ...current.products] }));
        setName('');
        setPrice('');
        setStock('1');
        setSelectedImage(null);
        Alert.alert('Producto publicado', 'La refacción ya aparece en tu inventario local.');
      } catch (error) {
        console.error('No se pudo guardar la foto de la refacción:', error);
        Alert.alert('No se pudo publicar', 'No se pudo guardar la foto. Intenta de nuevo o publica el producto sin imagen.');
      }
    };
    publish();
  };

  const addToCart = (product, replaceSeller = false) => {
    if (cart && cart.techId !== product.techId && !replaceSeller) {
      Alert.alert(
        'Tu carrito es de otro técnico',
        'Cada compra debe reunir refacciones de un solo técnico. ¿Quieres vaciarlo y empezar con este vendedor?',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Cambiar técnico', onPress: () => addToCart(product, true) },
        ],
      );
      return;
    }
    update((current) => {
      const currentCart = current.cart?.clientId === user.id && !replaceSeller ? current.cart : null;
      const items = currentCart?.items || [];
      const existing = items.find((item) => item.productId === product.id);
      if (existing?.quantity >= product.stock) return current;
      return {
        ...current,
        cart: {
          clientId: user.id,
          techId: product.techId,
          items: existing
            ? items.map((item) => item.productId === product.id ? { ...item, quantity: item.quantity + 1 } : item)
            : [...items, { productId: product.id, quantity: 1 }],
        },
      };
    });
  };

  const changeCartQuantity = (product, change) => {
    update((current) => {
      if (current.cart?.clientId !== user.id) return current;
      const items = current.cart.items
        .map((item) => item.productId === product.id
          ? { ...item, quantity: Math.min(product.stock, item.quantity + change) }
          : item)
        .filter((item) => item.quantity > 0);
      return { ...current, cart: items.length ? { ...current.cart, items } : null };
    });
  };

  const checkout = () => {
    if (!cart || !cartLines.length) {
      Alert.alert('Carrito vacío', 'Agrega una refacción antes de continuar.');
      return;
    }
    const seller = state.techs.find((item) => item.id === cart.techId);
    const unavailable = cartLines.some((line) => line.product.stock < line.quantity
      || line.product.techId !== cart.techId);
    if (!seller || !sameMunicipality(user, seller) || unavailable) {
      Alert.alert('No se pudo completar', 'Revisa la ubicación del vendedor y las existencias del carrito.');
      return;
    }
    const payment = {
      id: `${Date.now()}`,
      clientId: user.id,
      techId: cart.techId,
      concept: `Refacciones · ${cartCount} ${cartCount === 1 ? 'pieza' : 'piezas'}`,
      items: cartLines.map((line) => ({
        productId: line.product.id,
        name: line.product.name,
        quantity: line.quantity,
        unitPrice: line.product.price,
        total: line.product.price * line.quantity,
      })),
      total: cartTotal,
      commission: 0,
      status: 'Pagado',
      kind: 'refaccion',
      paidAt: new Date().toISOString(),
    };
    update((current) => ({
      ...current,
      products: current.products.map((product) => {
        const line = cartLines.find((item) => item.product.id === product.id);
        return line ? { ...product, stock: product.stock - line.quantity } : product;
      }),
      payments: [payment, ...current.payments],
      cart: null,
    }));
    setCartVisible(false);
    Alert.alert('Compra registrada', `Compra simulada con ${seller.name}. Coordina la recogida en ${seller.place}.`);
  };

  if (user.role === 'tecnico') {
    const ownProducts = state.products.filter((item) => item.techId === user.id);
    return (
      <ScrollView contentContainerStyle={styles.screenContent}>
        <Text style={styles.pageTitle}>Mi inventario</Text>
        <Text style={styles.mutedText}>Publica refacciones para que tus clientes las encuentren.</Text>
        <View style={[styles.bookingPanel, styles.elevatedCard]}>
          <Text style={styles.cardTitle}>Agregar producto</Text>
          <TextInput value={name} onChangeText={setName} style={styles.input} placeholder="Nombre de la refacción" />
          <View style={styles.formRow}>
            <TextInput value={price} onChangeText={setPrice} style={[styles.input, styles.formInput]} placeholder="Precio" keyboardType="decimal-pad" />
            <TextInput value={stock} onChangeText={setStock} style={[styles.input, styles.formInput]} placeholder="Existencias" keyboardType="number-pad" />
          </View>
          <Pressable accessibilityRole="button" onPress={chooseProductPhoto} style={styles.photoPicker}>
            {selectedImage
              ? <Image source={{ uri: selectedImage }} style={styles.photoPreview} resizeMode="cover" />
              : <View style={styles.photoPlaceholder}><Feather name="camera" size={19} color={COLORS.teal} /></View>}
            <View style={styles.flexOne}>
              <Text style={styles.cardTitle}>{selectedImage ? 'Cambiar foto' : 'Agregar foto'}</Text>
              <Text style={styles.mutedText}>Selecciona una imagen clara del producto</Text>
            </View>
            <Feather name="chevron-right" size={18} color={COLORS.muted} />
          </Pressable>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {state.categories.map((item) => <Pressable key={item} onPress={() => setCategory(item)} style={[styles.filterChip, category === item && styles.filterChipActive]}><Text style={[styles.filterText, category === item && styles.filterTextActive]}>{item}</Text></Pressable>)}
          </ScrollView>
          <Button onPress={addProduct}>Publicar refacción</Button>
        </View>
        <SectionTitle title="Tus productos" />
        {ownProducts.map((product) => (
          <View key={product.id} style={[styles.inventoryRow, styles.elevatedCard]}>
            <ProductPhoto compact product={product} />
            <View style={styles.flexOne}><Text style={styles.cardTitle}>{product.name}</Text><Text style={styles.mutedText}>{product.category} · {product.stock} disponibles</Text></View>
            <Text style={styles.productPrice}>{money(product.price)}</Text>
          </View>
        ))}
        {ownProducts.length === 0 ? <EmptyState title="Aún no tienes productos" text="Agrega una refacción para mostrarla a tus clientes." /> : null}
      </ScrollView>
    );
  }

  return (
    <>
      <ScrollView contentContainerStyle={styles.screenContent}>
        <View style={styles.shopHeader}>
          <View style={styles.flexOne}><Text style={styles.pageTitle}>Refacciones</Text><Text style={styles.mutedText}>Compra con técnicos de tu municipio.</Text></View>
          <Pressable accessibilityRole="button" onPress={() => setCartVisible(true)} style={styles.cartButton}>
            <Feather name="shopping-cart" size={20} color={COLORS.teal} />
            {cartCount ? <View style={styles.cartBadge}><Text style={styles.cartBadgeText}>{cartCount}</Text></View> : null}
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {categories.map((item) => <Pressable key={item} onPress={() => setFilter(item)} style={[styles.filterChip, filter === item && styles.filterChipActive]}><Text style={[styles.filterText, filter === item && styles.filterTextActive]}>{item}</Text></Pressable>)}
        </ScrollView>
        {filtered.map((product) => {
          const seller = state.techs.find((tech) => tech.id === product.techId);
          return (
            <View key={product.id} style={styles.productCard}>
              <ProductPhoto product={product} />
              <View style={styles.productDetails}>
                <Pill>{product.category}</Pill>
                <Text style={styles.cardTitle}>{product.name}</Text>
                <Text style={styles.mutedText} numberOfLines={2}>{product.detail}</Text>
                <Text style={styles.sellerText}>Vendido por {seller?.name || 'Técnico local'} · {seller?.location?.municipality}</Text>
                <View style={styles.productFoot}><View><Text style={styles.productPrice}>{money(product.price)}</Text><Text style={styles.stockText}>{product.stock} disponibles</Text></View><Button compact onPress={() => addToCart(product)}>Agregar</Button></View>
              </View>
            </View>
          );
        })}
        {filtered.length === 0 ? <EmptyState title="No hay productos" text="No encontramos refacciones disponibles de técnicos en tu municipio." /> : null}
      </ScrollView>
      <Modal visible={cartVisible} animationType="slide" onRequestClose={() => setCartVisible(false)}>
        <SafeAreaView style={styles.cartModal}>
          <View style={styles.locationModalHeader}>
            <View><Text style={styles.locationModalTitle}>Tu carrito</Text><Text style={styles.mutedText}>{cartCount} {cartCount === 1 ? 'pieza' : 'piezas'}</Text></View>
            <Pressable accessibilityRole="button" onPress={() => setCartVisible(false)} style={styles.closeButton}>
              <Feather name="x" size={20} color={COLORS.ink} />
            </Pressable>
          </View>
          {cart ? <Text style={styles.sellerText}>Un solo vendedor: {state.techs.find((item) => item.id === cart.techId)?.name || 'Técnico local'}</Text> : null}
          <ScrollView contentContainerStyle={styles.screenContent}>
            {cartLines.map((line) => (
              <View key={line.product.id} style={[styles.cartLine, styles.elevatedCard]}>
                <ProductPhoto compact product={line.product} />
                <View style={styles.flexOne}><Text style={styles.cardTitle}>{line.product.name}</Text><Text style={styles.mutedText}>{money(line.product.price)} c/u</Text></View>
                <Pressable accessibilityRole="button" onPress={() => changeCartQuantity(line.product, -1)} style={styles.quantityButton}><Feather name="minus" size={14} color={COLORS.teal} /></Pressable>
                <Text style={styles.quantityText}>{line.quantity}</Text>
                <Pressable accessibilityRole="button" onPress={() => changeCartQuantity(line.product, 1)} style={styles.quantityButton}><Feather name="plus" size={14} color={COLORS.teal} /></Pressable>
              </View>
            ))}
            {!cartLines.length ? <EmptyState title="Tu carrito está vacío" text="Agrega refacciones de un técnico local para iniciar una compra." /> : null}
          </ScrollView>
          <View style={styles.cartFooter}>
            <View style={styles.orderHead}><Text style={styles.cardTitle}>Total</Text><Text style={styles.productPrice}>{money(cartTotal)}</Text></View>
            <Button disabled={!cartLines.length} onPress={checkout}>Confirmar compra simulada</Button>
          </View>
        </SafeAreaView>
      </Modal>
    </>
  );
}

function ProductPhoto({ product, compact = false }) {
  const [failed, setFailed] = useState(false);
  const image = product.image ? { uri: product.image } : PRODUCT_IMAGES[product.id];
  if (!image || failed) {
    return <View style={[styles.productArt, compact && styles.productThumb]}><Feather name={CATEGORY_ICONS[product.category] || 'package'} size={compact ? 17 : 28} color={COLORS.teal} /></View>;
  }
  return <Image source={image} style={compact ? styles.productThumb : styles.productImage} resizeMode="contain" onError={() => setFailed(true)} />;
}

function OrdersScreen({ state, update, user }) {
  const [reviewingOrderId, setReviewingOrderId] = useState(null);
  const [reviewStars, setReviewStars] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [reschedulingOrderId, setReschedulingOrderId] = useState(null);
  const [alternativeDate, setAlternativeDate] = useState('');
  const [alternativeTime, setAlternativeTime] = useState('');
  const mine = state.orders.filter((order) => user.role === 'cliente' ? order.clientId === user.id : order.techId === user.id);
  const submitReview = (order) => {
    if (user.role !== 'cliente' || order.clientId !== user.id || !isCompletedService(order)) {
      Alert.alert('No puedes calificar todavía', 'Solo puedes calificar un servicio que ya contrataste y se completó.');
      return;
    }
    if (state.reviews.some((review) => review.orderId === order.id)) {
      Alert.alert('Servicio ya calificado', 'Solo puedes enviar una calificación por servicio.');
      return;
    }
    update((current) => {
      if (current.reviews.some((review) => review.orderId === order.id)) return current;
      return {
        ...current,
        reviews: [{
          id: `m-review-${Date.now()}`,
          orderId: order.id,
          clientId: user.id,
          techId: order.techId,
          stars: reviewStars,
          text: reviewText.trim(),
        }, ...current.reviews],
      };
    });
    setReviewingOrderId(null);
    setReviewText('');
    setReviewStars(5);
    Alert.alert('Gracias por tu opinión', 'Tu calificación ya aparece en el perfil del técnico.');
  };
  const progress = (order) => {
    update((current) => {
      const currentOrder = current.orders.find((item) => item.id === order.id && item.techId === user.id);
      if (!currentOrder) return current;
      const action = currentOrder.status === 'confirmado' ? 'start' : 'complete';
      const next = getNextAppointmentStatus(currentOrder.status, 'tecnico', action);
      if (!next) return current;
      return {
        ...current,
        orders: current.orders.map((item) => item.id === order.id ? { ...item, status: next } : item),
        notifications: [
          makeNotification(order.clientId, order.id, next === 'terminado' ? 'Servicio terminado' : 'El técnico va en camino', `${order.service} · ${serviceStatusLabel(next, 'cliente')}.`),
          ...(current.notifications || []),
        ],
      };
    });
  };
  const acceptRequest = (order) => {
    update((current) => {
      const currentOrder = current.orders.find((item) => item.id === order.id && item.techId === user.id && ['por aceptar', 'esperando'].includes(item.status));
      if (!currentOrder) return current;
      const next = getNextAppointmentStatus(currentOrder.status, 'tecnico', 'accept');
      if (!next) return current;
      return {
        ...current,
        orders: current.orders.map((item) => item.id === order.id ? { ...item, status: next } : item),
        notifications: [
          makeNotification(order.clientId, order.id, 'El técnico aceptó tu solicitud', `${order.service} por ${money(order.price)} está disponible para ${order.when}. Confirma o cancela la cita en Mis citas.`),
          ...(current.notifications || []),
        ],
      };
    });
    Alert.alert('Solicitud aceptada', `El cliente debe confirmar ${order.service} para ${order.when}.`);
  };
  const proposeAlternative = (order) => {
    const validationError = validateAppointmentInput({ date: alternativeDate, time: alternativeTime });
    if (validationError) {
      showAppointmentValidationError(validationError);
      return;
    }
    const proposedWhen = `${alternativeDate.trim()} · ${alternativeTime.trim()}`;
    update((current) => {
      const currentOrder = current.orders.find((item) => item.id === order.id && item.techId === user.id && ['por aceptar', 'esperando'].includes(item.status));
      if (!currentOrder) return current;
      const next = getNextAppointmentStatus(currentOrder.status, 'tecnico', 'propose');
      if (!next) return current;
      return {
        ...current,
        orders: current.orders.map((item) => item.id === order.id
          ? { ...item, status: next, proposedWhen }
          : item),
        notifications: [
          makeNotification(order.clientId, order.id, 'El técnico propone otro horario', `${order.service}: ${order.when} no está disponible. ${state.users.find((item) => item.id === order.clientId)?.name || 'El cliente'}, revisa la propuesta para ${proposedWhen}.`),
          ...(current.notifications || []),
        ],
      };
    });
    setReschedulingOrderId(null);
    setAlternativeDate('');
    setAlternativeTime('');
    Alert.alert('Propuesta enviada', `El cliente recibirá una notificación con el horario ${proposedWhen}.`);
  };
  const confirmAppointment = (order) => {
    update((current) => {
      const currentOrder = current.orders.find((item) => item.id === order.id && item.clientId === user.id);
      const next = currentOrder && getNextAppointmentStatus(currentOrder.status, 'cliente', 'confirm');
      if (!next) return current;
      return {
        ...current,
        orders: current.orders.map((item) => item.id === order.id ? { ...item, status: next } : item),
        notifications: [
          makeNotification(order.techId, order.id, 'El cliente confirmó la cita', `${order.service} quedó confirmado para ${order.when}.`),
          ...(current.notifications || []),
        ],
      };
    });
    Alert.alert('Cita confirmada', 'El técnico recibirá una notificación de tu confirmación.');
  };
  const acceptAlternative = (order) => {
    update((current) => {
      const currentOrder = current.orders.find((item) => item.id === order.id && item.clientId === user.id && item.status === 'reagendar');
      if (!currentOrder || !currentOrder.proposedWhen) return current;
      const next = getNextAppointmentStatus(currentOrder.status, 'cliente', 'confirm');
      if (!next) return current;
      return {
        ...current,
        orders: current.orders.map((item) => item.id === order.id
          ? { ...item, status: next, when: item.proposedWhen, proposedWhen: null }
          : item),
        notifications: [
          makeNotification(order.techId, order.id, 'El cliente aceptó el horario', `${order.service} quedó confirmado para ${currentOrder.proposedWhen}.`),
          ...(current.notifications || []),
        ],
      };
    });
    Alert.alert('Horario confirmado', 'La cita quedó confirmada y el técnico recibirá una notificación.');
  };
  const payService = (order) => {
    const payment = createServicePayment(order, user.id);
    if (!payment) {
      Alert.alert('No se pudo registrar el pago', 'Solo puedes pagar un servicio terminado que aún no esté pagado.');
      return;
    }
    Alert.alert(
      'Confirmar pago',
      `${order.service}\nTotal: ${money(payment.total)}\nComisión ServiFix (10%): ${money(payment.commission)}\nRecibe el técnico: ${money(payment.total - payment.commission)}\n\nPago de demostración: no se realizará un cargo real.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Confirmar pago',
          onPress: () => update((current) => {
            const currentOrder = current.orders.find((item) => item.id === order.id
              && item.clientId === user.id
              && item.status === 'terminado'
              && !item.paid);
            if (!currentOrder || (current.payments || []).some((item) => item.orderId === order.id)) return current;
            const confirmedPayment = createServicePayment(currentOrder, user.id, payment.paidAt);
            if (!confirmedPayment) return current;
            return {
              ...current,
              orders: current.orders.map((item) => item.id === order.id
                ? { ...item, status: 'pagado', paid: true, paidAt: confirmedPayment.paidAt }
                : item),
              payments: [confirmedPayment, ...(current.payments || [])],
              notifications: [
                makeNotification(
                  currentOrder.techId,
                  currentOrder.id,
                  'Servicio pagado',
                  `${currentOrder.service} fue pagado. Comisión ServiFix: ${money(confirmedPayment.commission)}; tu ingreso neto: ${money(confirmedPayment.total - confirmedPayment.commission)}.`,
                ),
                ...(current.notifications || []),
              ],
            };
          }),
        },
      ],
    );
  };
  const cancel = (order) => {
    if (user.role !== 'cliente' || order.clientId !== user.id || !getNextAppointmentStatus(order.status, 'cliente', 'cancel')) return;
    Alert.alert('Cancelar solicitud', '¿Quieres cancelar esta cita?', [
      { text: 'No', style: 'cancel' },
      { text: 'Sí, cancelar', style: 'destructive', onPress: () => update((current) => {
        const currentOrder = current.orders.find((item) => item.id === order.id && item.clientId === user.id);
        const next = currentOrder && getNextAppointmentStatus(currentOrder.status, 'cliente', 'cancel');
        if (!next) return current;
        return {
          ...current,
          orders: current.orders.map((item) => item.id === order.id ? { ...item, status: next } : item),
          notifications: [
            makeNotification(order.techId, order.id, 'Cita cancelada por el cliente', `El cliente canceló ${order.service}.`),
            ...(current.notifications || []),
          ],
        };
      }) },
    ]);
  };
  const actionTitle = (order) => ({
    confirmado: 'Marcar en camino',
    'en camino': 'Terminar servicio',
  }[order.status]);

  return (
    <ScrollView contentContainerStyle={styles.screenContent}>
      <Text style={styles.pageTitle}>{user.role === 'cliente' ? 'Mis citas' : 'Agenda de trabajo'}</Text>
      <Text style={styles.mutedText}>{user.role === 'cliente' ? 'Sigue tus solicitudes y servicios.' : 'Gestiona tus servicios solicitados.'}</Text>
      {mine.map((order) => {
        const other = user.role === 'cliente' ? state.techs.find((item) => item.id === order.techId)?.name : state.users.find((item) => item.id === order.clientId)?.name;
        const existingReview = state.reviews.find((review) => review.orderId === order.id);
        const tone = ['terminado', 'cancelado'].includes(order.status) ? 'gray' : ['por aceptar', 'esperando', 'aceptado', 'reagendar'].includes(order.status) ? 'orange' : 'green';
        return (
          <View key={order.id} style={[styles.orderCard, styles.elevatedCard]}>
            <View style={styles.orderHead}><Pill tone={tone}>{serviceStatusLabel(order.status, user.role)}</Pill><Text style={styles.orderPrice}>{money(order.price)}</Text></View>
            <Text style={styles.cardTitle}>{order.service}</Text>
            <Text style={styles.mutedText}>{user.role === 'cliente' ? 'Técnico' : 'Cliente'}: {other || 'Cuenta ServiFix'}</Text>
            <View style={styles.orderInfo}><Text style={styles.orderInfoIcon}>◷</Text><Text style={styles.orderInfoText}>{order.when}</Text></View>
            <View style={styles.orderInfo}><Text style={styles.orderInfoIcon}>⌖</Text><Text style={styles.orderInfoText}>{order.address || order.where}</Text></View>
            {user.role === 'tecnico' && order.status === 'terminado' && !order.paid ? <Text style={styles.mutedText}>Esperando el pago del cliente.</Text> : null}
            {user.role === 'tecnico' && order.paid ? <Text style={styles.mutedText}>Comisión ServiFix: {money(calculateServiceCommission(order.price))} · Ingreso neto: {money(order.price - calculateServiceCommission(order.price))}</Text> : null}
            {user.role === 'tecnico' && ['por aceptar', 'esperando'].includes(order.status) ? (
              <View style={styles.orderActions}>
                <Button compact onPress={() => acceptRequest(order)}>Aceptar cita</Button>
                <Button compact secondary onPress={() => setReschedulingOrderId(order.id)}>Proponer otro día</Button>
              </View>
            ) : null}
            {user.role === 'tecnico' && reschedulingOrderId === order.id ? (
              <View style={styles.reviewForm}>
                <Text style={styles.cardTitle}>Propón un horario disponible</Text>
                <AppointmentFields date={alternativeDate} setDate={setAlternativeDate} time={alternativeTime} setTime={setAlternativeTime} helperText="Propón una fecha y hora disponibles para el cliente." />
                <View style={styles.reviewActions}>
                  <Pressable onPress={() => setReschedulingOrderId(null)}><Text style={styles.linkText}>Cancelar</Text></Pressable>
                  <Button compact onPress={() => proposeAlternative(order)}>Avisar al cliente</Button>
                </View>
              </View>
            ) : null}
            {user.role === 'cliente' && order.status === 'aceptado' ? (
              <View style={styles.proposalCard}>
                <Text style={styles.cardTitle}>El técnico puede atenderte en el horario solicitado.</Text>
                <Button compact onPress={() => confirmAppointment(order)}>Confirmar cita</Button>
              </View>
            ) : null}
            {user.role === 'cliente' && order.status === 'reagendar' ? (
              <View style={styles.proposalCard}>
                <Text style={styles.cardTitle}>El técnico propone otro día</Text>
                <Text style={styles.mutedText}>{order.proposedWhen}</Text>
                <Button compact onPress={() => acceptAlternative(order)}>Aceptar horario y confirmar</Button>
              </View>
            ) : null}
            {user.role === 'tecnico' && actionTitle(order) ? <Button compact onPress={() => progress(order)}>{actionTitle(order)}</Button> : null}
            {user.role === 'cliente' && order.status === 'terminado' && !order.paid ? (
              <View style={styles.proposalCard}>
                <Text style={styles.mutedText}>Comisión ServiFix (10%): {money(calculateServiceCommission(order.price))} · Técnico: {money(order.price - calculateServiceCommission(order.price))}</Text>
                <Button compact onPress={() => payService(order)}>Pagar servicio</Button>
              </View>
            ) : null}
            {user.role === 'cliente' && getNextAppointmentStatus(order.status, 'cliente', 'cancel') ? <Pressable onPress={() => cancel(order)} style={styles.cancelButton}><Text style={styles.cancelText}>Cancelar cita</Text></Pressable> : null}
            {user.role === 'cliente' && isCompletedService(order) && !existingReview ? (
              reviewingOrderId === order.id ? (
                <View style={styles.reviewForm}>
                  <Text style={styles.cardTitle}>¿Cómo fue el servicio?</Text>
                  <View style={styles.starsRow}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Pressable key={star} accessibilityRole="button" accessibilityLabel={`${star} estrellas`} onPress={() => setReviewStars(star)}>
                        <Feather name="star" size={23} color={star <= reviewStars ? COLORS.orange : COLORS.line} />
                      </Pressable>
                    ))}
                  </View>
                  <TextInput value={reviewText} onChangeText={setReviewText} style={styles.reviewInput} placeholder="Cuéntale a otros clientes (opcional)" multiline />
                  <View style={styles.reviewActions}>
                    <Pressable onPress={() => setReviewingOrderId(null)}><Text style={styles.linkText}>Cancelar</Text></Pressable>
                    <Button compact onPress={() => submitReview(order)}>Enviar calificación</Button>
                  </View>
                </View>
              ) : <Pressable onPress={() => setReviewingOrderId(order.id)} style={styles.cancelButton}><Text style={styles.linkText}>Calificar servicio</Text></Pressable>
            ) : null}
            {existingReview ? <Text style={styles.reviewedText}>Calificaste este servicio · {'★'.repeat(existingReview.stars)}</Text> : null}
          </View>
        );
      })}
      {mine.length === 0 ? <EmptyState title="Tu agenda está despejada" text={user.role === 'cliente' ? 'Cuando solicites un servicio, aparecerá aquí.' : 'Cuando recibas solicitudes, las verás aquí.'} /> : null}
    </ScrollView>
  );
}

function NotificationsModal({ visible, notifications, onClose }) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.notificationsModal}>
        <View style={styles.locationModalHeader}>
          <Text style={styles.locationModalTitle}>Notificaciones</Text>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.closeButton}>
            <Feather name="x" size={20} color={COLORS.ink} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.screenContent}>
          {notifications.map((notification) => (
            <View key={notification.id} style={[styles.notificationCard, styles.elevatedCard, !notification.read && styles.notificationUnread]}>
              <View style={styles.notificationTitleRow}>
                <Feather name="bell" size={16} color={notification.read ? COLORS.muted : COLORS.teal} />
                <Text style={styles.cardTitle}>{notification.title}</Text>
              </View>
              <Text style={styles.mutedText}>{notification.message}</Text>
              <Text style={styles.notificationDate}>{new Date(notification.createdAt).toLocaleString('es-MX')}</Text>
            </View>
          ))}
          {notifications.length === 0 ? <EmptyState title="Aún no tienes notificaciones" text="Las solicitudes y respuestas de servicios aparecerán aquí." /> : null}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function WorkScreen({ state, user, update, goTo }) {
  const [serviceName, setServiceName] = useState('');
  const [servicePrice, setServicePrice] = useState('');
  const [serviceDuration, setServiceDuration] = useState('');
  const [serviceAtHome, setServiceAtHome] = useState(true);
  const active = state.orders.filter((item) => item.techId === user.id && !['terminado', 'pagado', 'cancelado'].includes(item.status));
  const revenue = (state.payments || [])
    .filter((payment) => payment.techId === user.id && payment.kind === 'servicio' && payment.status === 'Pagado')
    .reduce((total, payment) => total + Number(payment.total || 0) - Number(payment.commission || 0), 0);
  const ownServices = state.techs.find((item) => item.id === user.id)?.services || [];
  const addService = () => {
    const parsedPrice = Number(servicePrice);
    const validationError = validateServiceInput({ name: serviceName, price: servicePrice, duration: serviceDuration });
    if (validationError) {
      Alert.alert('Revisa los datos', validationError === 'required'
        ? 'Agrega el nombre y la duración del servicio.'
        : 'Agrega un precio mayor a cero.');
      return;
    }
    const service = {
      id: `m-service-${Date.now()}`,
      name: serviceName.trim(),
      time: serviceDuration.trim(),
      home: serviceAtHome,
      price: parsedPrice,
    };
    update((current) => ({
      ...current,
      techs: current.techs.map((tech) => tech.id === user.id
        ? { ...tech, services: [...(tech.services || []), service] }
        : tech),
    }));
    setServiceName('');
    setServicePrice('');
    setServiceDuration('');
    Alert.alert('Servicio publicado', 'Ya aparece en tu perfil para los clientes de tu municipio.');
  };
  return (
    <ScrollView contentContainerStyle={styles.screenContent}>
      <View style={styles.workHero}>
        <Text style={styles.welcomeEyebrow}>PANEL DE TÉCNICO</Text>
        <Text style={styles.workName}>Hola, {user.name.split(' ')[0]}</Text>
        <Text style={styles.workCaption}>Tu talento resuelve el día.</Text>
        <View style={styles.statsRow}>
          <View style={styles.statBox}><Text style={styles.statValue}>{active.length}</Text><Text style={styles.statLabel}>SERVICIOS ACTIVOS</Text></View>
          <View style={styles.statBox}><Text style={styles.statValue}>{money(revenue)}</Text><Text style={styles.statLabel}>INGRESOS NETOS</Text></View>
        </View>
      </View>
      <View style={[styles.bookingPanel, styles.elevatedCard]}>
        <Text style={styles.cardTitle}>Publica un servicio</Text>
        <Text style={styles.mutedText}>Los clientes de tu municipio podrán ver el precio y solicitar una cita.</Text>
        <TextInput value={serviceName} onChangeText={setServiceName} style={styles.input} placeholder="Nombre del servicio" />
        <View style={styles.formRow}>
          <TextInput value={servicePrice} onChangeText={setServicePrice} style={[styles.input, styles.formInput]} placeholder="Precio (MXN)" keyboardType="decimal-pad" />
          <TextInput value={serviceDuration} onChangeText={setServiceDuration} style={[styles.input, styles.formInput]} placeholder="Duración (ej. 1 h)" />
        </View>
        <View style={styles.formRow}>
          <Pressable accessibilityRole="button" onPress={() => setServiceAtHome(true)} style={[styles.filterChip, styles.formInput, serviceAtHome && styles.filterChipActive]}>
            <Text style={[styles.filterText, serviceAtHome && styles.filterTextActive]}>A domicilio</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => setServiceAtHome(false)} style={[styles.filterChip, styles.formInput, !serviceAtHome && styles.filterChipActive]}>
            <Text style={[styles.filterText, !serviceAtHome && styles.filterTextActive]}>En taller</Text>
          </Pressable>
        </View>
        <Button onPress={addService}>Publicar servicio</Button>
      </View>
      <SectionTitle title="Servicios publicados" />
      {ownServices.map((service) => (
        <View key={service.id} style={styles.serviceRow}>
          <View style={styles.flexOne}>
            <Text style={styles.serviceName}>{service.name}</Text>
            <Text style={styles.mutedText}>{service.time} · {service.home ? 'A domicilio' : 'En taller'}</Text>
          </View>
          <Text style={styles.servicePrice}>{money(service.price)}</Text>
        </View>
      ))}
      {ownServices.length === 0 ? <EmptyState title="Aún no tienes servicios" text="Publica tu primer servicio para que aparezca en tu perfil." /> : null}
      <SectionTitle title="Siguiente en tu agenda" action="Ver agenda" onAction={() => goTo('orders')} />
      {active.slice(0, 3).map((order) => (
        <View key={order.id} style={[styles.orderCard, styles.elevatedCard]}>
          <View style={styles.orderHead}><Pill tone={['por aceptar', 'esperando', 'aceptado', 'reagendar'].includes(order.status) ? 'orange' : 'green'}>{serviceStatusLabel(order.status, 'tecnico')}</Pill><Text style={styles.orderPrice}>{money(order.price)}</Text></View>
          <Text style={styles.cardTitle}>{order.service}</Text>
          <Text style={styles.mutedText}>{order.when} · {state.users.find((item) => item.id === order.clientId)?.name}</Text>
        </View>
      ))}
      {active.length === 0 ? <EmptyState title="Sin servicios pendientes" text="Cuando llegue una nueva solicitud aparecerá aquí." /> : null}
      <View style={[styles.tipCard, styles.elevatedCard]}><Feather name="trending-up" size={21} color={COLORS.orange} /><View style={styles.flexOne}><Text style={styles.cardTitle}>Haz crecer tu perfil</Text><Text style={styles.mutedText}>Mantén tu agenda al día y ofrece una gran experiencia.</Text></View></View>
    </ScrollView>
  );
}

function AccountScreen({ user, state, update }) {
  const signOut = () => update((current) => ({ ...current, session: null }));
  return (
    <ScrollView contentContainerStyle={styles.screenContent}>
      <Text style={styles.pageTitle}>Tu cuenta</Text>
      <View style={[styles.profileCard, styles.elevatedCard]}>
        <View style={styles.profileAvatar}><Text style={styles.profileInitials}>{user.name.split(' ').map((word) => word[0]).slice(0, 2).join('')}</Text></View>
        <Text style={styles.profileName}>{user.name}</Text>
        <Text style={styles.mutedText}>{user.email}</Text>
        <Pill>{user.role === 'cliente' ? 'Cliente ServiFix' : 'Técnico'}</Pill>
      </View>
      <View style={[styles.infoCard, styles.elevatedCard]}>
        <Text style={styles.infoLabel}>UBICACIÓN</Text>
        <Text style={styles.infoValue}>{user.location?.municipality}, {user.location?.state}</Text>
        <View style={styles.divider} />
        <Text style={styles.infoLabel}>TELÉFONO</Text><Text style={styles.infoValue}>{user.phone || 'Sin teléfono registrado'}</Text>
        <View style={styles.divider} />
        <Text style={styles.infoLabel}>DATOS</Text><Text style={styles.mutedText}>Tus datos y actividad se guardan en este dispositivo.</Text>
      </View>
      <Button secondary onPress={signOut}>Cerrar sesión</Button>
      <Text style={styles.demoHint}>Prototipo móvil · pagos y compras de demostración.</Text>
    </ScrollView>
  );
}

function EmptyState({ title, text }) {
  return <View style={[styles.emptyState, styles.elevatedCard]}><Feather name="inbox" size={26} color={COLORS.muted} /><Text style={styles.cardTitle}>{title}</Text><Text style={styles.mutedText}>{text}</Text></View>;
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope,
    ManropeSemiBold,
    ManropeBold,
    ManropeExtraBold,
    OutfitBold,
  });
  const [state, setState] = useState(null);
  const [tab, setTab] = useState('home');
  const [storageReady, setStorageReady] = useState(false);
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);

  useEffect(() => {
    if (fontError) {
      console.error('No se pudieron cargar las fuentes de ServiFix:', fontError);
      Alert.alert('Fuente no disponible', 'La app continuará con la fuente predeterminada del dispositivo.');
    }
  }, [fontError]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY).then((saved) => {
      if (!active) return;
      if (saved) {
        try {
          const base = freshState();
          const restored = JSON.parse(saved);
          const savedUsers = (restored.users || []).map((item) => {
            const seedUser = base.users.find((candidate) => candidate.id === item.id);
            const migrateDemoLocation = item.id === 'prueba'
              || (seedUser && sameMunicipality(item, { location: LEGACY_DEFAULT_LOCATION }));
            return {
              ...item,
              location: migrateDemoLocation ? seedUser?.location || DEFAULT_LOCATION : item.location || DEFAULT_LOCATION,
            };
          });
          const demoTech = base.techs.find((item) => item.id === 'prueba-tecnico');
          const savedTechs = (restored.techs || []).map((item) => {
            const services = item.services || [];
            const seedTech = base.techs.find((candidate) => candidate.id === item.id);
            const missingDemoServices = item.id === 'prueba-tecnico'
              ? demoTech.services.filter((service) => !services.some((savedService) => savedService.id === service.id))
              : [];
            const migrateDemoLocation = item.id === 'prueba-tecnico'
              || (seedTech && sameMunicipality(item, { location: LEGACY_DEFAULT_LOCATION }));
            return {
              ...item,
              location: migrateDemoLocation
                ? seedTech?.location || DEFAULT_LOCATION
                : item.location || seedTech?.location || null,
              services: [...services, ...missingDemoServices],
            };
          });
          const savedProducts = (restored.products || []).map((item) => ({
            ...item,
            image: typeof item.image === 'string' && item.image.startsWith('file://') ? item.image : null,
          }));
          setState({
            ...base,
            ...restored,
            products: savedProducts.length ? savedProducts : base.products,
            notifications: restored.notifications || [],
            users: [
              ...base.users.filter((item) => !savedUsers.some((savedUser) => savedUser.email.toLowerCase() === item.email.toLowerCase())),
              ...savedUsers,
            ],
            techs: [
              ...base.techs.filter((item) => item.id === 'prueba-tecnico' && !savedTechs.some((savedTech) => savedTech.id === item.id)),
              ...savedTechs,
            ],
            session: null,
          });
        } catch (error) {
          console.error('No se pudo leer el estado local de ServiFix:', error);
          Alert.alert('Datos locales dañados', 'Se iniciará la app con los datos de demostración.');
          setState(freshState());
        }
      } else {
        setState(freshState());
      }
      setStorageReady(true);
    }).catch((error) => {
      console.error('No se pudo abrir el almacenamiento de ServiFix:', error);
      Alert.alert('Error de almacenamiento', 'No se pudieron cargar los datos locales de la app.');
      setState(freshState());
      setStorageReady(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!storageReady || !state) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch((error) => {
      console.error('No se pudo guardar el estado local de ServiFix:', error);
      Alert.alert('No se guardaron los cambios', 'Revisa el espacio disponible en tu dispositivo.');
    });
  }, [state, storageReady]);

  const update = (operation) => setState((current) => operation(current));
  const user = useMemo(() => state?.users.find((item) => item.id === state.session?.userId), [state]);
  const notifications = (state?.notifications || []).filter((item) => item.recipientId === user?.id);
  const unreadNotifications = notifications.filter((item) => !item.read).length;
  const openNotifications = () => {
    update((current) => ({
      ...current,
      notifications: (current.notifications || []).map((item) => item.recipientId === user.id ? { ...item, read: true } : item),
    }));
    setNotificationsVisible(true);
  };

  useEffect(() => {
    if (user) {
      setTab(user.role === 'tecnico' ? 'work' : 'home');
      setMenuVisible(false);
    }
  }, [user?.id, user?.role]);

  if ((!fontsLoaded && !fontError) || !state || !storageReady) {
    return <SafeAreaView style={styles.loading}><StatusBar barStyle="dark-content" /><Text style={styles.loadingBrand}>ServiFix</Text><Text style={styles.mutedText}>Preparando tu espacio...</Text></SafeAreaView>;
  }
  if (!user) return <AuthScreen state={state} update={update} />;

  const tabs = TABS[user.role] || TABS.cliente;
  const goTo = (screen) => setTab(screen);
  let content;
  if (tab === 'home' && user.role === 'cliente') content = <HomeScreen state={state} update={update} user={user} goTo={goTo} />;
  else if (tab === 'services') content = <ServicesScreen state={state} update={update} user={user} goTo={goTo} />;
  else if (tab === 'shop') content = <ShopScreen state={state} update={update} user={user} />;
  else if (tab === 'orders') content = <OrdersScreen state={state} update={update} user={user} />;
  else if (tab === 'work' && user.role === 'tecnico') content = <WorkScreen state={state} user={user} update={update} goTo={goTo} />;
  else if (tab === 'account') content = <AccountScreen user={user} state={state} update={update} />;
  else content = user.role === 'tecnico'
    ? <WorkScreen state={state} user={user} update={update} goTo={goTo} />
    : <HomeScreen state={state} update={update} user={user} goTo={goTo} />;

  return (
    <SafeAreaView style={styles.appSafe}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.paper} />
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Abrir menú" onPress={() => setMenuVisible(true)} style={styles.menuButton}>
          <Feather name="menu" size={21} color={COLORS.teal} />
        </Pressable>
        <View style={styles.brandLockup}>
          <View style={styles.appMark}><Text style={styles.appMarkText}>S</Text></View>
          <View>
            <Text style={styles.topBrand}>ServiFix</Text>
            <Text style={styles.topBrandSub}>{user.role === 'cliente' ? 'Cliente' : 'Técnico'}</Text>
          </View>
        </View>
        <View style={styles.location}><Feather name="map-pin" size={14} color={COLORS.orange} /><Text numberOfLines={1} style={styles.locationText}>{user.location?.municipality || 'México'}, {user.location?.state || ''}</Text></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Notificaciones" onPress={openNotifications} style={styles.notificationButton}>
          <Feather name="bell" size={18} color={COLORS.teal} />
          {unreadNotifications ? <View style={styles.notificationBadge}><Text style={styles.notificationBadgeText}>{unreadNotifications > 9 ? '9+' : unreadNotifications}</Text></View> : null}
        </Pressable>
        <View style={styles.topAvatar}><Text style={styles.topAvatarText}>{user.name.split(' ').map((word) => word[0]).slice(0, 2).join('')}</Text></View>
      </View>
      <View style={styles.contentArea}>{content}</View>
      <Modal visible={menuVisible} transparent animationType="fade" onRequestClose={() => setMenuVisible(false)}>
        <View style={styles.drawerOverlay}>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar menú" onPress={() => setMenuVisible(false)} style={StyleSheet.absoluteFill} />
          <SafeAreaView style={styles.drawerPanel}>
            <View style={styles.drawerHeader}>
              <View style={styles.brandLockup}>
                <View style={[styles.appMark, styles.drawerAppMark]}><Text style={styles.appMarkText}>S</Text></View>
                <View>
                  <Text style={[styles.topBrand, styles.drawerBrand]}>ServiFix</Text>
                  <Text style={styles.drawerBrandSub}>{user.role === 'cliente' ? 'Cuenta de cliente' : 'Cuenta de técnico'}</Text>
                </View>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Cerrar menú" onPress={() => setMenuVisible(false)} style={[styles.closeButton, styles.drawerCloseButton]}>
                <Feather name="x" size={20} color={COLORS.white} />
              </Pressable>
            </View>
            <View style={styles.drawerUser}>
              <View style={styles.topAvatar}><Text style={styles.topAvatarText}>{user.name.split(' ').map((word) => word[0]).slice(0, 2).join('')}</Text></View>
              <View style={styles.flexOne}>
                <Text style={[styles.cardTitle, styles.drawerUserName]}>{user.name}</Text>
                <Text style={[styles.mutedText, styles.drawerUserRole]}>{user.role === 'cliente' ? 'Cliente' : 'Técnico'}</Text>
              </View>
            </View>
            <View style={styles.drawerNav}>
              {tabs.map((item) => (
                <Pressable
                  key={item.key}
                  accessibilityRole="button"
                  onPress={() => { setTab(item.key); setMenuVisible(false); }}
                  style={[styles.drawerNavItem, tab === item.key && styles.drawerNavItemActive]}
                >
                  <Feather name={item.icon} size={19} color={tab === item.key ? COLORS.teal : '#d5d4d9'} />
                  <Text style={[styles.drawerNavText, tab === item.key && styles.drawerNavTextActive]}>{item.title}</Text>
                  {tab === item.key ? <View style={styles.drawerActiveMark} /> : null}
                </Pressable>
              ))}
            </View>
            <Text style={styles.drawerLocation}>{user.location?.municipality}, {user.location?.state}</Text>
          </SafeAreaView>
        </View>
      </Modal>
      <NotificationsModal visible={notificationsVisible} notifications={notifications} onClose={() => setNotificationsVisible(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  appSafe: { flex: 1, backgroundColor: COLORS.paper },
  contentArea: { flex: 1 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.paper, gap: 8 },
  loadingBrand: { fontFamily: 'OutfitBold', fontSize: 28, color: COLORS.green },
  topBar: { height: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, backgroundColor: COLORS.paper },
  menuButton: { width: 36, height: 38, alignItems: 'center', justifyContent: 'center', marginRight: 4 },
  brandLockup: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  appMark: { width: 31, height: 31, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: COLORS.teal },
  appMarkText: { color: COLORS.white, fontFamily: 'OutfitBold', fontSize: 18 },
  drawerAppMark: { backgroundColor: COLORS.teal },
  topBrand: { color: COLORS.green, fontFamily: 'OutfitBold', fontSize: 17, lineHeight: 20 },
  topBrandSub: { color: COLORS.muted, fontFamily: 'Manrope', fontSize: 9, lineHeight: 12 },
  drawerOverlay: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(16, 35, 31, 0.38)' },
  drawerPanel: { width: '82%', maxWidth: 330, backgroundColor: COLORS.green, paddingHorizontal: 18, paddingTop: 8, paddingBottom: 16 },
  drawerHeader: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.16)' },
  drawerBrand: { color: COLORS.white },
  drawerBrandSub: { color: '#a8a7ad', fontFamily: 'Manrope', fontSize: 10 },
  drawerCloseButton: { backgroundColor: 'rgba(255,255,255,0.1)' },
  drawerUser: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 18, borderBottomWidth: 1, borderColor: 'rgba(255,255,255,0.16)' },
  drawerUserName: { color: COLORS.white, fontFamily: 'ManropeBold' },
  drawerUserRole: { color: '#c7d6d1' },
  drawerNav: { gap: 5, paddingTop: 15 },
  drawerNavItem: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 12, borderRadius: 11 },
  drawerNavItemActive: { backgroundColor: COLORS.white },
  drawerNavText: { flex: 1, color: '#d5d4d9', fontFamily: 'ManropeSemiBold', fontSize: 13 },
  drawerNavTextActive: { color: COLORS.green, fontFamily: 'ManropeBold' },
  drawerActiveMark: { width: 3, height: 22, borderRadius: 2, backgroundColor: COLORS.orange },
  drawerLocation: { marginTop: 'auto', paddingTop: 14, color: '#a8a7ad', borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.16)', fontFamily: 'ManropeSemiBold', fontSize: 11 },
  location: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4, paddingHorizontal: 5 },
  locationText: { color: COLORS.ink, fontFamily: 'ManropeBold', fontSize: 10, flexShrink: 1 },
  notificationButton: { width: 34, height: 36, alignItems: 'center', justifyContent: 'center', marginRight: 7 },
  notificationBadge: { position: 'absolute', top: 0, right: -1, minWidth: 15, height: 15, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, backgroundColor: COLORS.orange },
  notificationBadgeText: { color: COLORS.white, fontFamily: 'ManropeExtraBold', fontSize: 8 },
  topAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.mint, alignItems: 'center', justifyContent: 'center' },
  topAvatarText: { color: COLORS.teal, fontFamily: 'ManropeBold', fontSize: 12 },
  screenContent: { padding: 18, paddingBottom: 30, gap: 14 },
  welcomeCard: { borderRadius: 17, padding: 18, overflow: 'hidden', minHeight: 190, justifyContent: 'space-between', backgroundColor: COLORS.green },
  welcomeTop: { flexDirection: 'row', justifyContent: 'space-between' },
  welcomeEyebrow: { fontSize: 10, fontFamily: 'ManropeBold', color: '#bce6d5', letterSpacing: 1.5 },
  welcomeTitle: { marginTop: 9, fontSize: 25, lineHeight: 30, color: COLORS.white, fontFamily: 'OutfitBold', letterSpacing: -0.4 },
  welcomeIcon: { width: 43, height: 43, borderRadius: 13, borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  searchBar: { height: 45, borderRadius: 8, backgroundColor: COLORS.white, alignItems: 'center', flexDirection: 'row', paddingHorizontal: 13, gap: 8 },
  searchPlaceholder: { fontFamily: 'Manrope', fontSize: 12, color: COLORS.muted },
  nextCard: { flexDirection: 'row', alignItems: 'center', padding: 13, borderRadius: 14, backgroundColor: COLORS.white, gap: 10, borderWidth: 1, borderColor: COLORS.line },
  nextIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: '#f7f2eb' },
  nextLabel: { fontSize: 9, fontFamily: 'ManropeBold', letterSpacing: 1, color: COLORS.orange, marginBottom: 4 },
  chevron: { color: COLORS.teal, fontSize: 25 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 3 },
  sectionTitle: { color: COLORS.ink, fontFamily: 'OutfitBold', fontSize: 16, letterSpacing: -0.2 },
  linkText: { color: COLORS.teal, fontFamily: 'ManropeBold', fontSize: 12 },
  categoryRow: { gap: 9, paddingVertical: 2 },
  categoryChip: { minWidth: 74, height: 70, backgroundColor: COLORS.white, borderRadius: 13, alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1, borderColor: COLORS.line, paddingHorizontal: 10 },
  categoryChipActive: { backgroundColor: COLORS.teal, borderColor: COLORS.teal },
  categoryText: { color: COLORS.ink, fontFamily: 'ManropeBold', fontSize: 10 },
  categoryTextActive: { color: COLORS.white, fontFamily: 'ManropeBold' },
  techCard: { padding: 14, borderRadius: 14, backgroundColor: COLORS.white, borderWidth: 1, borderColor: 'transparent', gap: 10 },
  elevatedCard: { shadowColor: '#102824', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.07, shadowRadius: 20, elevation: 2 },
  techCardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 44, height: 44, borderRadius: 13, backgroundColor: COLORS.mint, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: COLORS.teal, fontFamily: 'ManropeExtraBold', fontSize: 14 },
  flexOne: { flex: 1 },
  techNameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  cardTitle: { color: COLORS.ink, fontFamily: 'ManropeBold', fontSize: 14 },
  rating: { color: '#c7761b', fontFamily: 'ManropeBold', fontSize: 11 },
  mutedText: { color: COLORS.muted, fontFamily: 'Manrope', fontSize: 11, lineHeight: 16 },
  jobsText: { fontSize: 10, color: COLORS.teal, marginTop: 2, fontFamily: 'ManropeBold' },
  bioText: { color: '#566b64', fontFamily: 'Manrope', fontSize: 11, lineHeight: 16 },
  profileLink: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 2 },
  profileModal: { flex: 1, backgroundColor: COLORS.paper, paddingHorizontal: 18 },
  bookingModal: { flex: 1, backgroundColor: COLORS.paper, paddingHorizontal: 18 },
  profileListItem: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 9, borderBottomWidth: 1, borderColor: COLORS.line },
  reviewItem: { paddingVertical: 10, borderBottomWidth: 1, borderColor: COLORS.line, gap: 4 },
  servicesList: { borderTopWidth: 1, borderColor: COLORS.line, paddingTop: 4 },
  serviceRow: { minHeight: 53, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderColor: '#f0f3f0' },
  serviceName: { color: COLORS.ink, fontFamily: 'ManropeBold', fontSize: 11, marginBottom: 3 },
  servicePrice: { color: COLORS.green, fontFamily: 'ManropeExtraBold', fontSize: 11 },
  moreServicesButton: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, paddingVertical: 2 },
  additionalServiceCard: { minHeight: 86, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
  plusButton: { width: 29, height: 29, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: '#f7f2eb' },
  plusButtonSelected: { backgroundColor: COLORS.teal },
  plusText: { color: COLORS.orange, fontSize: 19, fontWeight: '900', lineHeight: 21 },
  bookingPanel: { padding: 15, borderRadius: 14, backgroundColor: COLORS.mint, gap: 9 },
  appointmentFields: { gap: 7 },
  promoCard: { padding: 16, borderRadius: 15, backgroundColor: '#f2eee7', flexDirection: 'row', alignItems: 'center' },
  promoEyebrow: { color: '#a65b26', fontWeight: '800', fontSize: 9, letterSpacing: 1.1 },
  promoTitle: { color: COLORS.ink, fontFamily: 'OutfitBold', fontSize: 17, lineHeight: 21, marginVertical: 6 },
  promoIcon: { width: 52, height: 52, borderRadius: 14, backgroundColor: '#e2e9e4', alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
  pageTitle: { color: COLORS.ink, fontFamily: 'OutfitBold', fontSize: 25, letterSpacing: -0.7 },
  searchInput: { height: 46, borderRadius: 8, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, paddingHorizontal: 14, color: COLORS.ink, fontFamily: 'Manrope' },
  filterRow: { gap: 8, paddingVertical: 4 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
  filterChipActive: { backgroundColor: COLORS.mint, borderColor: '#c5d6d3' },
  filterText: { color: COLORS.muted, fontFamily: 'ManropeBold', fontSize: 11 },
  filterTextActive: { color: COLORS.teal },
  productCard: { backgroundColor: COLORS.white, borderRadius: 14, borderWidth: 1, borderColor: COLORS.line, overflow: 'hidden' },
  productArt: { height: 130, alignItems: 'center', justifyContent: 'center', backgroundColor: '#edf1ee' },
  productDetails: { padding: 13, gap: 6 },
  pill: { alignSelf: 'flex-start', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: COLORS.mint },
  pillText: { fontFamily: 'ManropeBold', fontSize: 9, textTransform: 'capitalize', color: COLORS.teal },
  pillOrange: { backgroundColor: '#fff0e2' },
  pillOrangeText: { color: COLORS.orange },
  pillGray: { backgroundColor: '#edf0ed' },
  pillGrayText: { color: COLORS.muted },
  productFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 5 },
  sellerText: { color: COLORS.teal, fontFamily: 'ManropeBold', fontSize: 10 },
  shopHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cartButton: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
  cartBadge: { position: 'absolute', top: -4, right: -4, minWidth: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, backgroundColor: COLORS.orange },
  cartBadgeText: { color: COLORS.white, fontSize: 9, fontWeight: '900' },
  cartModal: { flex: 1, backgroundColor: COLORS.paper, paddingHorizontal: 18 },
  cartLine: { minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, borderRadius: 13, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
  quantityButton: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e8f0ec' },
  quantityText: { minWidth: 18, textAlign: 'center', color: COLORS.ink, fontFamily: 'ManropeBold', fontSize: 12 },
  cartFooter: { paddingVertical: 12, gap: 10, borderTopWidth: 1, borderColor: COLORS.line },
  formRow: { flexDirection: 'row', gap: 9 },
  formInput: { flex: 1 },
  inventoryRow: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 10, borderRadius: 16, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
  photoPicker: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 11, padding: 9, borderRadius: 12, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
  photoPlaceholder: { width: 48, height: 48, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#edf1ee' },
  photoPreview: { width: 48, height: 48, borderRadius: 9, backgroundColor: '#edf1ee' },
  productPrice: { color: COLORS.green, fontFamily: 'ManropeExtraBold', fontSize: 16 },
  stockText: { color: COLORS.muted, fontSize: 9, marginTop: 2 },
  orderCard: { borderRadius: 14, backgroundColor: COLORS.white, padding: 15, borderWidth: 1, borderColor: COLORS.line, gap: 8 },
  orderHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderPrice: { color: COLORS.green, fontFamily: 'ManropeExtraBold', fontSize: 13 },
  orderInfo: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  orderInfoIcon: { color: COLORS.orange, fontFamily: 'ManropeBold', fontSize: 15, width: 16, textAlign: 'center' },
  orderInfoText: { color: '#536860', fontFamily: 'Manrope', fontSize: 11, flex: 1 },
  orderActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  proposalCard: { padding: 12, borderRadius: 12, backgroundColor: '#fff3e7', gap: 8 },
  reviewForm: { padding: 12, borderRadius: 12, backgroundColor: '#f5f7f4', gap: 9 },
  starsRow: { flexDirection: 'row', gap: 8 },
  reviewInput: { minHeight: 62, borderWidth: 1, borderColor: COLORS.line, borderRadius: 8, paddingHorizontal: 11, paddingVertical: 9, backgroundColor: COLORS.white, color: COLORS.ink, fontFamily: 'Manrope', fontSize: 12, textAlignVertical: 'top' },
  reviewActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reviewedText: { color: COLORS.teal, fontFamily: 'ManropeBold', fontSize: 10 },
  cancelButton: { alignSelf: 'flex-start', paddingVertical: 5, paddingHorizontal: 2 },
  cancelText: { color: COLORS.red, fontFamily: 'ManropeBold', fontSize: 11 },
  workHero: { borderRadius: 16, padding: 19, backgroundColor: COLORS.green },
  workName: { color: COLORS.white, fontFamily: 'OutfitBold', fontSize: 24, marginTop: 8 },
  workCaption: { color: '#d0ddd8', fontFamily: 'Manrope', fontSize: 12, marginTop: 3 },
  statsRow: { flexDirection: 'row', gap: 9, marginTop: 18 },
  statBox: { flex: 1, backgroundColor: 'rgba(255,255,255,0.09)', borderRadius: 11, padding: 12 },
  statValue: { color: COLORS.white, fontFamily: 'ManropeBold', fontSize: 17 },
  statLabel: { color: '#c8d7d1', fontFamily: 'ManropeBold', fontSize: 8, marginTop: 4, letterSpacing: 0.6 },
  tipCard: { backgroundColor: COLORS.white, borderRadius: 14, borderWidth: 1, borderColor: COLORS.line, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 11 },
  profileCard: { alignItems: 'center', gap: 8, borderRadius: 14, padding: 22, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
  profileAvatar: { width: 64, height: 64, borderRadius: 20, backgroundColor: COLORS.teal, alignItems: 'center', justifyContent: 'center' },
  profileInitials: { color: COLORS.white, fontFamily: 'ManropeBold', fontSize: 20 },
  profileName: { color: COLORS.ink, fontFamily: 'OutfitBold', fontSize: 19 },
  infoCard: { borderRadius: 14, padding: 16, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, gap: 7 },
  infoLabel: { color: COLORS.muted, fontFamily: 'ManropeExtraBold', fontSize: 9, letterSpacing: 1, marginTop: 3 },
  infoValue: { color: COLORS.ink, fontFamily: 'ManropeBold', fontSize: 13 },
  divider: { height: 1, backgroundColor: COLORS.line, marginVertical: 7 },
  emptyState: { alignItems: 'center', paddingVertical: 30, paddingHorizontal: 18, backgroundColor: COLORS.white, borderRadius: 14, gap: 7 },
  button: { minHeight: 45, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 17, backgroundColor: COLORS.teal },
  buttonText: { color: COLORS.white, fontFamily: 'ManropeBold', fontSize: 12 },
  buttonSecondary: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
  buttonSecondaryText: { color: COLORS.teal, fontFamily: 'ManropeBold' },
  buttonCompact: { minHeight: 36, alignSelf: 'flex-start', paddingHorizontal: 13, borderRadius: 8 },
  buttonDisabled: { opacity: 0.5 },
  pressed: { opacity: 0.82 },
  loginSafe: { flex: 1, backgroundColor: COLORS.paper },
  loginContent: { flexGrow: 1, backgroundColor: COLORS.paper },
  loginHero: { minHeight: 224, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 27, justifyContent: 'space-between', backgroundColor: COLORS.green },
  brandMarkWrap: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandMark: { color: COLORS.white, fontFamily: 'OutfitBold', fontSize: 21, letterSpacing: -0.4 },
  loginHeadline: { color: COLORS.white, fontFamily: 'OutfitBold', fontSize: 27, lineHeight: 33, letterSpacing: -0.5, marginTop: 22 },
  loginSubheading: { color: '#d8e4df', fontFamily: 'Manrope', fontSize: 12, marginTop: 7 },
  locationSelect: { minHeight: 44, borderRadius: 8, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  locationSelectDisabled: { opacity: 0.55 },
  locationSelectValue: { color: COLORS.ink, fontFamily: 'ManropeSemiBold', fontSize: 12 },
  locationSelectPlaceholder: { color: COLORS.muted, fontFamily: 'Manrope', fontSize: 12 },
  locationHint: { color: COLORS.muted, fontFamily: 'Manrope', fontSize: 10, lineHeight: 14, marginTop: -5 },
  locationModal: { flex: 1, backgroundColor: COLORS.paper, paddingHorizontal: 18 },
  notificationsModal: { flex: 1, backgroundColor: COLORS.paper, paddingHorizontal: 18 },
  notificationCard: { padding: 13, borderRadius: 14, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, gap: 6 },
  notificationUnread: { borderColor: COLORS.teal, backgroundColor: COLORS.mint },
  notificationTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  notificationDate: { color: COLORS.muted, fontFamily: 'Manrope', fontSize: 9 },
  locationModalHeader: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  locationModalTitle: { color: COLORS.ink, fontFamily: 'OutfitBold', fontSize: 19 },
  closeButton: { width: 36, height: 36, borderRadius: 10, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center' },
  locationSearch: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, marginBottom: 8, borderRadius: 10, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white },
  locationSearchInput: { flex: 1, color: COLORS.ink, fontFamily: 'Manrope', fontSize: 13, paddingVertical: 8 },
  locationOption: { minHeight: 47, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: COLORS.line },
  locationOptionText: { color: COLORS.ink, fontFamily: 'Manrope', fontSize: 13 },
  locationEmpty: { textAlign: 'center', color: COLORS.muted, fontFamily: 'Manrope', marginTop: 28, fontSize: 12 },
  productImage: { width: '100%', height: 130, backgroundColor: '#edf1ee' },
  productThumb: { width: 48, height: 48, borderRadius: 9, backgroundColor: '#edf1ee' },
  loginPanel: { flex: 1, marginTop: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0, backgroundColor: COLORS.paper, paddingHorizontal: 22, paddingTop: 22, paddingBottom: 24, gap: 11 },
  loginTitle: { color: COLORS.ink, fontFamily: 'OutfitBold', fontSize: 21 },
  roleRow: { flexDirection: 'row', gap: 9, marginVertical: 4 },
  roleChoice: { flex: 1, height: 45, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 11, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white },
  roleChoiceActive: { borderColor: COLORS.teal, backgroundColor: COLORS.mint },
  roleChoiceText: { color: COLORS.muted, fontFamily: 'ManropeBold', fontSize: 11 },
  roleChoiceTextActive: { color: COLORS.teal, fontFamily: 'ManropeExtraBold' },
  authSwitch: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5, paddingVertical: 5 },
  inputLabel: { color: COLORS.muted, fontFamily: 'ManropeExtraBold', fontSize: 9, letterSpacing: 1, marginTop: 3 },
  input: { height: 46, borderRadius: 8, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, paddingHorizontal: 13, color: COLORS.ink, fontFamily: 'Manrope', fontSize: 13 },
  demoHint: { color: COLORS.muted, fontFamily: 'Manrope', textAlign: 'center', fontSize: 9, lineHeight: 14, marginTop: 3 },
});
