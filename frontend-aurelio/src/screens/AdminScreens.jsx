import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AdminShell, Stars } from "../ui";
import { useDemo } from "../demo";
import { buildDashboardMetrics } from "../dashboard-metrics.js";
import { isInServiceArea } from "../data/region.js";
import ledBulbImage from "../../mobile/assets/products/led-bulb.jpg";
import teflonTapeImage from "../../mobile/assets/products/teflon-tape.jpg";
import shutoffValveImage from "../../mobile/assets/products/shutoff-valve.jpg";
import carBatteryImage from "../../mobile/assets/products/car-battery.jpg";
import "../styles/admin.css";
import "../styles/auth.css";

const productImages = {
  foco: ledBulbImage,
  cinta: teflonTapeImage,
  "llave-paso": shutoffValveImage,
  bateria: carBatteryImage,
};

function Shell({ path, children }) {
  return <AdminShell active={path}>{children}</AdminShell>;
}

export function Acceso() {
  const nav = useNavigate();
  const demo = useDemo();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const submit = (event) => {
    event.preventDefault();
    const message = demo.login(email, password, true);
    setError(message);
    if (!message) nav("/admin");
  };

  return (
    <div className="login-wrap">
      <aside className="login-brand-panel">
        <div className="login-brand">
          <div className="login-mark">S</div>
          <div>
            <div className="login-brand-name">ServiFix</div>
            <div className="login-brand-tagline">Panel de administración</div>
          </div>
        </div>
        <div className="login-brand-copy">
          <span className="login-eyebrow">ADMINISTRACIÓN</span>
          <h2>Servicios técnicos,<br />bajo control.</h2>
          <p>Gestiona la operación de ServiFix desde un solo lugar.</p>
        </div>
        <div className="login-brand-orbit" aria-hidden="true" />
      </aside>

      <main className="login-main">
        <section className="login-card" aria-labelledby="admin-login-title">
          <div className="login-heading">
            <span className="login-eyebrow">ACCESO SEGURO</span>
            <h1 id="admin-login-title">Bienvenido de nuevo</h1>
            <p>Ingresa tus credenciales para continuar.</p>
          </div>
          <form onSubmit={submit}>
            <label className="label" htmlFor="admin-email">Correo electrónico</label>
            <input
              id="admin-email"
              className="field"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="username"
              required
            />
            <label className="label" htmlFor="admin-password">Contraseña</label>
            <input
              id="admin-password"
              className="field"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
            {error && <div className="err" role="alert">{error}</div>}
            <button className="btn" type="submit">Entrar al panel</button>
          </form>
        </section>
      </main>
    </div>
  );
}

