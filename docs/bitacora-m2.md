# Bitácora M2 · Diseño de la API de pedidos

## Herramienta usada
Google Antigravity (en modo Planning, siguiendo las convenciones de [AGENTS.md](../AGENTS.md) y trabajando sobre [docs/api-pedidos.md](./api-pedidos.md)).

---

## Cadena de prompts

### Paso 1 · Modelo de datos
- **Prompt:**
  > Actuá como arquitecto de software backend para Feria Andina. Usando las reglas de `AGENTS.md`, diseñá el modelo de datos mínimo para cooperativas, productos y pedidos con sus relaciones (entidades, campos, tipos TypeScript estrictos sin `any` y diagrama ER en Mermaid). Restricciones: nombres del dominio en español, un pedido pertenece a una única cooperativa, solo lo necesario para el MVP (sin pagos ni envíos). Formato: sección Markdown lista para `docs/api-pedidos.md`.
- **Qué revisé:**
  - Que todas las entidades reflejaran la operación real de la cooperativa *Manos de la Quebrada* (catálogo con stock, pedidos con varios ítems y estados `recibido`, `preparado`, `entregado`).
  - Que no apareciera ningún campo fuera del MVP (como estado de pago, dirección de envío o cupones) ni tipos `any`.
  - Que un pedido no pudiera mezclar productos de dos cooperativas distintas.
- **Qué corregí y por qué:**
  - **Congelar `nombreProducto` y `precioUnitario` dentro de `ItemPedido`:** la primera versión solo referenciaba `productoId` y `cantidad`. Si una cooperativa cambia el precio de un poncho el mes siguiente, el total de los pedidos viejos y el reporte de ventas se alterarían retroactivamente. Guardar el precio y nombre del momento del pedido preserva la integridad histórica.
  - **Agregar `actualizadoEn` en `Pedido`:** necesario para registrar fecha y hora exacta de cada cambio de estado (`recibido → preparado → entregado`).

### Paso 2 · Contrato de endpoints
- **Prompt:**
  > Usando el modelo de datos aprobado en `docs/api-pedidos.md` (Sección 1) y `AGENTS.md`, proponé el contrato REST para la API de pedidos: crear un pedido (`POST`), consultarlo (`GET` lista y detalle por `id`) y cambiar su estado (`PATCH`). Para cada endpoint indicá método, ruta, rol autorizado, body de ejemplo, respuestas exitosas (`200`/`201`) y errores (`{ error: string }`). Restricciones: solo alcance del MVP, sin pagos ni envíos, respetando los campos exactos del Paso 1. Formato: tabla resumen y ejemplos JSON para agregar a `docs/api-pedidos.md`.
- **Qué revisé:**
  - Coherencia 1:1 entre los nombres de campos del contrato (`cooperativaId`, `productoId`, `precioUnitario`, `actualizadoEn`) y las interfaces de la Sección 1.
  - Que los códigos HTTP tuvieran sentido REST (`201` al crear, `200` con `[]` en lista vacía, `400` en datos inválidos, `409` en falta de stock).
  - Que el comprador no pudiera cambiar estados de pedidos.
- **Qué corregí y por qué:**
  - **Cambiar `403` por `404` cuando una cooperativa accede a un pedido ajeno:** la propuesta inicial sugería `403 Forbidden` si el pedido existía pero era de otra cooperativa. Lo corregí a `404 Not Found` (`"Pedido no encontrado"`) para no confirmar a terceros que ese `id` existe en el sistema (mitigación OWASP A01).
  - **Usar `PATCH /api/pedidos/:id/estado` en vez de `PUT /api/pedidos/:id`:** evita permitir sobrescribir ítems o totales de un pedido ya confirmado; solo habilita la transición controlada del estado.

### Paso 3 · Estructura en Express
- **Prompt:**
  > Tomando el modelo (Sección 1) y el contrato REST aprobados en `docs/api-pedidos.md` (Sección 2) junto con `AGENTS.md`, diseñá la estructura de carpetas y archivos de `/api` en Express + TypeScript estricto separando rutas, validaciones, controladores, servicios, middlewares, tipos, capa de datos y tests. Explicá qué hace y qué NO hace cada capa, con un diagrama de flujo en Mermaid. Restricciones: nombres en español, sin dependencias nuevas, sin escribir código de implementación todavía.
- **Qué revisé:**
  - Que las responsabilidades estuvieran realmente separadas (ninguna lógica de stock en el controlador ni `req`/`res` dentro del servicio).
  - Que el nombre de cada carpeta y archivo siguiera el idioma español del dominio (`rutas/`, `validaciones/`, `controladores/`, `servicios/`).
  - Que la capa de datos (`api/data/`) quedara desacoplada para permitir persistencia JSON en el MVP o SQL en el futuro sin reescribir servicios.
