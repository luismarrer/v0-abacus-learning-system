# Guía de estudio — Soroban Studio

> Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Vitest

## Vista general

Soroban Studio es una aplicación educativa client-side, sin cuentas ni backend propio. El despliegue de producción incluye telemetría agregada de páginas mediante Vercel Analytics; los valores del ábaco, respuestas, preferencias e historial de práctica no se envían desde la aplicación. Incluye dos instrumentos controlados:

- un soroban decimal de nueve varillas, con valores de 0 a 999,999,999;
- un ábaco binario de ocho bits, con valores de 0 a 255.

La interfaz ofrece cuatro modos: exploración libre, tutorial guiado, entrenamiento cronometrado y progreso. Las preferencias y el historial se guardan exclusivamente en `localStorage`.

## Estructura relevante

```text
app/
  page.tsx                    estado raíz, modos y atajos
  globals.css                 geometría responsive y temas
  manifest.ts                metadata de instalación
components/
  abacus.tsx                  soroban controlado y Pointer Events
  binary-abacus.tsx           instrumento binario controlado
  abacus-workspace.tsx        lectura + instrumento compartidos
  tutorial-mode.tsx           currículo y validación por movimiento
  training-mode.tsx           retos, tiempo y sesiones
  sensory-provider.tsx        sonido/háptica y preferencias
  stats-dashboard.tsx         métricas, gráficas y exportación
  service-worker-registration.tsx registro PWA en producción
lib/
  abacus-math.ts              conversiones decimal/binario
  soroban-operations.ts       movimientos atómicos y técnicas
  soroban-challenges.ts       generador de práctica
  session-history.ts          validación y persistencia local
public/
  sw.js                       shell offline y caché de assets Next
```

Los tests viven junto al módulo: `*.test.ts` y `*.test.tsx`.

## Modelo de estado

`SorobanApp`, en `app/page.tsx`, conserva la única fuente de verdad:

```ts
type SorobanState = {
  heaven: boolean
  earth: number // entero de 0 a 4
}

const [columnStates, setColumnStates] = useState<SorobanState[]>(...)
const [binaryBits, setBinaryBits] = useState<boolean[]>(...)
```

`Abacus` y `BinaryAbacus` reciben su estado y notifican acciones mediante callbacks. No guardan una copia del valor. Los totales se derivan durante cada render:

```ts
const currentNumber = calculateTotal(columnStates)
const currentBinaryNumber = calculateBinaryTotal(binaryBits)
```

Esta arquitectura permite que tutorial, entrenamiento y lectura observen exactamente el mismo instrumento.

## Matemática del soroban

Cada varilla representa un dígito decimal:

```text
dígito = (heaven ? 5 : 0) + earth
total  = Σ dígito[i] × 10^(cantidad - 1 - i)
```

La representación es canónica: los dígitos 0–4 usan solo cuentas earth; los dígitos 5–9 usan heaven más 0–4 earth. `numberToSorobanStates` realiza la conversión inversa y rechaza enteros fuera del rango.

El binario aplica la misma idea con potencias de dos. El índice 0 vale `2⁷` y el índice 7 vale `2⁰`.

## Movimientos físicos y concurrencia

Un movimiento semántico registra varilla, deck, dirección, cantidad y transición de dígito:

```ts
interface SorobanMove {
  actionId?: number
  columnIndex: number
  deck: "heaven" | "earth"
  direction: "toward" | "away"
  beadCount: number
  fromDigit: number
  toDigit: number
}
```

`applySorobanMove` aplica el destino absoluto del deck sobre el estado más reciente. Esto evita que dos dedos en varillas distintas —o dos gestos rápidos en una misma varilla— se sobrescriban o acumulen deltas obsoletos. `actionId` identifica movimientos que pertenecen al mismo gesto físico.

Las cuentas usan Pointer Events con captura por `pointerId`. El cuerpo sigue al dedo solo dentro de su recorrido físico; cuando una cuenta empuja un grupo conectado, todo el grupo acompaña el preview sin solaparse. El valor se confirma al soltar. Un desplazamiento corto no se interpreta como tap, y el click sintético posterior a un drag se suprime.

Dos punteros activos en la misma varilla comparten `actionId`, por lo que el sistema diferencia una pinza auténtica de dos taps separados. Los requisitos técnicos también pueden exigir orden parcial: al retirar seis o intercambiar de alto a bajo, las cuentas earth se apartan antes de retirar heaven; al intercambiar de bajo a alto, heaven llega primero y luego se apartan las earth. En el método inicial del currículo, una suma con acarreo corrige primero la varilla actual y después añade diez; una resta con préstamo retira diez antes de añadir el complemento.