export function Dashboard() {
  const demo = useDemo();
  const [granularity, setGranularity] = useState("month");
  const [selectedPeriod, setSelectedPeriod] = useState("");
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  });
  const [selectedYear, setSelectedYear] = useState(() => String(new Date().getFullYear()));
  const [pdfError, setPdfError] = useState("");
  const metrics = buildDashboardMetrics({
    payments: demo.state.payments,
    technicians: demo.state.techs.filter((tech) => !demo.state.hiddenTechs.includes(tech.id)),
    products: demo.state.products,
    granularity,
    selectedDate,
    selectedYear: Number(selectedYear),
  });
  const selectedBucket = metrics.trend.find((bucket) => bucket.key === selectedPeriod)
    || (granularity === "year" ? metrics.trend.find((bucket) => bucket.key === selectedYear) : null);
  const current = selectedBucket?.details || metrics.totals;
  const maxSales = Math.max(1, ...metrics.trend.map((bucket) => bucket.details.grossSales));
  const maxEarnings = Math.max(1, ...current.technicians.map((tech) => tech.netEarnings));
  const maxServiceRevenue = Math.max(1, ...current.services.map((service) => service.revenue));
  const maxPartQuantity = Math.max(1, ...current.parts.map((part) => part.quantity));
  const open = demo.state.orders.filter((o) => !["pagado", "cancelado"].includes(o.status)).length;
  const closed = demo.state.orders.length - open;
  const localTechIds = new Set(demo.state.techs.filter((tech) => isInServiceArea(tech.location)).map((tech) => tech.id));
  const recent = demo.state.payments.filter((payment) => String(payment.status || "").toLowerCase() === "pagado" && localTechIds.has(payment.techId))
    .sort((a, b) => String(b.paidAt || "").localeCompare(String(a.paidAt || ""))).slice(0, 6);
  const renderTechnician = (tech) => (
    <div className="dashboard-metric-item earnings-row" key={tech.id}>
      <div className="earnings-title"><b>{tech.name}</b><strong>{money(tech.netEarnings)}</strong></div>
      <div className="earnings-track"><span style={{ width: `${Math.max(0, (tech.netEarnings / maxEarnings) * 100)}%` }} /></div>
      <div className="dashboard-metric-meta">{tech.trade} · {tech.serviceCount} servicios pagados · comisión {money(tech.commission)} · refacciones {money(tech.partsRevenue)}</div>
    </div>
  );
  const renderService = (service) => (
    <div className="dashboard-metric-item service-metric-row" key={`${service.technician}-${service.name}`}>
      <div className="earnings-title"><b>{service.name}</b><strong>{service.count} · {money(service.revenue)}</strong></div>
      <div className="earnings-track"><span style={{ width: `${Math.max(0, (service.revenue / maxServiceRevenue) * 100)}%` }} /></div>
      <div className="dashboard-metric-meta">{service.technician} · comisión {money(service.commission)}</div>
    </div>
  );
  const renderPart = (part) => (
    <div className="dashboard-metric-item service-metric-row" key={`${part.technician}-${part.name}`}>
      <div className="earnings-title"><b>{part.name}</b><strong>{part.quantity} uds · {money(part.revenue)}</strong></div>
      <div className="earnings-track"><span style={{ width: `${Math.max(0, (part.quantity / maxPartQuantity) * 100)}%` }} /></div>
      <div className="dashboard-metric-meta">Vende: {part.technician}</div>
    </div>
  );
  const reportBuckets = selectedPeriod && selectedBucket
    ? [selectedBucket]
    : granularity === "year"
      ? [selectedBucket].filter(Boolean)
      : metrics.trend;
  const reportPeriodLabel = selectedPeriod && selectedBucket
    ? selectedBucket.label
    : granularity === "year"
      ? `Año ${selectedYear}`
      : metrics.rangeLabel;
  const downloadPdf = async () => {
    setPdfError("");
    try {
      const { downloadDashboardPdf } = await import("../dashboard-pdf.js");
      downloadDashboardPdf({
        granularity,
        periodLabel: reportPeriodLabel,
        summary: current,
        periods: reportBuckets,
        technicians: current.technicians,
        services: current.services,
        parts: current.parts,
      });
    } catch (error) {
      console.error("No se pudo generar el PDF del dashboard:", error);
      setPdfError("No se pudo generar el PDF. Intenta de nuevo.");
    }
  };
  return (
    <Shell path="/admin">
      <h1>Dashboard</h1>
      <p className="lead">Actividad local de San Luis Río Colorado. La comisión es del 10% en servicios pagados; las refacciones no generan comisión.</p>
      <div className="analytics-toolbar">
        <div>
          <strong>Resumen por periodo</strong>
          <span>{selectedBucket ? selectedBucket.label : metrics.rangeLabel}</span>
        </div>
        <div className="analytics-toolbar-controls">
          {granularity === "day" ? (
            <label className="period-picker">
              <span>Semana de</span>
              <input type="date" value={selectedDate} onChange={(event) => { setSelectedDate(event.target.value); setSelectedPeriod(""); }} />
            </label>
          ) : (
            <label className="period-picker">
              <span>Año</span>
              <select value={selectedYear} onChange={(event) => { setSelectedYear(event.target.value); setSelectedPeriod(""); }}>
                {metrics.years.map((year) => <option key={year} value={year}>{year}</option>)}
              </select>
            </label>
          )}
          <div className="switch" aria-label="Agrupar métricas por">
            {[["day", "Día"], ["month", "Mes"], ["year", "Año"]].map(([value, label]) => (
              <button
                type="button"
                key={value}
                className={granularity === value ? "on" : ""}
                aria-pressed={granularity === value}
                onClick={() => { setGranularity(value); setSelectedPeriod(""); }}
              >{label}</button>
            ))}
          </div>
          <button type="button" className="pdf-download-button" onClick={downloadPdf}>Descargar PDF</button>
        </div>
      </div>
      {pdfError && <p className="analytics-note" role="alert">{pdfError}</p>}
      <div className="kpis">
        <div className="kpi"><span>VENTAS DEL PERIODO</span><b>{money(current.grossSales)}</b><em>Servicios {money(current.serviceRevenue)} · refacciones {money(current.partsRevenue)}</em></div>
        <div className="kpi"><span>COMISIÓN SERVIFIX · 10%</span><b>{money(current.commission)}</b><em>Solo servicios pagados</em></div>
        <div className="kpi"><span>GANANCIA TÉCNICOS</span><b>{money(current.technicianEarnings)}</b><em>Después de comisión y con ventas de refacciones</em></div>
        <div className="kpi"><span>SERVICIOS PAGADOS</span><b>{current.serviceCount}</b><em>{open} citas abiertas · {closed} citas cerradas en total</em></div>
      </div>
      <div className="dashboard-primary-grid">
      <section className="panel analytics-panel dashboard-chart">
        <div className="analytics-heading">
          <div><h3>Ventas por {granularity === "day" ? "día" : granularity === "month" ? "mes" : "año"}</h3><span>Selecciona una barra para ver el detalle de ese periodo.</span></div>
          <b>{selectedBucket ? money(selectedBucket.details.grossSales) : money(metrics.totals.grossSales)}</b>
        </div>
        {metrics.trend.length ? (
          <div className="analytics-bars" aria-label="Ventas agrupadas por periodo">
            {metrics.trend.map((bucket) => (
              <button
                type="button"
                key={bucket.key}
                className={`analytics-bar ${selectedBucket?.key === bucket.key ? "selected" : ""}`}
                title={`${bucket.label}: ${money(bucket.details.grossSales)} en ventas`}
                aria-pressed={selectedBucket?.key === bucket.key}
                onClick={() => {
                  setSelectedPeriod(bucket.key);
                  if (granularity === "year") setSelectedYear(bucket.key);
                }}
              >
                <span className="analytics-bar-value">{money(bucket.details.grossSales)}</span>
                <span className="analytics-bar-track"><span style={{ height: `${Math.max(3, (bucket.details.grossSales / maxSales) * 100)}%` }} /></span>
                <span className="analytics-bar-label">{bucket.shortLabel}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="analytics-empty">Los pagos de servicios y refacciones aparecerán aquí al registrarse.</p>
        )}
      </section>
      <section className="panel analytics-panel dashboard-technicians">
        <div className="dashboard-section-heading"><div><h3>Ingreso por técnico</h3><p className="small">Neto: 90% del servicio más refacciones.</p></div><span>{current.technicians.length} técnicos</span></div>
        {current.technicians.slice(0, 3).map(renderTechnician)}
        {current.technicians.length > 3 && (
          <details className="dashboard-expand">
            <summary>Ver {current.technicians.length - 3} técnicos más</summary>
            <div className="dashboard-expanded-list">{current.technicians.slice(3).map(renderTechnician)}</div>
          </details>
        )}
      </section>
      </div>
      {metrics.undatedCount > 0 && <p className="analytics-note">{metrics.undatedCount} pagos sin fecha no aparecen en los periodos.</p>}
      <div className="dashboard-secondary-grid">
        <section className="panel analytics-panel">
          <div className="dashboard-section-heading"><div><h3>Servicios contratados</h3><p className="small">Pagos por servicio y técnico.</p></div><span>{current.serviceCount} pagos</span></div>
          {current.services.length ? current.services.slice(0, 4).map(renderService) : <p className="analytics-empty">Aún no hay servicios pagados.</p>}
          {current.services.length > 4 && (
            <details className="dashboard-expand">
              <summary>Ver {current.services.length - 4} servicios más</summary>
              <div className="dashboard-expanded-list">{current.services.slice(4).map(renderService)}</div>
            </details>
          )}
        </section>
        <section className="panel analytics-panel">
          <div className="dashboard-section-heading"><div><h3>Refacciones más vendidas</h3><p className="small">Unidades e ingresos; sin comisión.</p></div><span>{current.partsUnits} uds.</span></div>
          {current.parts.length ? current.parts.slice(0, 4).map(renderPart) : <p className="analytics-empty">Aún no hay refacciones vendidas.</p>}
          {current.parts.length > 4 && (
            <details className="dashboard-expand">
              <summary>Ver {current.parts.length - 4} refacciones más</summary>
              <div className="dashboard-expanded-list">{current.parts.slice(4).map(renderPart)}</div>
            </details>
          )}
        </section>
      </div>
      <details className="panel dashboard-recent">
        <summary><strong>Pagos recientes</strong><span>{recent.length} movimientos</span></summary>
        <div className="dashboard-recent-list">
          {recent.length === 0 && <p className="small">Todavía no hay pagos.</p>}
          {recent.map((payment) => (
            <div className="dashboard-recent-item" key={payment.id}>
              <div><b>{payment.concept}</b><div className="small">{demo.nameOf(payment.techId)} · {payment.paidAt ? new Date(payment.paidAt).toLocaleDateString("es-MX") : "Sin fecha"}</div></div>
              <b>{money(payment.total)}</b>
            </div>
          ))}
        </div>
      </details>
    </Shell>
  );
}

export function Validacion() {
  const demo = useDemo();
  const [reason, setReason] = useState("");
  const [flash, setFlash] = useState("");
  const queue = demo.state.applications.filter((a) => a.status !== "aprobada");
  const pending = queue.find((a) => a.status === "pendiente");
  const rejected = queue.filter((a) => a.status === "rechazada");
  return (
    <Shell path="/admin/validacion">
      <h1>Validación de técnicos</h1>
      <p className="lead">Aprobar cambia la cuenta a técnico. Rechazar pide un motivo y la persona sigue como cliente.</p>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Persona</th><th>Oficio</th><th>Solicitud</th><th>Estado</th></tr></thead>
          <tbody>
            {queue.map((a) => (
              <tr key={a.id}><td>{a.name}</td><td>{a.oficio}</td><td>{a.when}</td><td><span className={`pill ${a.status === "pendiente" ? "warn" : "bad"}`}>{a.status}</span></td></tr>
            ))}
            {queue.length === 0 && <tr><td colSpan={4}>No hay solicitudes por revisar.</td></tr>}
          </tbody>
        </table>
      </div>
      {pending && (
        <div className="panel" style={{ marginTop: 10 }}>
          <div className="kicker">Solicitud abierta</div>
          <h3>{pending.name} · {pending.oficio}</h3>
          <p className="small">Teléfono {pending.phone}. Zona: {pending.zone}. Punto de atención: {pending.place}. Servicios: {pending.services}.</p>
          {pending.idFile && <p className="small">Identificación: {pending.idFile}. Solo el administrador ve este dato.</p>}
          <div className="row" style={{ margin: "8px 0", flexWrap: "wrap" }}>
            <button className="btn slim" onClick={() => { demo.approveApplication(pending.id); setFlash(`${pending.name} ya es técnico.`); }}>Aprobar y pasar a técnico</button>
          </div>
          <div className="label">Motivo, obligatorio para rechazar</div>
          <input className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ejemplo: la identificación no se lee." />
          <button className="btn slim danger" onClick={() => setFlash(demo.rejectApplication(pending.id, reason) || `Se rechazó a ${pending.name}.`)}>Rechazar con este motivo</button>
          {flash && <div className="okbox" style={{ marginTop: 8 }}>{flash}</div>}
        </div>
      )}
      {rejected.map((app) => (
        <div className="panel" style={{ marginTop: 10 }} key={app.id}>
          <h3>{app.name} · {app.oficio} · Rechazada</h3>
          <p className="small">{app.services}. Motivo: {app.reason}{app.at ? ` · ${app.at}` : ""}</p>
        </div>
      ))}
    </Shell>
  );
}

const SERVICES = [
  ["Revisión de corto", "Electricidad", "$450", false],
  ["Reparación de fuga", "Plomería", "$420", true],
  ["Corte de pasto", "Jardín", "$300", true],
  ["Revisión de falla", "Mecánica", "$500", false],
];
const PARTS = [
  ["Foco LED 9W", "$45", "22"],
  ["Cinta de teflón", "$18", "40"],
  ["Llave de paso 1/2", "$89", "12"],
  ["Batería 12V", "$1,890", "3"],
];

export function Catalogo() {
  const demo = useDemo();
  const [blocked, setBlocked] = useState("");
  const [catName, setCatName] = useState("");
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: "", rubro: demo.state.categories[0] || "", price: "" });
  const [editing, setEditing] = useState(null);
  const [price, setPrice] = useState("");
  return (
    <Shell path="/admin/catalogo">
      <h1>Catálogo global</h1>
      <p className="lead">Lo que agregues o cambies se ve en la app de clientes y técnicos.</p>
      {blocked && <div className="err">{blocked}</div>}
      <div className="chips">
        {demo.state.categories.map((c) => <span className="chip" key={c}>{c}</span>)}
      </div>
      <div className="search">
        <input className="field" placeholder="Nueva categoría" value={catName} onChange={(e) => setCatName(e.target.value)} />
        <button className="btn slim" onClick={() => { demo.addCategory(catName); setCatName(""); }}>Agregar</button>
      </div>
      <div className="row"><h3 style={{ margin: "8px 0" }}>Servicios</h3><button className="btn slim" onClick={() => setAdding((v) => !v)}>{adding ? "Cerrar" : "Agregar"}</button></div>
      {adding && (
        <div className="panel" style={{ marginBottom: 8 }}>
          <input className="field" placeholder="Nombre" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <select className="field" value={draft.rubro} onChange={(e) => setDraft({ ...draft, rubro: e.target.value })}>
            {demo.state.categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <input className="field" placeholder="Precio" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} />
          <button className="btn slim" onClick={() => {
            const message = demo.addCatalog(draft);
            setBlocked(message);
            if (!message) { setDraft({ name: "", rubro: demo.state.categories[0] || "", price: "" }); setAdding(false); }
          }}>Guardar servicio</button>
        </div>
      )}
      <div className="table-wrap">
        <table>
          <thead><tr><th>Nombre</th><th>Rubro</th><th>Precio</th><th></th></tr></thead>
          <tbody>
            {demo.state.catalog.map((item) => (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td>{item.rubro}</td>
                <td>{editing === item.id ? <input className="field" value={price} onChange={(e) => setPrice(e.target.value)} /> : `$${item.price}`}</td>
                <td>
                  {editing === item.id ? (
                    <button className="link" onClick={() => { demo.updateCatalogPrice(item.id, price); setEditing(null); }}>Guardar</button>
                  ) : (
                    <button className="link" onClick={() => { setEditing(item.id); setPrice(String(item.price)); }}>Editar</button>
                  )}
                  {" · "}
                  <button className="link" onClick={() => setBlocked(demo.deleteCatalog(item.id))}>Eliminar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3 style={{ margin: "12px 0 8px" }}>Refacciones</h3>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Producto</th><th>Precio</th><th>Stock</th><th></th></tr></thead>
          <tbody>
            {demo.state.products.map((p) => (
              <tr key={p.id}>
                <td>
                  <div className="row" style={{ gap: 9, alignItems: "center" }}>
                    {productImages[p.id] && <img src={productImages[p.id]} alt={`Foto de ${p.name}`} style={{ width: 40, height: 40, borderRadius: 8, objectFit: "cover" }} />}
                    <span>{p.name}</span>
                  </div>
                </td>
                <td>${p.price}</td><td>{p.stock}</td>
                <td><button className="link" onClick={() => demo.deleteProduct(p.id)}>Eliminar</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}

function statusLabel(status) {
  const labels = {
    "por aceptar": "Por aceptar",
    aceptado: "Aceptado",
    "en camino": "En camino",
    "en proceso": "En proceso",
    terminado: "Terminado",
    pagado: "Pagado",
    cancelado: "Cancelado",
    esperando: "Esperando técnico",
  };
  return labels[status] || status;
}

function statusPill(status) {
  if (status === "pagado" || status === "aceptado") return "ok";
  if (status === "en camino" || status === "en proceso") return "info";
  if (status === "cancelado") return "mute";
  return "warn";
}

function money(value) {
  return `$${Number(value).toLocaleString("es-MX")}`;
}

export function CitasAdmin() {
  const demo = useDemo();
  return (
    <Shell path="/admin/citas">
      <h1>Citas</h1>
      <p className="lead">El estado avanza en orden. Esperando técnico y Cancelado son los otros dos estados del pedido.</p>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Cliente</th><th>Técnico</th><th>Servicio</th><th>Cuándo</th><th>Estado</th><th>Base</th></tr></thead>
          <tbody>
            {demo.state.orders.map((order) => (
              <tr key={order.id}>
                <td>{demo.nameOf(order.clientId)}</td>
                <td>{order.status === "esperando" || !order.techId ? "Esperando técnico" : demo.nameOf(order.techId)}</td>
                <td>{order.service}</td>
                <td>{order.when}</td>
                <td><span className={`pill ${statusPill(order.status)}`}>{statusLabel(order.status)}</span></td>
                <td>{money(order.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}

export function Usuarios() {
  const demo = useDemo();
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const clients = demo.state.users.filter((user) => user.role === "cliente");
  const techs = demo.state.techs.filter((tech) => !demo.state.hiddenTechs.includes(tech.id));
  const pending = demo.state.applications.filter((app) => app.status === "pendiente" && !techs.some((tech) => tech.id === app.userId));
  return (
    <Shell path="/admin/usuarios">
      <h1>Usuarios</h1>
      <p className="lead">Clientes y técnicos. Un técnico con pedidos activos no se elimina.</p>
      {error && <div className="err">{error}</div>}
      {ok && <div className="okbox">{ok}</div>}
      <h3>Clientes</h3>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Nombre</th><th>Correo</th><th>Pedidos</th></tr></thead>
          <tbody>
            {clients.map((user) => (
              <tr key={user.id}>
                <td>{user.name}</td>
                <td>{user.email}</td>
                <td>{demo.state.orders.filter((order) => order.clientId === user.id).length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3 style={{ marginTop: 12 }}>Técnicos</h3>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Nombre</th><th>Oficio</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            {techs.map((tech) => (
              <tr key={tech.id}>
                <td>{tech.name}</td>
                <td>{tech.oficio}</td>
                <td><span className="pill ok">Activo</span></td>
                <td>
                  <button className="link" onClick={() => {
                    const message = demo.deleteTech(tech.id);
                    setError(message);
                    setOk(message ? "" : `${tech.name} salió del listado.`);
                  }}>Eliminar</button>
                </td>
              </tr>
            ))}
            {pending.map((app) => (
              <tr key={app.id}>
                <td>{app.name}</td>
                <td>{app.oficio}</td>
                <td><span className="pill warn">Pendiente</span></td>
                <td></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">Un técnico con pedidos activos no se elimina. Una solicitud pendiente sigue apareciendo aquí hasta que se apruebe o se rechace.</p>
    </Shell>
  );
}

export function Pagos() {
  const demo = useDemo();
  const paid = demo.state.payments.filter((payment) => payment.status === "Pagado");
  const due = demo.state.payments.filter((payment) => payment.status !== "Pagado");
  const cobrado = paid.reduce((sum, payment) => sum + payment.total, 0);
  const comision = paid.reduce((sum, payment) => sum + payment.commission, 0);
  const porCobrar = due.reduce((sum, payment) => sum + payment.total, 0);
  return (
    <Shell path="/admin/pagos">
      <h1>Pagos</h1>
      <p className="lead">La comisión es 10% del servicio y $0 en refacciones. El número de tarjeta no se guarda.</p>
      <div className="kpis">
        <div className="kpi"><span>COBRADO</span><b>{money(cobrado)}</b><em>Servicios y refacciones</em></div>
        <div className="kpi"><span>COMISIÓN</span><b>{money(comision)}</b><em>10% solo de servicios</em></div>
        <div className="kpi"><span>POR COBRAR</span><b>{money(porCobrar)}</b><em>Terminado, sin confirmar pago</em></div>
        <div className="kpi"><span>MODO</span><b>Pruebas</b><em>Sin dinero real</em></div>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Pedido</th><th>Cliente</th><th>Concepto</th><th>Total</th><th>Comisión</th><th>Estado</th></tr></thead>
          <tbody>
            {demo.state.payments.map((payment) => (
              <tr key={payment.id}>
                <td>{payment.id}</td>
                <td>{demo.nameOf(payment.clientId)}</td>
                <td>{payment.concept}</td>
                <td>{money(payment.total)}</td>
                <td>{money(payment.commission)}</td>
                <td><span className={`pill ${payment.status === "Pagado" ? "ok" : "warn"}`}>{payment.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">Cobrado {money(cobrado)}. Comisión {money(comision)}. Por cobrar {money(porCobrar)}.</p>
    </Shell>
  );
}

export function Resenas() {
  const demo = useDemo();
  const [editing, setEditing] = useState(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const unpaid = demo.state.orders.filter((order) => order.status === "terminado" && !order.paid);
  return (
    <Shell path="/admin/resenas">
      <h1>Reseñas</h1>
      <p className="lead">Solo existen reseñas de un pedido pagado, hechas por quien contrató.</p>
      {unpaid.map((order) => <div className="err" key={order.id}>“{order.service}” de {demo.nameOf(order.clientId)} está terminado y todavía no está pagado, así que no puede tener reseña.</div>)}
      {error && <div className="err">{error}</div>}
      <div className="table-wrap">
        <table>
          <thead><tr><th>Pedido</th><th>Usuario</th><th>Técnico</th><th>Nota</th><th>Comentario</th><th></th></tr></thead>
          <tbody>
            {demo.state.reviews.map((review) => (
              <tr key={review.id}>
                <td>{review.paymentId || review.orderId} · pagado</td>
                <td>{demo.nameOf(review.clientId)}</td>
                <td>{demo.nameOf(review.techId)}</td>
                <td><Stars value={review.stars} /></td>
                <td>
                  {editing === review.id ? (
                    <input className="field" value={text} onChange={(e) => setText(e.target.value)} />
                  ) : review.text}
                </td>
                <td>
                  {editing === review.id ? (
                    <button className="link" onClick={() => {
                      const message = demo.editReview(review.id, text);
                      setError(message);
                      if (!message) setEditing(null);
                    }}>Guardar</button>
                  ) : (
                    <button className="link" onClick={() => { setEditing(review.id); setText(review.text); setError(""); }}>Editar</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">Una reseña solo la escribe quien contrató, después de pagar, y no se puede repetir. Desde aquí se corrige el comentario.</p>
    </Shell>
  );
}

export function Bitacora() {
  const demo = useDemo();
  const rows = demo.state.log.map((r) => [r.date, r.time, r.module, r.action, r.actor]);
  return (
    <Shell path="/admin/bitacora">
      <h1>Bitácora</h1>
      <p className="lead">Solo lectura. No hay editar ni borrar. Entran las aprobaciones, los rechazos, los cambios del catálogo y los intentos bloqueados.</p>
      <div className="okbox">Esta pantalla no permite modificar ni eliminar registros.</div>
      <div className="table-wrap" style={{ marginTop: 8 }}>
        <table>
          <thead><tr><th>Fecha</th><th>Hora</th><th>Administrador</th><th>Módulo</th><th>Acción</th></tr></thead>
          <tbody>
            {rows.map((r, index) => (
              <tr key={`${r[0]}-${r[1]}-${index}`}><td>{r[0]}</td><td>{r[1]}</td><td>{r[4] || "Administración"}</td><td>{r[2]}</td><td>{r[3]}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}

export function Datos() {
  const demo = useDemo();
  const [tab, setTab] = useState("Usuarios");
  const [saved, setSaved] = useState("");
  const [userId, setUserId] = useState(demo.state.users[0]?.id || "");
  const selected = demo.state.users.find((u) => u.id === userId) || demo.state.users[0];
  const [form, setForm] = useState({ name: selected?.name || "", email: selected?.email || "", phone: selected?.phone || "", role: selected?.role || "cliente" });
  const choose = (id) => {
    const user = demo.state.users.find((u) => u.id === id);
    setUserId(id);
    setSaved("");
    setForm({ name: user?.name || "", email: user?.email || "", phone: user?.phone || "", role: user?.role || "cliente" });
  };
  return (
    <Shell path="/admin/datos">
      <h1>Base de datos</h1>
      <p className="lead">Consulta y modifica usuarios, pedidos, pagos y reseñas.</p>
      <div className="chips">
        {["Usuarios", "Pedidos", "Pagos", "Reseñas"].map((t) => (
          <button key={t} className={tab === t ? "chip on" : "chip"} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>
      {tab === "Usuarios" && selected && (
        <div className="panel">
          <div className="label">Registro</div>
          <select className="field" value={selected.id} onChange={(e) => choose(e.target.value)}>
            {demo.state.users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
          </select>
          <div className="split">
            <div>
              <div className="label">Nombre</div>
              <input className="field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <div className="label">Correo</div>
              <input className="field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <div className="label">Teléfono</div>
              <input className="field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              <div className="label">Rol</div>
              <select className="field" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="cliente">cliente</option>
                <option value="tecnico">tecnico</option>
                <option value="admin">admin</option>
              </select>
            </div>
          </div>
          <button className="btn slim" onClick={() => { demo.saveUser(selected.id, form); setSaved(form.name); }}>Guardar cambios</button>
          {saved && <div className="okbox" style={{ marginTop: 8 }}>Se guardaron los datos de {saved}.</div>}
        </div>
      )}
      <div className="table-wrap" style={{ marginTop: 8 }}>
        <table>
          <thead><tr><th>Registro</th><th>Detalle</th></tr></thead>
          <tbody>
            {tab === "Pedidos" && demo.state.orders.map((o) => <tr key={o.id}><td>{o.service}</td><td>{demo.nameOf(o.clientId)} · {o.status} · ${o.price}</td></tr>)}
            {tab === "Pagos" && demo.state.payments.map((p) => <tr key={p.id}><td>{p.concept}</td><td>${p.total} · comisión ${p.commission} · {p.status}</td></tr>)}
            {tab === "Reseñas" && demo.state.reviews.map((r) => <tr key={r.id}><td>{demo.nameOf(r.clientId)}</td><td>{r.stars} estrellas · {r.text}</td></tr>)}
            {tab === "Usuarios" && demo.state.users.map((u) => <tr key={u.id}><td>{u.name}</td><td>{u.email} · {u.role}</td></tr>)}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
