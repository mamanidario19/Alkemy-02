# Feria Andina · Módulo 2 (`Alkemy-02`)

Repositorio de la actividad práctica del **Módulo 2 · Prompt Engineering para Desarrollo** (Alkemy · Jujuy).

## Contenido principal
- **Reglas del proyecto:** [AGENTS.md](./AGENTS.md) y [.github/copilot-instructions.md](./.github/copilot-instructions.md).
- **Biblioteca de skills (`.agents/skills/`):**
  - [`nuevo-endpoint`](./.agents/skills/nuevo-endpoint/SKILL.md) — crea un endpoint REST siguiendo el contrato y con ejemplos *few-shot* del proyecto.
  - [`debug-error`](./.agents/skills/debug-error/SKILL.md) — diagnostica errores con stack trace y reproduce con test previo al fix.
  - [`refactor-seguro`](./.agents/skills/refactor-seguro/SKILL.md) — mejora estructura manteniendo todos los tests en verde.
- **Diseño incremental de la API de pedidos:** [docs/api-pedidos.md](./docs/api-pedidos.md) (modelo de datos, contrato REST, estructura Express y matriz de validaciones/errores HTTP).
- **Bitácora de revisión crítica:** [docs/bitacora-m2.md](./docs/bitacora-m2.md) (cadena de 4 prompts, revisiones, correcciones y decisiones del equipo).

## Código de referencia y tests locales
```bash
npm install
npm run typecheck
npm test
```
