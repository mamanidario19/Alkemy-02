import { describe, expect, it } from 'vitest';
import { calcularTotal, type ItemCarrito } from './calcularTotal.js';

describe('calcularTotal', () => {
  it('devuelve 0 cuando el carrito está vacío', () => {
    const items: ItemCarrito[] = [];

    expect(calcularTotal(items)).toBe(0);
  });

  it('calcula el total aplicando el descuento de un producto y redondea a 2 decimales', () => {
    const items: ItemCarrito[] = [
      { precio: 100.5, cantidad: 2, descuento: 0.15 },
    ];

    expect(calcularTotal(items)).toBe(170.85);
  });

  it('lanza Error con mensaje "Cantidad inválida" si alguna cantidad es negativa', () => {
    const items: ItemCarrito[] = [
      { precio: 45000, cantidad: -1 },
    ];

    expect(() => calcularTotal(items)).toThrow('Cantidad inválida');
  });

  it('suma múltiples ítems combinando productos con y sin descuento', () => {
    const items: ItemCarrito[] = [
      { precio: 9.99, cantidad: 3, descuento: 0.1 },
      { precio: 1500, cantidad: 2 },
    ];

    expect(calcularTotal(items)).toBe(3026.97);
  });

  it('redondea correctamente casos límite de punto flotante como 1.005', () => {
    expect(calcularTotal([{ precio: 1.005, cantidad: 1 }])).toBe(1.01);
  });

  it('permite descuento extremo de 1 (100 %) devolviendo 0', () => {
    expect(calcularTotal([{ precio: 45000, cantidad: 1, descuento: 1 }])).toBe(0);
  });

  it('lanza Error si el descuento supera 1 (evita totales negativos)', () => {
    expect(() =>
      calcularTotal([{ precio: 1000, cantidad: 1, descuento: 1.5 }]),
    ).toThrow('Descuento inválido');
  });

  it('lanza Error si el descuento es negativo (evita recargos indebidos)', () => {
    expect(() =>
      calcularTotal([{ precio: 1000, cantidad: 1, descuento: -0.2 }]),
    ).toThrow('Descuento inválido');
  });

  it('lanza Error si el precio es negativo', () => {
    expect(() =>
      calcularTotal([{ precio: -500, cantidad: 1 }]),
    ).toThrow('Precio inválido');
  });
});
