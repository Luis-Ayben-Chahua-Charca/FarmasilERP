'use strict';

// Base «ventas» de docs/pruebas/casos-sprint-3.md, solo para pruebas manuales.
// Usa datos/prueba-ventas.db, nunca la base real. Uso:
//   node scripts/datos-prueba-ventas.js
// Arranca la aplicación en http://127.0.0.1:3000 con esa base. Ctrl+C para detener.
// Cada ejecución borra la base y la deja como al inicio (paso 0).

const fs = require('node:fs');
const path = require('node:path');
const { abrir } = require('../app/db');
const app = require('../app/server');

const RUTA = path.join(__dirname, '..', 'datos', 'prueba-ventas.db');
fs.rmSync(RUTA, { force: true });
const db = abrir(RUTA);

const producto = db.prepare(
  'INSERT INTO producto (id, nombre, accion_terapeutica, tipo, precio_centimos) VALUES (?, ?, ?, ?, ?)'
);
const lote = db.prepare(
  'INSERT INTO lote (id, producto_id, numero_lote, fecha_vencimiento, cantidad_recibida) VALUES (?, ?, ?, ?, ?)'
);

db.transaction(() => {
  producto.run(1, 'Paracetamol 500 mg', 'Analgésico', 'generico', 50);
  producto.run(2, 'Amoxicilina 500 mg', 'Antibiótico', 'generico', 120);
  producto.run(3, 'Ibuprofeno 400 mg', 'Antiinflamatorio', 'comercial', 80);
  producto.run(4, 'Loratadina 10 mg', 'Antihistamínico', 'comercial', 30);
  producto.run(5, 'Omeprazol 20 mg', 'Antiácido', 'generico', 40);
  // El orden de registro (id) decide el desempate de HU-02
  lote.run(1, 1, 'L-2309', '2027-03-31', 4);
  lote.run(2, 1, 'L-2411', '2027-11-30', 100);
  lote.run(3, 2, 'L-3001', '2027-06-30', 60);
  lote.run(4, 3, 'L-5001', '2027-12-31', 4);
  lote.run(5, 4, 'L-6002', '2028-09-30', 20);
  lote.run(6, 4, 'L-6001', '2027-05-31', 20);
  lote.run(7, 5, 'L-7001', '2027-10-31', 10);
  lote.run(8, 5, 'L-7002', '2027-10-31', 10);
})();

const n = db.prepare('SELECT COUNT(*) n FROM producto').get().n;
const l = db.prepare('SELECT COUNT(*) n, SUM(cantidad_recibida) t FROM lote').get();
console.log(`Base «ventas» creada: ${n} productos, ${l.n} lotes, ${l.t} unidades (esperado: 5, 8 y 238).`);

app.locals.db = db;
app.listen(3000, '127.0.0.1', () => {
  console.log('Aplicación con la base «ventas» en http://127.0.0.1:3000 (Ctrl+C para detener).');
});
