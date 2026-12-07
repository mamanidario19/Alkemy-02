# Diseño de la API de Pedidos · Feria Andina

Documento de diseño incremental elaborado mediante una cadena de 4 prompts revisados paso a paso (ver trazabilidad y decisiones en [bitacora-m2.md](./bitacora-m2.md)), alineado a [AGENTS.md](../AGENTS.md) y acotado estrictamente al MVP (sin pagos en línea, envíos ni notificaciones).

---

## 1. Modelo de datos (Paso 1)

### Reglas de dominio
- Un **pedido pertenece a una única cooperativa** (`cooperativaId`): no se mezclan productos de distintas cooperativas en el mismo pedido.
- Cada **ítem del pedido** congela `nombreProducto` y `precioUnitario` al momento de la compra para que futuros cambios de precio en el catálogo no alteren el historial ni el panel de ventas.
- Los estados permitidos del pedido siguen una única secuencia válida: `recibido` → `preparado` → `entregado`.
- Cada cambio de estado actualiza la marca temporal `actualizadoEn` (ISO-8601 UTC).
- El stock de un producto nunca puede ser negativo (`stock >= 0`).

### Diagrama de entidades y relaciones

```mermaid
erDiagram
    COOPERATIVA ||--o{ PRODUCTO : "publica"
    COOPERATIVA ||--o{ PEDIDO : "recibe"
    PEDIDO ||--|{ ITEM_PEDIDO : "contiene"
    PRODUCTO ||--o{ ITEM_PEDIDO : "referenciado en"

    COOPERATIVA {
        int id PK
        string nombre
        string localidad
    }

    PRODUCTO {
        int id PK
        int cooperativaId FK
        string nombre
        string categoria
        number precio
        int stock
        boolean activo
    }

    PEDIDO {
        int id PK
        int cooperativaId FK
        int compradorId
        string estado "recibido | preparado | entregado"
        number total
        string creadoEn
        string actualizadoEn
    }

    ITEM_PEDIDO {
        int productoId FK
        string nombreProducto
        int cantidad
        number precioUnitario
    }
```

### Tipos TypeScript estrictos del modelo (`api/src/types/pedidos.types.ts`)

```ts
export type EstadoPedido = 'recibido' | 'preparado' | 'entregado';

export interface Cooperativa {
  id: number;
  nombre: string;
  localidad: string;
}

export interface Producto {
  id: number;
  cooperativaId: number;
  nombre: string;
  categoria: string;
  precio: number;
  stock: number;
  activo: boolean;
}

export interface ItemPedido {
  productoId: number;
  nombreProducto: string;
  cantidad: number;
  precioUnitario: number;
}

export interface Pedido {
  id: number;
  cooperativaId: number;
  compradorId: number;
  estado: EstadoPedido;
  items: ItemPedido[];
  total: number;
  creadoEn: string;
  actualizadoEn: string;
}

export interface ErrorRespuesta {
  error: string;
}
```

---

## 2. Contrato de endpoints REST (Paso 2)

Basado directamente en el modelo aprobado en la **Sección 1**. Todas las rutas viven bajo el prefijo `/api` y devuelven respuestas en formato JSON. Los errores siguen el formato único `{ "error": string }`.

### Tabla resumen del contrato

| Método y ruta | Rol autorizado | Body / Parámetros | Respuesta exitosa | Errores posibles |
|---|---|---|---|---|
| `POST /api/pedidos` | `comprador` | `{ cooperativaId, items: [{ productoId, cantidad }] }` | `201` con el `Pedido` creado en estado `recibido` | `400`, `401`, `403`, `404`, `409`, `500` |
| `GET /api/pedidos` | `cooperativa` o `comprador` | Query opcional `?estado=recibido\|preparado\|entregado` | `200` con `Pedido[]` (`[]` si no hay pedidos) | `400`, `401`, `500` |
| `GET /api/pedidos/:id` | `cooperativa` (dueña) o `comprador` (creador) | Path param `id` (entero positivo) | `200` con el `Pedido` | `400`, `401`, `404`, `500` |
| `PATCH /api/pedidos/:id/estado` | `cooperativa` (solo dueña del pedido) | Path param `id` + Body `{ estado: "preparado" \| "entregado" }` | `200` con el `Pedido` actualizado (`actualizadoEn` renovado) | `400`, `401`, `403`, `404`, `500` |