- **Qué corregí y por qué:**
  - **Unificar `app.ts` y `server.ts` separados:** aseguré explícitamente que `app.ts` exporte la instancia de Express sin abrir el puerto (`listen` queda solo en `server.ts`), indispensable para poder correr tests de integración con Supertest sin puertos colgados.
  - **Unificar nomenclatura en español:** reemplacé sugerencias en inglés (`routes/`, `controllers/`, `errorHandler.ts`) por `rutas/`, `controladores/` y `manejadorErrores.ts` para no contradecir `AGENTS.md`.

### Paso 4 · Validaciones y errores
- **Prompt:**
  > Con el contrato de la Sección 2 y la arquitectura de la Sección 3 de `docs/api-pedidos.md`, definí para cada endpoint qué se valida en la puerta (`validaciones/pedidos.validacion.ts` → `400`) y qué reglas de negocio y seguridad se verifican en `servicios/pedidos.servicio.ts` con su código HTTP exacto (`401`, `403`, `404`, `409`, `500`). Restricciones: contemplar stock insuficiente sin descuento parcial, transiciones inválidas de estado, ítems repetidos y manejo seguro de errores `500`. Formato: tablas Markdown para la Sección 4 de `docs/api-pedidos.md`.
- **Qué revisé:**
  - Que cada caso de error mencionado en el contrato (Sección 2) tuviera una regla clara y un código HTTP único, sin solapamientos.
  - Que un error de formato (`id=abc`, `cantidad=-2`, `items=[]`) siempre frenara en la puerta con `400` y nunca llegara a provocar un `500`.
  - Que ante un error inesperado `500` nunca se devolviera el `stack` ni `error.message` al cliente.
- **Qué corregí y por qué:**
  - **Agregar control de `productoId` duplicados y validación atómica de stock:** si un comprador envía el mismo producto repetido en dos líneas de `items` o pide dos productos donde el primero tiene stock y el segundo no, descontar en el primer recorrido dejaría el inventario inconsistente (OWASP A10). Se especificó validar todos los ítems antes de descontar y responder `409` sin modificar ningún registro.
  - **Bloquear saltos y repeticiones de estado:** se explicitó que tanto saltar de `recibido → entregado` como retroceder (`preparado → recibido`) o repetir el mismo estado responden `400`.

---

## Una decisión que tomó el equipo (y no la IA)

Definimos **tres reglas de producto y seguridad que la IA no eligió por sí sola** y que ajustamos explícitamente durante la cadena:
1. **Aislamiento silencioso (`404` en lugar de `403`)** cuando una cooperativa intenta consultar o modificar un pedido que pertenece a otra cooperativa, priorizando privacidad de datos frente a mensajes demasiado informativos.
2. **Congelar `precioUnitario` y restringir cada pedido a una sola cooperativa:** evita complejidad de carritos multi-cooperativa fuera del MVP y protege la exactitud histórica de las ventas.
3. **Mantener fuera del MVP pagos en línea, envíos y notificaciones**, dejando el diseño acotado y ejecutable de punta a punta en el plazo del proyecto.

---

## Qué skill usaría más y por qué

La skill que más usaría en el día a día es **[`nuevo-endpoint`](../.agents/skills/nuevo-endpoint/SKILL.md)**, porque estandariza la parte donde más errores se acumulan en un equipo (validación en la puerta, códigos HTTP `400`/`404`/`409`/`500`, aislamiento por `cooperativaId` y tests con Supertest usando ejemplos *few-shot* del propio repo). Como segunda opción inmediata, **[`debug-error`](../.agents/skills/debug-error/SKILL.md)** obliga a reproducir cada bug con un test antes de tocar código, evitando "parches a ciegas".

### Reflexión
- **Qué parte del prompt cambió más la calidad:** las **restricciones explícitas** y los **ejemplos few-shot**; sin ellos la IA tendía a inventar funcionalidades fuera del MVP (pagos/envíos) o devolver códigos HTTP inconsistentes (`403` vs `404`).
- **Paso donde apareció el error más importante:** en el **Paso 1** (faltaba congelar `precioUnitario` en el ítem) y en el **Paso 4** (riesgo de descuento parcial de stock ante fallo en un segundo ítem).
- **Prompt recomendado para alguien que empieza:** `debug-error`, porque enseña la disciplina fundamental de diagnosticar con stack trace, reproducir con un test y recién después aplicar el fix mínimo.
