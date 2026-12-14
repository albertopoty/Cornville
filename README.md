# Cornville

Juego de granja en 3D con vista isométrica y estilo voxel. Cada semana real es una estación (primavera, verano, otoño e invierno) y solo se siembra lo de temporada. Hay 32 cultivos de 1 a 4 estrellas; por cada estación y rareza eliges 1 de 2, así que cada granja tiene 16 y lo demás se compra en el mercado, que vende cada semana los cultivos de la estación con un límite por rareza. Siembras, les echas abono para que crezcan más rápido, cosechas y entregas los pedidos de los vecinos en el mercado.

Se juega en horizontal, en el móvil o en el PC, con el dedo o con el ratón.

## Cómo jugar

- **Campo:** elige una semilla abajo y toca las parcelas. Desliza para sembrar o cosechar varias seguidas.
- **Abono:** cómpralo en la tienda del mercado y toca una planta que esté creciendo: crece el doble de rápido.
- **Granja:** muestra tu inventario y tus estadísticas.
- **Mercado:** entrega pedidos, compra lo que no cultivas, vende lo que te sobra y compra abono o mejoras.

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
