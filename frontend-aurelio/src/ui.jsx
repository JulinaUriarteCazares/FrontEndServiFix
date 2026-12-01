import { useNavigate } from "react-router-dom";
import { useDemo } from "./demo";

const ICONS = {
  home: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z" />
    </svg>
  ),
  bag: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M6 8h12l-1 12H7L6 8Z" />
      <path d="M9 8V7a3 3 0 0 1 6 0v1" />
    </svg>
  ),
  cal: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M8 3v4M16 3v4M4 10h16" />
    </svg>
  ),
  user: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="8" r="3" />
      <path d="M5 19c1.4-3 3.8-4.5 7-4.5S17.6 16 19 19" />
    </svg>
  ),
  pay: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v8M9.5 9.5c.6-.8 1.4-1.3 2.5-1.3 1.6 0 2.4.8 2.4 1.8S14 12.6 12 12.6 9.6 13.4 9.6 14.4 10.4 16.2 12 16.2c1.1 0 1.9-.5 2.5-1.2" />
    </svg>
  ),
  box: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3 20 7.5 12 12 4 7.5 12 3Z" />
      <path d="M20 7.5V16.5L12 21 4 16.5V7.5" />
    </svg>
  ),
};

function AccountBox({ tech }) {
  const demo = useDemo();
  const nav = useNavigate();
  const person = tech ? demo.myTech || demo.me : demo.me;
  const name = person?.name || "Cuenta";
  const initials = person?.initials || name.slice(0, 2).toUpperCase();
  return (
    <div className="account-box">
      <div className="avatar sm">{initials}</div>
      <div>
        <b>{name}</b>
        <div className="brand-sub">{tech ? "Técnico" : "Cliente"}</div>
      </div>
      <button className="link" onClick={() => { demo.logout(); nav("/app/entrar"); }}>Salir</button>
    </div>
  );
}

const USER_TABS = [
  ["inicio", "Inicio", "/app", "home"],
  ["tienda", "Tienda", "/app/tienda", "bag"],
  ["citas", "Citas", "/app/citas", "cal"],
  ["perfil", "Perfil", "/app/perfil", "user"],
];

const TECH_TABS = [
  ["pedidos", "Pedidos", "/tecnico", "box"],
  ["agenda", "Agenda", "/tecnico/agenda", "cal"],
  ["publicar", "Publicar", "/tecnico/publicar", "bag"],
  ["ganancias", "Ganancias", "/tecnico/ganancias", "pay"],
  ["perfil", "Perfil", "/tecnico/perfil", "user"],
];

function Tabs({ items, active, five }) {
  const nav = useNavigate();
  return (
    <div className={five ? "tabbar five" : "tabbar"}>
      {items.map(([id, label, to, icon]) => (
        <button key={id} className={active === id ? "tab on" : "tab"} onClick={() => nav(to)}>
          {ICONS[icon]}
          {label}
        </button>
      ))}
    </div>
  );
}

function inPhone() {
  return window.parent !== window;
}

function PhonePreview({ children }) {
  if (inPhone()) return children;
  return (
    <div className="relative grid min-h-screen grid-cols-[minmax(240px,430px)_auto] items-center justify-center gap-[clamp(40px,8vw,130px)] overflow-hidden bg-gradient-to-br from-[#eef4f1] via-[#f7faf8] to-[#dcebe6] px-9 py-[18px] max-[900px]:grid-cols-1 max-[900px]:gap-0 max-[600px]:block max-[600px]:min-h-dvh max-[600px]:bg-[#f4f7f6] max-[600px]:p-0">
      <div className="relative z-10 w-[min(430px,100%)] max-[900px]:hidden">
        <div className="mb-8 grid size-12 place-items-center rounded-[17px] border-[5px] border-servifix-orange/20 bg-gradient-to-br from-servifix-green to-emerald-500 text-[19px] font-black text-white shadow-xl shadow-servifix-dark/20">S</div>
        <span className="text-[11px] font-extrabold tracking-[0.13em] text-servifix-orange">SERVIFIX · SERVICIOS LOCALES</span>
        <h1 className="my-3.5 max-w-[430px] text-[clamp(36px,4vw,56px)] leading-[0.99] font-black tracking-[-0.055em] text-servifix-dark">Tu próxima solución, a unos toques.</h1>
        <p className="max-w-[370px] text-base leading-relaxed text-[#5f706d]">Encuentra especialistas, agenda servicios y consigue refacciones en un solo lugar.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <span className="rounded-full border border-servifix-green/15 bg-white/80 px-3 py-2 text-xs font-bold text-servifix-dark shadow-sm">Plomería</span>
          <span className="rounded-full border border-servifix-green/15 bg-white/80 px-3 py-2 text-xs font-bold text-servifix-dark shadow-sm">Electricidad</span>
          <span className="rounded-full border border-servifix-green/15 bg-white/80 px-3 py-2 text-xs font-bold text-servifix-dark shadow-sm">Reparaciones</span>
        </div>
        <div className="mt-[58px] flex items-center gap-2 text-xs text-[#758581]">Diseñado para tu día a día <span className="text-lg text-servifix-orange">✦</span></div>
      </div>
      <div className="pointer-events-none absolute -right-[120px] -bottom-[180px] size-[450px] rounded-full border border-servifix-green/10 shadow-[0_0_0_42px_rgba(15,92,86,0.025),0_0_0_84px_rgba(15,92,86,0.02)]" />
      <div className="relative z-10 aspect-[418/872] w-[min(418px,calc((100dvh-36px)*0.4798))] rounded-[54px] border border-[#424a47] bg-gradient-to-br from-[#424946] via-[#0c0e0d] to-[#393f3c] p-[14px] shadow-[0_34px_90px_rgba(10,35,31,0.28),inset_0_0_0_2px_#070908] max-[600px]:h-dvh max-[600px]:min-h-dvh max-[600px]:w-full max-[600px]:aspect-auto max-[600px]:rounded-none max-[600px]:border-0 max-[600px]:bg-[#f4f7f6] max-[600px]:p-0 max-[600px]:shadow-none">
        <div className="relative h-full w-full overflow-hidden rounded-[40px] bg-[#f4f7f6] before:absolute before:top-2 before:left-1/2 before:z-[6] before:h-[22px] before:w-[92px] before:-translate-x-1/2 before:rounded-full before:bg-[#0c0e0d] before:content-[''] max-[600px]:rounded-none max-[600px]:before:hidden">{children}</div>
      </div>
    </div>
  );
}

