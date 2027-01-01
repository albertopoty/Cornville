# Cornville

Juego de granja en 3D con vista isométrica y estilo voxel. Cada semana real es una estación (cambia los lunes a las 06:00 UTC). Hay 32 cultivos de 1 a 4 estrellas: empiezas eligiendo uno entre dos y en cada nivel par eliges otro, hasta tener 16. Los ★ se siembran todo el año y los demás solo en su estación; los más raros tardan hasta 4 horas. El mercado vende cada semana una cantidad limitada de los cultivos de temporada y no compra cosechas: lo que recoges es para los pedidos. Siembras, les echas abono para que crezcan más rápido, cosechas y entregas los pedidos de los vecinos en el mercado.

Se juega en horizontal, en el móvil o en el PC, con el dedo o con el ratón.

## Cómo jugar

- **Campo:** elige una semilla abajo y toca las parcelas. Desliza para sembrar o cosechar varias seguidas.
- **Abono:** cómpralo en la tienda del mercado y toca una planta que esté creciendo: crece el doble de rápido.
- **Granja:** muestra tu inventario y tus estadísticas.
- **Mercado:** entrega pedidos, compra lo que no cultivas, y compra abono o mejoras.

La partida se guarda en el dispositivo y los cultivos siguen creciendo aunque cierres el juego.

## Descargar el APK (Android)

Cada vez que se sube un cambio a `main`, GitHub Actions compila el APK automáticamente:

1. Entra en **Releases** (a la derecha en la página del repositorio).
2. Descarga `Cornville.apk` del build más reciente.
3. Ábrelo en el móvil. Android te pedirá permitir la instalación desde esa fuente la primera vez.

Es un APK de depuración (firmado con la clave de pruebas), válido para instalar directamente pero no para subir a Google Play.

## Estructura

- `www/index.html`: todo el juego (HTML, CSS y JavaScript).
- `www/three.min.js`: motor 3D (three.js r128), incluido para que funcione sin conexión.
- `capacitor.config.json`: configuración de la app Android (Capacitor).
- `assets/icon-only.png`: icono de la app.
- `.github/workflows/android.yml`: compila y publica el APK.

## Compilar en tu ordenador (opcional)

Necesitas Node 24, JDK 21 y Android Studio.

```
npm install
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```

Para probar la versión web, abre `www/index.html` con un servidor local, por ejemplo `npx serve www`.

## Google Play

- `.github/workflows/play.yml` compila `Cornville.aab` firmado (se lanza a mano en Actions). Necesita los secretos `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` y `ANDROID_KEY_PASSWORD`.
- Política de privacidad: `www/privacidad.html`. Borrado de cuenta: `www/borrar-cuenta.html` (botón «Borrar mi cuenta» en el perfil, `deleteAccount` en `firebase/backend.js`).

## Servidor (Firebase)

- Cuentas con Google, partidas en la nube y mercado de jugadores: Firebase Authentication + Firestore, plan gratuito, sin Cloud Functions.
- `firebase/backend.js` es el código; se empaqueta en `www/backend.js` con `npm run backend` (hazlo tras cada cambio).
- Amigos: cada jugador tiene un código (`codes`), las amistades se piden y se aceptan (`friends`) y los amigos ven una copia de la granja sin monedas ni inventario (`farms`). La visita abre el propio juego en un iframe en modo invitado (`GUEST` en `www/index.html`).
- `www/firebase-config.js` y `android-src/google-services.json` son la configuración pública del proyecto, sacada de la consola de Firebase.
- `firestore.rules` y `firestore.indexes.json` protegen y ordenan los datos: `npx firebase-tools deploy --only firestore --project ID`.
- `firebase/exportar.sql` y `firebase/migrar.mjs` copian los datos de Supabase una vez, conservando el id de cada jugador.
