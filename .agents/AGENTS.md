# 🤖 Reglas del Proyecto y Guía para Agentes

Este archivo define las pautas de diseño, restricciones arquitectónicas y reglas de desarrollo para el espacio de trabajo **v0-abacus-learning-system**.

---

## 🏗️ Restricciones Arquitectónicas

1. **Estado Único de la Aplicación**:
   - Todo el estado del instrumento (ábaco Soroban o binario) debe vivir de forma centralizada en el componente `SorobanApp` dentro de `app/page.tsx`.
   - Los componentes `Abacus` y `BinaryAbacus` deben ser **componentes controlados** (no deben manejar estado local para representar los beads o bits, solo reportar cambios vía callbacks).

2. **Prohibido Guardar Estado Derivado**:
   - **Regla de oro**: Cualquier valor que pueda ser calculado a partir del estado base (por ejemplo, el número decimal actual, la representación binaria, etc.) **NO** debe guardarse en un `useState`.
   - Calcúlalo dinámicamente en el cuerpo del render.

3. **Inmutabilidad estricta**:
   - Nunca modifiques el estado directo de arrays/objetos. Usa la sintaxis de propagación (`spread operator`) para crear copias del estado antes de mutarlas:
     ```typescript
     const newStates = [...columnStates]
     newStates[index] = newValue
     setColumnStates(newStates)
     ```

4. **Prevención de Hydration Mismatch (SSR)**:
   - Dado que Next.js renderiza en el servidor y leemos configuraciones (como el tema activo) desde `localStorage`, siempre usa un flag `mounted` en un `useEffect` para diferir lecturas del lado del cliente y evitar discrepancias de HTML entre servidor y cliente:
     ```typescript
     const [mounted, setMounted] = useState(false)
     useEffect(() => { setMounted(true) }, [])
     ```

---

## 🎨 Pautas de Diseño y Estilizado (Tailwind CSS v4)

1. **Paleta de Colores Dinámica**:
   - Todos los colores del ábaco y de la interfaz deben definirse mediante variables CSS custom (`--soroban-*`) en `app/globals.css`.
   - No uses clases de colores de Tailwind fijos para el ábaco (como `bg-amber-600`); utiliza variables semánticas adaptables a los temas como `bg-soroban-bead-1` o `bg-soroban-frame`.

2. **Estética Premium**:
   - Utiliza degradados sutiles, micro-animaciones (como `.animate-shake` en caso de error o acierto) y transiciones fluidas en las interacciones de los beads.
   - El diseño debe verse limpio, moderno y responsivo tanto en dispositivos móviles (modo horizontal recomendado) como en escritorio.

---

## 🧪 Flujo de Validación

1. **Antes de finalizar cualquier cambio**:
   - Asegúrate de ejecutar `pnpm run build` para comprobar que no existan errores de compilación de TypeScript o del App Router de Next.js.