function AppShell({ role, tab, tabs, bare, children }) {
  const tech = role === "tech";
  const mobile = inPhone();
  if (bare) {
    return <PhonePreview><div className="bare-page"><div className="bare-card">{children}</div></div></PhonePreview>;
  }
  if (mobile) {
    return (
      <div className="app-shell app-shell-mobile">
        <div className="app-column">
          <header className="app-header">
            <div className="brand brand-light">
              <div className="mark">S</div>
              <div>
                ServiFix
                <div className="brand-sub">{tech ? "Técnico" : "Cliente"}</div>
              </div>
            </div>
            <AccountBox tech={tech} />
          </header>
          <main className="content">{children}</main>
          {tab && <Tabs items={tabs} active={tab} five={tech} />}
        </div>
      </div>
    );
  }
  return (
    <PhonePreview>
      <div className="app-shell app-shell-mobile">
        <div className="app-column">
          <header className="app-header">
            <div className="brand brand-light">
              <div className="mark">S</div>
              <div>
                ServiFix
                <div className="brand-sub">{tech ? "Técnico" : "Cliente"}</div>
              </div>
            </div>
            <AccountBox tech={tech} />
          </header>
          <main className="content">{children}</main>
          {tab && <Tabs items={tabs} active={tab} five={tech} />}
        </div>
      </div>
    </PhonePreview>
  );
}

export function Phone({ tab, bare, children }) {
  return (
    <AppShell role="user" tab={tab} tabs={USER_TABS} bare={bare}>
      {children}
    </AppShell>
  );
}

export function TechPhone({ tab, bare, children }) {
  return (
    <AppShell role="tech" tab={tab} tabs={TECH_TABS} bare={bare}>
      {children}
    </AppShell>
  );
}

export function Back({ to, label }) {
  const nav = useNavigate();
  return (
    <div className="head">
      <button className="back" onClick={() => nav(to)} aria-label="Volver">
        ‹
      </button>
      {label && <b>{label}</b>}
    </div>
  );
}

export function Stars({ value = 5 }) {
  const full = Math.round(value);
  return <span className="star">{"★".repeat(full)}{"☆".repeat(5 - full)}</span>;
}

export function Steps({ items }) {
  return items.map((item, i) => (
    <div className="step" key={item.title}>
      <div className="rail">
        <div className={`ball ${item.state || ""}`} />
        {i < items.length - 1 && <div className="line" />}
      </div>
      <div>
        <b>{item.title}</b>
        {item.detail && <div className="small">{item.detail}</div>}
      </div>
    </div>
  ));
}

const ADMIN_NAV = [
  ["/admin", "Dashboard"],
  ["/admin/validacion", "Validación"],
  ["/admin/catalogo", "Catálogo"],
  ["/admin/citas", "Citas"],
  ["/admin/usuarios", "Usuarios"],
  ["/admin/pagos", "Pagos"],
  ["/admin/resenas", "Reseñas"],
  ["/admin/bitacora", "Bitácora"],
  ["/admin/datos", "Base de datos"],
];

export function AdminShell({ active, children }) {
  const nav = useNavigate();
  const demo = useDemo();
  const name = demo.me?.name || "Administrador";
  const initials = name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className="admin">
      <aside className="side">
        <div className="brand">
          <div className="mark">S</div>
          <div>
            ServiFix
            <div style={{ fontWeight: 600, fontSize: 11, color: "#b7cdc9" }}>Administración</div>
          </div>
        </div>
        {ADMIN_NAV.map(([to, label]) => (
          <button key={to} className={active === to ? "navitem on" : "navitem"} onClick={() => nav(to)}>
            {label}
          </button>
        ))}
      </aside>
      <div className="admin-main">
        <div className="topbar">
          <div className="whoami">
            <div className="sq" style={{ width: 34, height: 34, borderRadius: 12, fontSize: 13 }}>
              {initials}
            </div>
            <div>
              {name}
              <small>Administrador</small>
            </div>
          </div>
          <button className="link" onClick={() => { demo.logout(); nav("/admin/entrar"); }}>Salir</button>
        </div>
        <div className="canvas">{children}</div>
      </div>
    </div>
  );
}