## Currículo y técnicas

El tutorial progresa por:

1. cuentas earth;
2. heaven y pinza coordinada;
3. valor posicional;
4. suma y resta directas;
5. amigos de cinco;
6. amigos de diez;
7. complementos combinados;
8. carry y borrow;
9. comparación binaria.

Los pasos técnicos no aceptan únicamente el número final. `getTechniqueProgress` comprueba intercambios, simultaneidad, orden físico y, en tutoriales y retos, rechaza movimientos extra aunque el resultado final coincida. El entrenamiento ofrece foco aislado para movimientos directos, complementos de cinco, de diez y combinados, además de práctica mixta. `Retry` o `R` repone el inicio del reto actual sin sustituirlo; `Skip` genera uno nuevo. Los atajos de dígito se desactivan fuera de Explore.

## Responsive y accesibilidad

En tablet, las nueve varillas permanecen disponibles y sus dimensiones físicas combinan píxeles con unidades `cqi`, sin duplicar cuentas y recorridos cuando el texto crece al 200%. Si el ancho no alcanza, el instrumento conserva todas las varillas mediante scroll horizontal interno con objetivos táctiles de al menos 44 px; nunca se ocultan dígitos activos. Los perfiles portrait y landscape compactan paneles según el espacio vertical, encadenan correctamente el scroll y respetan safe areas.

El modo de foco del instrumento oculta navegación, lectura digital, guías y referencia para convertir la superficie de la tablet en un ábaco casi a pantalla completa. Conserva sonido, háptica, borrado y un control de salida; Escape también lo cierra.

El instrumento usa un patrón de foco móvil: Tab entra en una varilla y Left/Right cambia de varilla sin obligar a recorrer 45 cuentas. Up opera heaven, Down añade earth y `S` retira earth. `P` ejecuta la pinza accesible para 6; mientras se mantiene pulsada, hasta tres Down adicionales extienden el mismo gesto a 7–9. Las teclas numéricas configuran la varilla enfocada solo en Explore. Los retos nuevos se anuncian y reciben foco al iniciar; progressbars y controles tienen nombres accesibles. Hay soporte para movimiento reducido, colores forzados, contraste AA y áreas táctiles amplias.

El audio usa un único `AudioContext` compartido, compresor y paneo por varilla. Se intenta reanudar al volver del fondo; si el navegador no expone vibración, el control háptico se muestra deshabilitado en lugar de prometer una función inexistente.

## Persistencia

`session-history.ts` valida cada sesión con Zod antes de leerla. Se conservan como máximo 100 registros. Un fallo de almacenamiento no rompe la aplicación: las funciones de lectura, escritura y borrado devuelven resultados seguros.

El panel de progreso calcula precisión y tiempos ponderados, grafica sesiones con Recharts 3, exporta JSON y exige confirmación accesible antes de borrar el historial.

En producción se registra `public/sw.js`. Durante la instalación precachea la shell y descubre en el HTML los chunks `/_next/static/` necesarios. La navegación usa network-first; tras recibir HTML correcto, reconcilia los hashes de assets en segundo plano y elimina chunks estáticos obsoletos. Si la red falla o responde con un 5xx, usa primero la navegación cacheada y luego la shell `/`. Los assets versionados usan cache-first. Un fallo de cuota o de reconciliación no descarta una respuesta de red válida.

## Validación

```bash
pnpm exec vitest run
pnpm lint
pnpm exec tsc --noEmit
pnpm build
```

Las pruebas cubren conversiones y límites, las cuatro técnicas, simultaneidad y orden, preview de grupos, taps/drags/multitouch, teclado, responsive, contraste, ciclo de entrenamiento, audio, PWA, persistencia y auditorías semánticas con axe.

## Principios para extender el proyecto

- Mantén `Abacus` y `BinaryAbacus` controlados.
- Añade cálculos puros en `lib/` y tests enfocados junto al archivo.
- Modela un gesto como movimiento semántico; no escribas estado desde cierres obsoletos.
- Deriva valores en render en vez de duplicarlos en estado.
- Usa variables `--soroban-*` para colores y container queries para geometría.
- Valida en touch real cuando cambies Pointer Events, audio o breakpoints de iPad.
