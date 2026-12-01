import { Navigate, Route, Routes } from "react-router-dom";
import { useDemo } from "./demo";
import {
  Acceso,
  Bitacora,
  Catalogo,
  CitasAdmin,
  Dashboard,
  Datos,
  Pagos,
  Resenas,
  Usuarios,
  Validacion,
} from "./screens/AdminScreens";

function AdminOnly({ children }) {
  const demo = useDemo();
  if (!demo.me || demo.me.role !== "admin") return <Navigate to="/admin/entrar" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/admin/entrar" replace />} />
      <Route path="/admin/entrar" element={<Acceso />} />
      <Route path="/admin" element={<AdminOnly><Dashboard /></AdminOnly>} />
      <Route path="/admin/validacion" element={<AdminOnly><Validacion /></AdminOnly>} />
      <Route path="/admin/catalogo" element={<AdminOnly><Catalogo /></AdminOnly>} />
      <Route path="/admin/citas" element={<AdminOnly><CitasAdmin /></AdminOnly>} />
      <Route path="/admin/usuarios" element={<AdminOnly><Usuarios /></AdminOnly>} />
      <Route path="/admin/pagos" element={<AdminOnly><Pagos /></AdminOnly>} />
      <Route path="/admin/resenas" element={<AdminOnly><Resenas /></AdminOnly>} />
      <Route path="/admin/bitacora" element={<AdminOnly><Bitacora /></AdminOnly>} />
      <Route path="/admin/datos" element={<AdminOnly><Datos /></AdminOnly>} />
      <Route path="*" element={<Navigate to="/admin/entrar" replace />} />
    </Routes>
  );
}