### Detalle de ejemplos por endpoint

#### `POST /api/pedidos` — Armar y confirmar un pedido
- **Request:**
  ```json
  {
    "cooperativaId": 1,
    "items": [
      { "productoId": 1, "cantidad": 2 },
      { "productoId": 2, "cantidad": 1 }
    ]
  }
  ```
- **Respuesta `201 Created`:**
  ```json
  {
    "id": 4,
    "cooperativaId": 1,
    "compradorId": 3,
    "estado": "recibido",
    "items": [
      {
        "productoId": 1,
        "nombreProducto": "Poncho de llama tejido a mano",
        "cantidad": 2,
        "precioUnitario": 45000
      },
      {
        "productoId": 2,
        "nombreProducto": "Quinua orgánica 1 kg",
        "cantidad": 1,
        "precioUnitario": 6500
      }
    ],
    "total": 96500,
    "creadoEn": "2026-12-07T13:00:00.000Z",
    "actualizadoEn": "2026-12-07T13:00:00.000Z"
  }
  ```
- **Error `409 Conflict` (stock insuficiente, sin crear el pedido ni descontar stock):**
  ```json
  { "error": "Sin stock suficiente para el producto 1" }
  ```

#### `GET /api/pedidos/:id` — Consultar un pedido
- **Respuesta `200 OK`:** objeto `Pedido` con el mismo esquema anterior.
- **Error `404 Not Found`:** si el pedido no existe o pertenece a otra cooperativa / otro comprador:
  ```json
  { "error": "Pedido no encontrado" }
  ```

#### `PATCH /api/pedidos/:id/estado` — Avanzar estado del pedido
- **Request:**
  ```json
  { "estado": "preparado" }
  ```
- **Respuesta `200 OK`:** objeto `Pedido` con el nuevo `estado` y `actualizadoEn` actualizado.
- **Error `400 Bad Request` (transición inválida, ej. `recibido → entregado` o retroceso):**
  ```json
  { "error": "Transición de estado inválida: de recibido solo puede pasar a preparado" }
  ```
- **Error `404 Not Found` (no existe o es de otra cooperativa):**
  ```json
  { "error": "Pedido no encontrado" }
  ```

---

## 3. Estructura de carpetas en Express (Paso 3)

Diseñada a partir del modelo (**Sección 1**) y el contrato (**Sección 2**), respetando la separación de responsabilidades y nombres en español definidos en [AGENTS.md](../AGENTS.md):

```text
api/
├── data/
│   ├── feria.seed.json              # Datos semilla para desarrollo y demo
│   └── repositorioJson.ts           # Capa desacoplada de acceso a datos (lectura/escritura atómica)
├── src/
│   ├── app.ts                       # Configura Express, middlewares globales y monta rutas
│   ├── server.ts                    # Lee process.env.PORT y levanta el servidor HTTP
│   ├── types/
│   │   └── pedidos.types.ts         # Interfaces estrictas (Cooperativa, Producto, Pedido, ItemPedido)
│   ├── middlewares/
│   │   ├── autenticacion.ts         # Identifica usuario autenticado (rol y cooperativaId)
│   │   └── manejadorErrores.ts      # Captura ErrorHttp (4xx) y devuelve 500 genérico sin stack
│   ├── rutas/
│   │   └── pedidos.rutas.ts         # Define POST /pedidos, GET /pedidos, GET /pedidos/:id, PATCH /pedidos/:id/estado
│   ├── validaciones/
│   │   └── pedidos.validacion.ts    # Valida parámetros de ruta, query y body en la puerta (400)
│   ├── controladores/
│   │   └── pedidos.controlador.ts   # Orquesta req/res, invoca servicios y delega errores con next(err)
│   └── servicios/
│       └── pedidos.servicio.ts      # Reglas de negocio: stock atómico, total, aislamiento y transiciones
└── tests/
    └── pedidos.test.ts              # Tests de integración con Vitest + Supertest (caso feliz y bordes)
```

