# Feria Andina · Instrucciones para Agentes de IA

## Stack
- **Frontend (`/web`):** React, TypeScript (modo estricto), Redux Toolkit, CSS Modules.
- **Backend (`/api`):** Node.js, Express, TypeScript (modo estricto), persistencia de datos desacoplada.
- **Testing:** Vitest y Testing Library.

## Comandos
- **Instalar dependencias:** `npm install`
- **Ejecutar tests:** `npm test`
- **Verificar tipos (TypeScript estricto):** `npm run typecheck`

## Convenciones
- **TypeScript estricto:** prohibido usar `any`. Tipar explícitamente interfaces, parámetros y valores de retorno.
- **Idioma del dominio:** nombres de variables, funciones, tipos y archivos en español (`producto`, `pedido`, `cooperativa`, `carrito`).
- **Documentación:** agregar comentarios TSDoc breves en funciones exportadas.
- **Tests:** escribir tests claros con Vitest cubriendo el caso feliz y casos de error/borde.
- **Commits:** seguir Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`), con cambios chicos y acotados.

## No hacer
- No agregar dependencias nuevas sin avisar y acordarlo previamente.
- No leer, crear ni modificar archivos `.env` ni hardcodear credenciales o secretos.
- No cambiar la estructura de carpetas (`/web`, `/api`, `/docs`).
- No hacer `git push` sin confirmación explícita.
