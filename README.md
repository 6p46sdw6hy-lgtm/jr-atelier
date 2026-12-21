# JG Atelier

Sitio estático en español para encargar relojes a medida. No hay pasarela de pago: el pedido se envía por WhatsApp, por correo o copiando el resumen.

## Contacto

Los datos viven en `src/config.js`:

- WhatsApp: `34601008790`
- Teléfono visible: `+34 601 008 790`
- Correo: `jesusgonalereal@gmail.com`
- Precio: siempre `Precio a consultar`

Si más adelante quieres recibir el formulario en un servicio externo, rellena `formEndpoint`. Si queda vacío, la web solo abre WhatsApp o el correo.

## Desarrollo

```bash
npm install
npm run dev
```

La compilación queda en `dist/`:

```bash
npm run build
npm run preview
```

`vite.config.js` usa `base: "./"` para que las rutas funcionen en GitHub Pages, también cuando el sitio no está en la raíz del dominio.

## Catálogo

Las fotos originales están en `assets-src/`. Para volver a recortar cajas, esferas, agujas y modelos:

```bash
python3 scripts/process_assets.py
```

El script escribe las miniaturas en `public/media/` y regenera `src/catalog.js`.

## Publicación

El flujo `.github/workflows/deploy.yml` construye el sitio y lo publica en GitHub Pages al hacer push a `main`. En el repositorio, activa Pages con origen GitHub Actions.
