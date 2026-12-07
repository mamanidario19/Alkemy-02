/**
 * Representa un ítem dentro del carrito de compras de Feria Andina.
 */
export interface ItemCarrito {
  precio: number;
  cantidad: number;
  /** Descuento expresado entre 0 y 1 (por ejemplo, 0.1 equivale a 10 %). */
  descuento?: number;
}

/**
 * Calcula el total de un carrito aplicando el descuento opcional de cada ítem
 * y redondeando el resultado a 2 decimales.
 *
 * @param items - Lista de ítems del carrito.
 * @returns Total redondeado a 2 decimales.
 * @throws {Error} Si algún ítem tiene cantidad negativa o no finita ("Cantidad inválida"),
 * precio negativo o no finito ("Precio inválido"), o descuento fuera de [0, 1] ("Descuento inválido").
 */
export function calcularTotal(items: readonly ItemCarrito[]): number {
  const total = items.reduce((acumulado, { precio, cantidad, descuento = 0 }) => {
    if (!Number.isFinite(cantidad) || cantidad < 0) {
      throw new Error('Cantidad inválida');
    }

    if (!Number.isFinite(precio) || precio < 0) {
      throw new Error('Precio inválido');
    }

    if (!Number.isFinite(descuento) || descuento < 0 || descuento > 1) {
      throw new Error('Descuento inválido');
    }

    return acumulado + precio * cantidad * (1 - descuento);
  }, 0);

  return Math.round((total + Number.EPSILON) * 100) / 100;
}
