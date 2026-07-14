# 📚 Guía de Estudio — Abacus Learning System

> Proyecto: `v0-abacus-learning-system` · Stack: Next.js 16 · React 19 · TypeScript · Tailwind CSS v4

---

## 🗺️ Vista General en 30 segundos

Es una **Single Page Application (SPA) completamente client-side** — sin backend, sin base de datos, sin autenticación. Todo el estado vive en memoria de React.

Tiene **dos instrumentos**:
- 🟤 **Soroban** — ábaco japonés base-10, hasta 9,999
- 🔵 **Binario** — 8 bits, hasta 255

Y **dos modos de uso**:
- 📖 **Explore** — exploración libre
- ⚡ **Training** — desafíos cronometrados con estadísticas

---

## 🏗️ Estructura de Archivos

```
app/
  layout.tsx      → Shell raíz de Next.js (fuentes, metadata, Analytics)
  page.tsx        → TODA la aplicación vive aquí (componente SorobanApp)
  globals.css     → Variables CSS de temas + estilos base

components/
  abacus.tsx            → Ábaco Soroban interactivo
  binary-abacus.tsx     → Ábaco binario interactivo
  training-mode.tsx     → Motor de desafíos + estadísticas
  number-display.tsx    → Vista de número decimal (solo lectura)
  binary-number-display.tsx → Vista de número binario (solo lectura)
  soroban-theme-provider.tsx → Context de tema custom
  theme-switcher.tsx    → UI para cambiar tema
  info-panel.tsx        → Tarjeta de referencia estática
  landscape-prompt.tsx  → Aviso de orientación en móvil

lib/
  utils.ts        → Solo `cn()` (helper de clases de Tailwind)

hooks/
  use-mobile.ts   → Detecta si es pantalla móvil
  use-toast.ts    → Sistema de notificaciones
```

---

## 🧠 Modelo de Estado Central