### Flujo de responsabilidades por capa

```mermaid
flowchart LR
    A["Cliente HTTP"] --> B["rutas/pedidos.rutas.ts"]
    B --> C["middlewares/autenticacion.ts"]
    C --> D["validaciones/pedidos.validacion.ts"]
    D --> E["controladores/pedidos.controlador.ts"]
    E --> F["servicios/pedidos.servicio.ts"]
    F --> G["data/repositorioJson.ts"]
    E -- "next(err)" --> H["middlewares/manejadorErrores.ts"]
```

| Capa | Qué hace | Qué NO hace |
|---|---|---|
| `rutas/` | Registra métodos HTTP, paths y middlewares | No contiene lógica de negocio ni acceso a datos |
| `validaciones/` | Valida formato, tipos y rangos en la puerta (`400`) | No consulta ni modifica stock ni pedidos |
| `controladores/` | Extrae datos validados, llama al servicio y formatea el status HTTP | No calcula totales ni valida transiciones de estado |
| `servicios/` | Aplica reglas de negocio (stock atómico, pertenencia por cooperativa, transición de estados) | No conoce `req` ni `res` de Express |
| `data/` | Lee y persiste datos de forma tipada y atómica | No decide códigos HTTP |

---

## 4. Validaciones y matriz de errores HTTP (Paso 4)

Construida combinando el contrato (**Sección 2**) y la arquitectura por capas (**Sección 3**).

### Validaciones en la puerta (`validaciones/pedidos.validacion.ts` → `400 Bad Request`)

| Endpoint | Qué se valida en la puerta | Mensaje de error ejemplo |
|---|---|---|
| `POST /api/pedidos` | `cooperativaId` entero positivo; `items` es arreglo no vacío; cada `productoId` y `cantidad` son enteros positivos; sin `productoId` duplicados (o consolidados explícitamente antes de validar stock). | `{ "error": "El pedido debe incluir al menos un ítem válido" }` |
| `GET /api/pedidos` | Si viene `?estado=...`, debe pertenecer a `recibido \| preparado \| entregado`. | `{ "error": "Estado de filtro inválido" }` |
| `GET /api/pedidos/:id` | `id` de la ruta es un entero positivo (`> 0`). | `{ "error": "id de pedido inválido" }` |
| `PATCH /api/pedidos/:id/estado` | `id` es entero positivo; `body.estado` es obligatorio y pertenece a `preparado \| entregado`. | `{ "error": "Estado inválido" }` |

### Reglas de negocio y seguridad en servicio (`servicios/pedidos.servicio.ts`)

| Situación | Código HTTP | Comportamiento garantizado |
|---|---|---|
| Falta sesión/identidad autenticada | `401` | Rechaza la solicitud antes de operar (`{ "error": "No autenticado" }`). |
| Un `comprador` intenta ejecutar `PATCH /api/pedidos/:id/estado` (o una `cooperativa` intenta crear pedido de comprador) | `403` | Bloquea por rol (`{ "error": "No tiene permisos para esta operación" }`). |
| Cooperativa, producto o pedido no existe | `404` | Devuelve `{ "error": "Recurso no encontrado" }` (o `"Pedido no encontrado"`). |
| Una cooperativa consulta o intenta cambiar el estado de un pedido de **otra cooperativa** (o un ítem del pedido pertenece a otra cooperativa) | `404` | Devuelve `404` (nunca `403`) para no revelar la existencia de pedidos ajenos (OWASP A01). |
| Al confirmar `POST /api/pedidos`, **alguno** de los ítems supera el stock actual (o el producto está inactivo) | `409` | **Validación atómica:** verifica todos los ítems antes de descontar; si uno falla, no crea el pedido y deja intacto el stock de todos los productos. |
| Transición de estado fuera de orden (ej. `recibido → entregado`, `preparado → recibido`, `entregado → preparado`, o repetir el mismo estado) | `400` | Solo permite `recibido → preparado` y `preparado → entregado`. |
| Error inesperado en lectura/escritura o fallo no controlado | `500` | Registra el error completo en el log del servidor y responde `{ "error": "Error interno del servidor" }` sin exponer `stack` ni `error.message` (OWASP A02). |
