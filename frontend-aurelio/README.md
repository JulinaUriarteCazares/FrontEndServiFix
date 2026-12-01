# ServiFix

ServiFix tiene dos aplicaciones separadas: el panel administrativo web y la app nativa móvil para clientes y técnicos. Conservan los colores de marca verde oscuro, turquesa y naranja. Los datos son de demostración y se guardan localmente; no hay servidor ni sincronización entre dispositivos.

## Requisitos

- Node.js y npm.
- Expo Go en el teléfono para probar la app móvil.

## Iniciar el panel administrativo web

Desde PowerShell, abre la carpeta del proyecto y ejecuta:

```powershell
cd C:\Users\zzjur\OneDrive\Escritorio\Front-End\frontend-aurelio
npm install
npm run dev
```

Abre la dirección que indique Vite, normalmente `http://localhost:5173`. La web es únicamente para administración y abre el acceso del panel en `/admin/entrar`. Las rutas de cliente y técnico se usan en la app Expo.

Cuenta demo administrativa: `prueba@gmail.com` · contraseña: `12345678`.

Para comprobar una compilación web:

```powershell
npm run build
```

## Iniciar la app móvil Expo

Abre una segunda terminal. Instala las dependencias móviles la primera vez y arranca Expo:

```powershell
cd C:\Users\zzjur\OneDrive\Escritorio\Front-End\frontend-aurelio\mobile
npm install
npm start
```

Escanea el QR con Expo Go (Android) o con la cámara del teléfono (iPhone). El teléfono y la computadora deben estar en la misma red Wi-Fi. Si no conecta, detén Expo con `Ctrl+C` y usa:

```powershell
npx expo start --tunnel
```

Para iniciar un emulador Android con Android Studio:

```powershell
npm run android
```

En cada terminal, `Ctrl+C` detiene el servidor correspondiente.

ServiFix opera únicamente en San Luis Río Colorado, Sonora (código municipal `26055`). Al registrarse en Expo se elige cliente o técnico; la ubicación queda fijada a la zona de servicio. Técnicos y refacciones se filtran por los códigos de estado y municipio. Los datos demo incluyen una cuenta cliente `prueba@gmail.com` y una cuenta técnico `pruebat@gmail.com`; ambas usan la contraseña `12345678`. La cuenta cliente también abre el panel administrativo web.

Para ejecutar las pruebas unitarias de validaciones y estados de citas:

```powershell
cd C:\Users\zzjur\OneDrive\Escritorio\Front-End\frontend-aurelio\mobile
npm test
```

Las métricas y la generación de reportes PDF se prueban desde la raíz del proyecto:

```powershell
node --test src/dashboard-metrics.test.js src/dashboard-pdf.test.js
```

## Flujos de demostración

- **Cliente móvil:** ver los primeros dos servicios de cada técnico y abrir **Ver más servicios** para consultar y elegir los demás; revisar perfiles con trabajos y reseñas; solicitar citas con precio y fecha/hora; confirmar la cita después de que el técnico la acepte o cancelarla. Al terminar el servicio, puede confirmar el pago de demostración: se registra el 10% de comisión ServiFix y el 90% neto del técnico, y este recibe una notificación local. También puede comprar refacciones en un carrito de un solo técnico. Solo se puede calificar un servicio contratado y completado, una vez.
- **Técnico móvil:** publicar servicios con precio, duración y modalidad (a domicilio o en taller); revisar agenda y solicitudes, actualizar estados y publicar refacciones con una foto elegida desde la galería.
- **Administración web:** revisar solicitudes, catálogo, citas, usuarios, pagos, reseñas y bitácora. El dashboard muestra la semana completa (lunes a domingo), los doce meses del año y los totales anuales, incluidos los periodos sin ventas en $0. Se puede elegir la fecha/año, abrir un día o mes y descargar el reporte visible en PDF. También muestra ingresos netos por técnico, servicios contratados y refacciones vendidas. La comisión ServiFix es del 10% de servicios pagados; las refacciones no generan comisión.

Para probar la publicación, inicia sesión en Expo como técnico con `pruebat@gmail.com` / `12345678`. En **Servicios**, agrega el nombre, precio, duración y modalidad para publicar una oferta en tu perfil. En **Inventario**, captura los datos de la refacción y usa **Agregar foto** antes de publicarla; la imagen se copia al almacenamiento local de la app y se conserva al reiniciarla. Los datos de web se guardan en `localStorage` y los de Expo en `AsyncStorage`; no se sincronizan entre sí ni entre dispositivos mientras el prototipo no tenga backend.

### Probar solicitudes y notificaciones en Expo

1. Inicia sesión como cliente con `prueba@gmail.com` / `12345678`.
2. Busca al **Técnico de prueba**, selecciona **Instalación de contacto** ($280 MXN), captura una fecha futura (`AAAA-MM-DD`), hora (`HH:MM`) y dirección, y envía la solicitud.
3. La cita queda como **Esperando confirmación**. Cierra sesión e inicia como técnico con `pruebat@gmail.com` / `12345678`; abre la campana o la agenda para ver la solicitud y su precio.
4. El técnico acepta la solicitud o propone otro horario. Vuelve a iniciar como cliente: si el técnico aceptó, confirma o cancela la cita; si propuso otro horario, acéptalo o cancela. El técnico recibe una notificación local de la decisión.

Las notificaciones son locales dentro de la app y se guardan en AsyncStorage para probar los dos roles en el mismo dispositivo; no son notificaciones push ni se sincronizan entre teléfonos. Los pagos y compras también son simulados, no realizan cargos reales. Web y Expo conservan sus datos por separado (`localStorage` y `AsyncStorage`), así que los pagos móviles aún no aparecen en el dashboard web; para compartir métricas entre dispositivos se necesita conectar un backend.

## Organización

- `src/App.jsx`: rutas exclusivamente administrativas para la web.
- `src/screens/AdminScreens.jsx`: pantallas del panel administrativo.
- `src/data/db.json`: datos iniciales compartidos de demostración.
- `src/demo.jsx`: operaciones y persistencia local del panel web.
- `mobile/App.js`: experiencia móvil nativa de cliente y técnico.
- `mobile/metro.config.js`: configuración Metro para compartir la semilla `src/data/db.json`.
- `src/data/region.js`: área de servicio única de San Luis Río Colorado y su validación.

Las fotos demo se guardan en `mobile/assets/products/` y no necesitan conexión para mostrarse. Son imágenes centradas en el producto: [foco LED](https://www.pexels.com/photo/isolated-led-light-bulb-on-white-background-29744511/) (Pexels), [cinta PTFE](https://commons.wikimedia.org/wiki/File:PTFE_Rolls.png) (Kees08), [válvula de bola](https://commons.wikimedia.org/wiki/File:Ball_Valve.jpg) (Bitjungle), ambas bajo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), y [batería automotriz de 12 V](https://commons.wikimedia.org/wiki/File:Starterbatterie.jpg) (Thomas Wydra, dominio público). Las imágenes CC BY-SA se optimizaron para la app y conservan su atribución. Los productos nuevos sin una foto específica muestran un icono de categoría para no presentar una imagen que no corresponda.

Los datos y las contraseñas de demostración no deben usarse en producción. Para conectar un backend, reemplaza las operaciones locales por una API segura y traslada allí autenticación, permisos y pagos.