Todo el estado importante vive en `SorobanApp` dentro de [`page.tsx`](file:///Users/luis/Dev/v0-abacus-learning-system/app/page.tsx).

```typescript
// ── Estado del instrumento ──────────────────────────────────────
const [columnStates, setColumnStates] = useState<SorobanState[]>(...)
// SorobanState = { heaven: boolean, earth: number /* 0–4 */ }
// 4 columnas → miles, centenas, decenas, unidades

const [binaryBits, setBinaryBits] = useState<BinaryState>(...)
// BinaryState = boolean[]  (8 elementos; índice 0 = bit más significativo = 2^7)

// ── Modo activo ─────────────────────────────────────────────────
const [isBinaryMode, setIsBinaryMode] = useState(false)
const [mode, setMode] = useState<"explore" | "training">("explore")
```

### ⚠️ Regla clave: los valores derivados NO se guardan en estado

```typescript
// ✅ Correcto — se recalcula en cada render
const currentNumber = calculateTotal(columnStates)

// ❌ Incorrecto — crearía duplicación y posibles bugs de sincronización
const [currentNumber, setCurrentNumber] = useState(0)
```

> **Por qué importa:** Si guardas tanto el estado fuente como el derivado, tienes que mantenerlos sincronizados manualmente. React prefiere una sola fuente de verdad.

---

## 🔢 Las Matemáticas del Soroban

```
Valor de columna = (heaven ? 5 : 0) + earth
                 = 0 a 9  (con 1 bead cielo + 4 beads tierra)

Total = col[0]×1000 + col[1]×100 + col[2]×10 + col[3]×1
```

```typescript
function getColumnValue(state: SorobanState): number {
  return (state.heaven ? 5 : 0) + state.earth
}

function calculateTotal(states: SorobanState[]): number {
  const multipliers = [1000, 100, 10, 1]
  return states.reduce((total, state, index) =>
    total + getColumnValue(state) * multipliers[index], 0)
}
```

**Conversión inversa** (número → estado de ábaco, usada por Training Mode):
```typescript
function numberToSorobanStates(num: number): SorobanState[] {
  const digits = [
    Math.floor(num / 1000) % 10,
    Math.floor(num / 100) % 10,
    Math.floor(num / 10) % 10,
    num % 10,
  ]
  return digits.map(digit => ({
    heaven: digit >= 5,
    earth: digit >= 5 ? digit - 5 : digit,
  }))
}
```

---

## 🔢 Las Matemáticas del Binario

```
bits = [true, false, false, true, false, false, false, false]
     = [  1,    0,    0,    1,   0,   0,   0,   0  ]
     = 2^7 + 2^4 = 128 + 16 = 144
```

```typescript
// índice 0 = bit más significativo (MSB = 2^7)
const currentBinaryNumber = binaryBits.reduce((acc, bit, index) => {
  const power = binaryBits.length - 1 - index  // 7, 6, 5, ... 0
  return acc + (bit ? Math.pow(2, power) : 0)
}, 0)
```

---

## ↕️ Flujo de Datos — Soroban

```
Usuario hace clic en un bead
        │
        ▼
Abacus.handleEarthClick(columnIndex, beadIndex)
  → lógica de toggle contiguo
  → llama onColumnChange(columnIndex, newState)  ← prop callback
        │
        ▼
SorobanApp.handleColumnChange
  → setColumnStates([...newStates])
        │
        ▼
React re-renderiza SorobanApp
  → calculateTotal() se recalcula
  → <NumberDisplay number={currentNumber} /> se actualiza
```

### Lógica de Toggle de Beads de Tierra

No es un toggle simple — activa/desactiva una **cadena contigua**:

```typescript
const handleEarthClick = (columnIndex: number, beadIndex: number) => {
  const current = columnStates[columnIndex]

  if (beadIndex < current.earth) {
    // Click en bead activo → desactivar hasta esa posición
    onColumnChange(columnIndex, { ...current, earth: beadIndex })
  } else {
    // Click en bead inactivo → activar hasta esa posición (inclusive)
    onColumnChange(columnIndex, { ...current, earth: beadIndex + 1 })
  }
}
```

> Esto imita el comportamiento físico del ábaco: los beads se mueven en grupo hacia la barra divisora.

---

## ↕️ Flujo de Datos — Binario

Más simple — cada bit es independiente:

```typescript
// En SorobanApp
const handleBitToggle = (bitIndex: number) => {
  const newBits = [...binaryBits]     // inmutabilidad — nuevo array
  newBits[bitIndex] = !newBits[bitIndex]
  setBinaryBits(newBits)
}
```

```
Usuario hace clic en un bit
        │
        ▼
BinaryAbacus → onBitToggle(bitIndex)
        │
        ▼ ,v x5                                 
    /. xzz.handleBitToggle → setBinaryBits
        │
        ▼
currentBinaryNumber se recalcula → <BinaryNumberDisplay> se actualiza
```

---

## ⚡ Training Mode — Motor de Desafíos

[`TrainingMode`](file:///Users/luis/Dev/v0-abacus-learning-system/components/training-mode.tsx) es el componente más complejo. Tiene su **propio estado local** pero observa el ábaco desde afuera via props.

### Estado interno de TrainingMode

```typescript
const [isActive, setIsActive]           // ¿sesión iniciada?
const [isPaused, setIsPaused]           // ¿timer pausado?
const [targetNumber, setTargetNumber]   // número objetivo del desafío
const [startingNumber, setStartingNumber] // para modo suma: el primer sumando
const [elapsedTime, setElapsedTime]     // ms transcurridos
const [showFeedback, setShowFeedback]   // "correct" | "incorrect" | null
const [stats, setStats]                 // estadísticas de la sesión
```

### Cómo detecta la respuesta correcta (el patrón más interesante)

```typescript
// Se dispara automáticamente cada vez que el usuario mueve un bead
useEffect(() => {
  if (!isActive || isPaused || targetNumber === null || showFeedback) return

  const expectedResult = challengeType === "addition" && startingNumber !== null
    ? startingNumber + targetNumber
    : targetNumber

  if (currentNumber === expectedResult) {
    handleCorrectAnswer()  // ¡sin botón de submit!
  }
}, [currentNumber, targetNumber, isActive, isPaused, showFeedback, ...])
```

> **Patrón clave:** `currentNumber` viene del padre como prop. `TrainingMode` no necesita saber cómo funciona el ábaco — solo observa el número resultante.

### Timer con `useRef`

```typescript
const timerRef = useRef<NodeJS.Timeout | null>(null)
const startTimeRef = useRef<number | null>(null)

useEffect(() => {
  if (isActive && !isPaused && targetNumber !== null) {
    startTimeRef.current = Date.now() - elapsedTime  // corregir por tiempo ya transcurrido
    timerRef.current = setInterval(() => {
      setElapsedTime(Date.now() - startTimeRef.current!)
    }, 10)  // actualiza cada 10ms para centésimas de segundo
  } else {
    clearInterval(timerRef.current!)
  }

  return () => clearInterval(timerRef.current!)
}, [isActive, isPaused, targetNumber])
```

> **¿Por qué `useRef` y no `useState` para `startTimeRef`?**
> Porque `setInterval` cierra sobre el valor inicial de la variable. Si usaras `useState`, la closure del intervalo siempre vería el valor inicial. `useRef` te da una referencia mutable que persiste entre renders sin causar re-renders.

### Generación de desafíos

```typescript
// Modo "Representar número"
const newTarget = Math.floor(Math.random() * maxNumber) + 1
onNewChallenge(newTarget)  // padre resetea el ábaco a cero

// Modo "Suma" (solo Soroban)
const start  = random(1, maxNumber/2)
const addend = random(1, min(maxNumber - start, maxNumber/3))
onNewChallenge(start + addend, start)
// El padre recibe (objetivo_total, número_inicial)
// → presetea el ábaco al número inicial
// → el usuario tiene que sumar el addend
```

---

## 🎨 Sistema de Temas — Dos Capas

### Capa 1: Claro / Oscuro
- Manejado por `next-themes`
- Tailwind genera clases `dark:` automáticamente
- Controlado por `ThemeSwitcher`

### Capa 2: Tema del instrumento (custom)
- `SorobanThemeProvider` → React Context
- Tres temas: `"classic-wood"` | `"minimal-light"` | `"dark-focus"`
- Mecanismo: aplica una clase CSS a `<html>` → `theme-classic-wood`
- Todos los colores son **CSS custom properties** (`--soroban-bead-1`, `--soroban-frame`, etc.)
- **Persiste en `localStorage`**

```typescript
// En SorobanThemeProvider
const [mounted, setMounted] = useState(false)

// Solo en cliente — evita hydration mismatch
useEffect(() => {
  setMounted(true)
  const stored = localStorage.getItem("soroban-theme")
  if (stored) setTheme(stored as SorobanTheme)
}, [])

useEffect(() => {
  if (!mounted) return
  document.documentElement.classList.remove("theme-classic-wood", ...)
  document.documentElement.classList.add(`theme-${theme}`)
  localStorage.setItem("soroban-theme", theme)
}, [theme, mounted])
```

> **¿Por qué el flag `mounted`?**
> Next.js pre-renderiza en el servidor (SSR). El servidor no tiene `localStorage`. Si intentas leerlo en el primer render, el HTML del servidor y el del cliente no coinciden → **hydration mismatch** → bugs. El flag `mounted` asegura que la lectura de localStorage ocurra **solo después de montar en el cliente**.

---

## 🗺️ Mapa de Responsabilidades por Componente

| Componente | ¿Tiene estado propio? | Responsabilidad |
|---|:---:|---|
| `SorobanApp` | ✅ | Dueño central de estado, enrutamiento de modos |
| `SorobanThemeProvider` | ✅ | Context de tema + persistencia |
| `TrainingMode` | ✅ | Motor de desafíos, timer, estadísticas |
| `Abacus` | ❌ | Renderiza 4 columnas soroban; traduce clicks a callbacks |
| `BinaryAbacus` | ❌ | Renderiza 8 bits; pasa toggles hacia arriba |
| `NumberDisplay` | ❌ | Muestra número + desglose por posición |
| `BinaryNumberDisplay` | ❌ | Muestra número en binario con anotaciones de potencia |
| `ThemeSwitcher` | ❌ | Lee/escribe `SorobanThemeContext` |
| `InfoPanel` | ❌ | Tarjeta de referencia estática |
| `LandscapePrompt` | ❌ | Aviso de orientación móvil |

---

## 🔑 Patrones de React Usados

### 1. Lifting State Up (Estado Elevado)
El estado del ábaco vive en el padre (`SorobanApp`) aunque los componentes hijos (`Abacus`, `TrainingMode`) lo necesiten. Los hijos comunican cambios hacia arriba via **callbacks**.

### 2. Controlled Components
`Abacus` y `BinaryAbacus` no tienen estado propio — reciben su valor via props y reportan cambios via callbacks. Son completamente controlados por el padre.

### 3. Derived State / Computed Values
`currentNumber` y `currentBinaryNumber` se recalculan en cada render a partir del estado fuente, en lugar de ser estado separado.

### 4. useCallback para estabilidad de referencias
```typescript
const handleNewChallenge = useCallback((target: number, startingNumber?: number) => {
  // ...
}, [isBinaryMode])  // solo se recrea si isBinaryMode cambia
```
Necesario porque `handleNewChallenge` es una dependencia del `useEffect` de generación de desafíos en `TrainingMode`. Sin `useCallback`, re-crearía infinitamente.

### 5. useRef para valores mutables sin re-render
Usado para el timer (`startTimeRef`, `timerRef`) — valores que necesitan persistir entre renders pero cuyo cambio **no debe disparar un re-render**.

---

## ❓ Preguntas de Entrevista — Con Respuestas

**P: ¿Por qué guardas el estado del ábaco en el componente raíz en lugar de en `Abacus`?**

> R: Porque `TrainingMode` necesita leer el valor actual del ábaco para detectar si el usuario llegó a la respuesta correcta. Si el estado viviera en `Abacus`, tendríamos que "subir" información del hijo al padre, lo cual en React se hace elevando el estado. Al tenerlo en el padre, tanto `TrainingMode` como `Abacus` reciben lo que necesitan por props.

---

**P: ¿Por qué usas `useRef` para el timer en lugar de `useState`?**

> R: `setInterval` captura (cierra sobre) los valores de las variables en el momento en que se crea. Si usara `useState` para `startTime`, la callback del intervalo siempre vería el valor inicial (closure stale). `useRef` da una referencia mutable compartida — cuando la mutas con `.current = ...`, la próxima ejecución del callback ve el valor actualizado. Además, mutar `.current` no dispara un re-render, lo cual es el comportamiento correcto para un timer.

---

**P: ¿Cómo funciona el sistema de temas?**

> R: Hay dos capas. La primera es `next-themes` que maneja claro/oscuro via la clase `dark` en `<html>`. La segunda es un `SorobanThemeProvider` custom que aplica una clase como `theme-classic-wood` al elemento raíz. Todos los colores del ábaco son CSS custom properties definidas bajo esas clases en `globals.css`. Cambiar de tema es simplemente swapear la clase en `<html>` — sin re-renderizar el árbol de React.

---

**P: ¿Por qué hay un flag `mounted` en el ThemeProvider?**

> R: Para evitar hydration mismatches en Next.js. El servidor no tiene acceso a `localStorage`, por lo que el HTML pre-renderizado no tiene el tema guardado del usuario. Si intentamos leer `localStorage` durante el render inicial, el HTML del servidor y el del cliente no coinciden, lo cual causa warnings o bugs de hidratación. El flag `mounted` asegura que esa lectura solo ocurra después de montar en el cliente.

---

**P: ¿Cómo detecta Training Mode que el usuario llegó a la respuesta correcta?**

> R: Con un `useEffect` que observa `currentNumber` (el valor actual del ábaco, pasado como prop). Cada vez que el usuario mueve un bead, el estado cambia, el padre recalcula `currentNumber`, lo pasa como prop a `TrainingMode`, y el `useEffect` se dispara. Si `currentNumber === expectedResult`, se llama `handleCorrectAnswer()` automáticamente. No hay botón de "verificar".

---

**P: ¿Cómo manejan la inmutabilidad del estado?**

> R: Los arrays de estado nunca se mutan directamente. Siempre se crea un nuevo array con spread:
> ```typescript
> const newStates = [...columnStates]   // nuevo array
> newStates[columnIndex] = state        // mutar la copia
> setColumnStates(newStates)            // nuevo array → React detecta el cambio
> ```
> Si mutaras el array original, React no detectaría el cambio (misma referencia) y no re-renderizaría.

---

## 📐 Diagrama Mental — Árbol de Componentes

```
SorobanThemeProvider  (Context: theme, setTheme)
└── SorobanApp  ← "dueño" de columnStates, binaryBits, isBinaryMode, mode
    │
    ├── Header
    │   └── ThemeSwitcher  (consume SorobanThemeContext)
    │
    └── Tabs (Explore | Training)
        │
        ├── [Explore Tab]
        │   ├── NumberDisplay(number=currentNumber)         ← solo lectura
        │   ├── Abacus(columnStates, onColumnChange=...)    ← input controlado
        │   └── InfoPanel                                   ← estático
        │
        └── [Training Tab]
            ├── TrainingMode(currentNumber, onNewChallenge, onReset)
            │   └── estado local: targetNumber, elapsedTime, stats...
            ├── NumberDisplay(number=currentNumber)
            └── Abacus(columnStates, onColumnChange=...)
```

---

## 🚀 Stack de Dependencias — Lo que Importa

| Paquete | Para qué sirve |
|---|---|
| `next@16` | Framework — App Router, SSR, optimización de imágenes |
| `react@19` | UI library — concurrent features |
| `@radix-ui/*` | Primitivas de UI accesibles sin estilos (base de shadcn) |
| `tailwindcss@4` | CSS utility-first — generación en tiempo de compilación |
| `class-variance-authority` | Variantes de estilos tipadas (usado en shadcn components) |
| `clsx` + `tailwind-merge` | Combinar clases condicionalmente sin conflictos |
| `lucide-react` | Iconos SVG como componentes React |
| `next-themes` | Manejo de dark mode con SSR support |
| `@vercel/analytics` | Analytics de producción (solo en `NODE_ENV === production`) |
