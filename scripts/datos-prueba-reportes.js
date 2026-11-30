'use strict';

// Base «reportes» de docs/pruebas/casos-sprint-4.md, solo para pruebas manuales.
// Usa datos/prueba-reportes.db, nunca la base real. Uso:
//   node scripts/datos-prueba-reportes.js
// Arranca la aplicación en http://127.0.0.1:3000 con esa base. Ctrl+C para detener.

const fs = require('node:fs');
const path = require('node:path');
const { abrir } = require('../app/db');
const app = require('../app/server');

const RUTA = path.join(__dirname, '..', 'datos', 'prueba-reportes.db');
fs.rmSync(RUTA, { force: true });
const db = abrir(RUTA);

const producto = db.prepare(
  'INSERT INTO producto (id, nombre, accion_terapeutica, tipo, precio_centimos) VALUES (?, ?, ?, ?, ?)'
);
const lote = db.prepare(
  'INSERT INTO lote (id, producto_id, numero_lote, fecha_vencimiento, cantidad_recibida) VALUES (?, ?, ?, ?, ?)'
);
const venta = db.prepare('INSERT INTO venta (fecha_hora, monto_total_centimos) VALUES (?, ?)');
const linea = db.prepare(
  'INSERT INTO linea_venta (venta_id, lote_id, cantidad, precio_unitario_centimos) VALUES (?, ?, ?, ?)'
);

// Ventas V1 a V5: [fecha y hora, [[lote_id, cantidad, precio en céntimos], ...]]
const VENTAS = [
  ['2026-10-20 10:05:00', [[1, 20, 50]]],
  ['2026-11-10 11:30:00', [[4, 6, 80]]],
  ['2026-11-24 09:12:00', [[1, 4, 50], [2, 6, 50]]],
  ['2026-11-24 15:40:00', [[3, 4, 120], [4, 2, 80]]],
  ['2026-12-01 16:20:00', [[3, 5, 120]]],
];

db.transaction(() => {
  producto.run(1, 'Paracetamol 500 mg', 'Analgésico', 'generico', 50);
  producto.run(2, 'Amoxicilina 500 mg', 'Antibiótico', 'generico', 120);
  producto.run(3, 'Ibuprofeno 400 mg', 'Antiinflamatorio', 'comercial', 80);
  lote.run(1, 1, 'L-2309', '2027-03-31', 24);
  lote.run(2, 1, 'L-2411', '2027-11-30', 100);
  lote.run(3, 2, 'L-3001', '2027-06-30', 60);
  lote.run(4, 3, 'L-5001', '2027-12-31', 20);
  for (const [fecha, lineas] of VENTAS) {
    const monto = lineas.reduce((suma, [, cantidad, precio]) => suma + cantidad * precio, 0);
    const id = venta.run(fecha, monto).lastInsertRowid;
    for (const [loteId, cantidad, precio] of lineas) linea.run(id, loteId, cantidad, precio);
  }
})();

const total = db.prepare('SELECT COUNT(*) n, SUM(monto_total_centimos) t FROM venta').get();
const dia24 = db.prepare(
  "SELECT COUNT(*) n, SUM(monto_total_centimos) t FROM venta WHERE fecha_hora LIKE '2026-11-24%'"
).get();
console.log(`Base «reportes» creada: ${total.n} ventas, S/ ${(total.t / 100).toFixed(2)} en total.`);
console.log(`24/11: ${dia24.n} ventas, S/ ${(dia24.t / 100).toFixed(2)}. Esperado: 5 ventas y S/ 32.20; 24/11 con 2 ventas y S/ 11.40.`);

app.locals.db = db;
app.listen(3000, '127.0.0.1', () => {
  console.log('Aplicación con la base «reportes» en http://127.0.0.1:3000 (Ctrl+C para detener).');
});
