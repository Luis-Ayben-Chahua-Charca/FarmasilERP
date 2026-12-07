// W5 — Reportes: pestaña Del día (HU-03, #111) y Por periodo (HU-09, #114).

import { api } from '../api.js';
import { crearCampo, marcarError, limpiarError } from '../productos.js';

export const titulo = 'Reportes';

function elemento(tipo, texto, clase) {
  const nodo = document.createElement(tipo);
  if (texto !== undefined) nodo.textContent = texto;
  if (clase) nodo.className = clase;
  return nodo;
}

function precio(centimos) {
  return 'S/ ' + (centimos / 100).toFixed(2);
}

function fechaLocal() {
  const hoy = new Date();
  return [hoy.getFullYear(), String(hoy.getMonth() + 1).padStart(2, '0'),
    String(hoy.getDate()).padStart(2, '0')].join('-');
}

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

function fechaVisible(fecha) {
  return fecha.split('-').reverse().join('/');
}

function mesVisible(mesIso) {
  const [anio, mes] = mesIso.split('-').map(Number);
  return `${MESES[mes - 1]} ${anio}`;
}

function crearTabla(tituloTabla, columnas) {
  const seccion = elemento('section');
  const titulo = elemento('h2', tituloTabla, 'reportes-subtitulo');
  const tabla = elemento('table', undefined, 'reportes-tabla');
  const cabecera = elemento('thead');
  const fila = elemento('tr');
  for (const [texto, numerica] of columnas) {
    const celda = elemento('th', texto, numerica ? 'reportes-numero' : '');
    celda.scope = 'col';
    fila.append(celda);
  }
  cabecera.append(fila);
  const cuerpo = elemento('tbody');
  tabla.append(cabecera, cuerpo);
  const desplazamiento = elemento('div', undefined, 'reportes-desplazamiento');
  desplazamiento.append(tabla);
  seccion.append(titulo, desplazamiento);
  return { seccion, cuerpo };
}

export function render(contenedor) {
  const pantalla = elemento('section', undefined, 'reportes');
  const pestanas = elemento('div', undefined, 'reportes-pestanas');
  pestanas.setAttribute('role', 'tablist');
  pestanas.setAttribute('aria-label', titulo);
  const paneles = ['del-dia', 'por-periodo'].map((id) => {
    const panel = elemento('div', undefined, 'reportes-panel');
    panel.id = 'w5-' + id;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', panel.id + '-pestana');
    panel.tabIndex = 0;
    return panel;
  });
  const botones = ['Del día', 'Por periodo'].map((texto, indice) => {
    const boton = elemento('button', texto, 'reportes-pestana');
    boton.type = 'button';
    boton.id = paneles[indice].id + '-pestana';
    boton.setAttribute('role', 'tab');
    boton.setAttribute('aria-controls', paneles[indice].id);
    boton.addEventListener('click', () => seleccionar(indice));
    boton.addEventListener('keydown', (evento) => {
      const destinos = { ArrowRight: 1 - indice, ArrowLeft: 1 - indice, Home: 0, End: 1 };
      if (!(evento.key in destinos)) return;
      evento.preventDefault();
      seleccionar(destinos[evento.key]);
      botones[destinos[evento.key]].focus();
    });
    return boton;
  });

  function seleccionar(indice) {
    botones.forEach((boton, i) => {
      boton.setAttribute('aria-selected', String(i === indice));
      boton.tabIndex = i === indice ? 0 : -1;
      paneles[i].hidden = i !== indice;
    });
  }

  seleccionar(0);
  pestanas.append(...botones);
  pantalla.append(pestanas, ...paneles);
  contenedor.append(pantalla);

  const campo = elemento('div', undefined, 'campo reportes-fecha');
  const etiqueta = elemento('label', 'Fecha');
  etiqueta.htmlFor = 'w5-fecha';
  const fecha = elemento('input');
  fecha.id = 'w5-fecha';
  fecha.type = 'date';
  fecha.required = true;
  fecha.lang = 'es-PE';
  fecha.value = fechaLocal();
  // El formato del control nativo depende del navegador; esta fecha visible es DD/MM/AAAA.
  const fechaMostrada = elemento('time', undefined, 'reportes-fecha-visible');
  campo.append(etiqueta, fecha, fechaMostrada);

  const resumen = elemento('div', undefined, 'reportes-resumen');
  const valores = ['Ventas', 'Unidades vendidas', 'Monto total'].map((texto) => {
    const tarjeta = elemento('div', undefined, 'reportes-resumen-item');
    const valor = elemento('div', undefined, 'reportes-valor');
    tarjeta.append(valor, elemento('div', texto, 'reportes-etiqueta'));
    resumen.append(tarjeta);
    return valor;
  });
  const estado = elemento('p', undefined, 'reportes-estado');
  estado.setAttribute('role', 'status');
  const productos = crearTabla('Productos vendidos', [['Producto'], ['Unidades', true], ['Monto', true]]);
  const ventas = crearTabla('Detalle por venta', [['Hora'], ['Monto', true], ['Productos']]);
  paneles[0].append(campo, resumen, estado, productos.seccion, ventas.seccion);

  // Igual que W3: solo la última consulta puede actualizar los resultados.
  let numeroConsulta = 0;
  async function consultar() {
    const actual = ++numeroConsulta;
    const elegida = fecha.value;
    resumen.hidden = true;
    productos.seccion.hidden = true;
    ventas.seccion.hidden = true;
    productos.cuerpo.replaceChildren();
    ventas.cuerpo.replaceChildren();
    valores.forEach((valor) => { valor.textContent = ''; });
    estado.textContent = '';
    fechaMostrada.textContent = elegida ? fechaVisible(elegida) : '';
    fechaMostrada.dateTime = elegida;
    if (!fecha.reportValidity()) {
      paneles[0].setAttribute('aria-busy', 'false');
      return;
    }
    paneles[0].setAttribute('aria-busy', 'true');
    try {
      const reporte = await api.get('/reportes/diario?fecha=' + encodeURIComponent(elegida));
      if (actual !== numeroConsulta) return;
      valores[0].textContent = String(reporte.numero_ventas);
      valores[1].textContent = String(reporte.unidades_vendidas);
      valores[2].textContent = precio(reporte.monto_total_centimos);
      resumen.hidden = false;
      if (reporte.numero_ventas === 0) {
        estado.textContent = `No hay ventas registradas el ${fechaVisible(reporte.fecha)}.`;
        return;
      }
      for (const producto of reporte.productos) {
        const fila = elemento('tr');
        fila.append(elemento('td', producto.nombre),
          elemento('td', String(producto.unidades), 'reportes-numero'),
          elemento('td', precio(producto.monto_centimos), 'reportes-numero'));
        productos.cuerpo.append(fila);
      }
      for (const venta of reporte.ventas) {
        const fila = elemento('tr');
        const lineas = elemento('td');
        for (const linea of venta.lineas) {
          lineas.append(elemento('div',
            `${linea.nombre} × ${linea.cantidad} (${precio(linea.precio_unitario_centimos)} c/u)`));
        }
        fila.append(elemento('td', venta.hora),
          elemento('td', precio(venta.monto_total_centimos), 'reportes-numero'), lineas);
        ventas.cuerpo.append(fila);
      }
      productos.seccion.hidden = false;
      ventas.seccion.hidden = false;
    } catch (error) {
      if (actual !== numeroConsulta) return;
      resumen.hidden = true;
      estado.textContent = error.message;
    } finally {
      if (actual === numeroConsulta) paneles[0].setAttribute('aria-busy', 'false');
    }
  }

  fecha.addEventListener('change', consultar);
  consultar();
  inicializarPorPeriodo(paneles[1]);
}

// Pestaña «Por periodo» (HU-09, #114): ingresos mensuales y 10 productos más vendidos.
function inicializarPorPeriodo(panel) {
  const formulario = elemento('form', undefined, 'reportes-periodo-barra');
  formulario.noValidate = true;

  const desde = elemento('input');
  desde.type = 'date';
  desde.name = 'desde';
  desde.lang = 'es-PE';

  const hasta = elemento('input');
  hasta.type = 'date';
  hasta.name = 'hasta';
  hasta.lang = 'es-PE';

  const generar = elemento('button', 'Generar', 'boton-principal');
  generar.type = 'submit';

  const desdeGrupo = crearCampo('w5-desde', 'Fecha de inicio', desde);
  const desdeVisible = elemento('time', undefined, 'reportes-fecha-visible');
  desdeGrupo.append(desdeVisible);

  const hastaGrupo = crearCampo('w5-hasta', 'Fecha de fin', hasta);
  const hastaVisible = elemento('time', undefined, 'reportes-fecha-visible');
  hastaGrupo.append(hastaVisible);

  formulario.append(desdeGrupo, hastaGrupo, generar);

  const resumen = elemento('div', undefined, 'reportes-resumen');
  resumen.hidden = true;
  const valores = ['Ventas', 'Monto total'].map((texto) => {
    const tarjeta = elemento('div', undefined, 'reportes-resumen-item');
    const valor = elemento('div', undefined, 'reportes-valor');
    tarjeta.append(valor, elemento('div', texto, 'reportes-etiqueta'));
    resumen.append(tarjeta);
    return valor;
  });

  const estado = elemento('p', 'Elija una fecha de inicio y una de fin, y presione «Generar».', 'reportes-estado');
  estado.setAttribute('role', 'status');

  const ingresosTabla = crearTabla('Ingresos', [['Mes'], ['Ventas', true], ['Monto', true]]);
  const masVendidosTabla = crearTabla('Productos más vendidos', [
    ['#', true],
    ['Producto'],
    ['Unidades', true],
    ['Monto', true],
  ]);
  ingresosTabla.seccion.hidden = true;
  masVendidosTabla.seccion.hidden = true;

  const nota = elemento(
    'p',
    'Se muestran los 10 productos más vendidos por unidades. En empate, se ordena por nombre.',
    'nota-stock'
  );
  nota.hidden = true;

  panel.append(formulario, resumen, estado, ingresosTabla.seccion, masVendidosTabla.seccion, nota);

  const campos = { desde, hasta };
  const fechasVisibles = [
    [desde, desdeVisible],
    [hasta, hastaVisible],
  ];
  for (const [entrada, visible] of fechasVisibles) {
    const actualizar = () => {
      limpiarError(entrada);
      visible.textContent = entrada.value ? fechaVisible(entrada.value) : '';
      visible.dateTime = entrada.value;
    };
    entrada.addEventListener('input', actualizar);
    entrada.addEventListener('change', actualizar);
  }

  function limpiarResultados() {
    resumen.hidden = true;
    ingresosTabla.seccion.hidden = true;
    masVendidosTabla.seccion.hidden = true;
    nota.hidden = true;
    ingresosTabla.cuerpo.replaceChildren();
    masVendidosTabla.cuerpo.replaceChildren();
    valores.forEach((v) => { v.textContent = ''; });
    estado.textContent = '';
  }

  let numeroConsulta = 0;

  formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    for (const entrada of Object.values(campos)) limpiarError(entrada);
    limpiarResultados();

    const desdeVal = desde.value;
    const hastaVal = hasta.value;

    if (!desdeVal || !hastaVal) {
      const faltante = !desdeVal ? desde : hasta;
      marcarError(faltante, 'Elija la fecha de inicio y la de fin.');
      faltante.focus();
      return;
    }

    if (desdeVal > hastaVal) {
      marcarError(desde, 'La fecha de inicio no puede ser posterior a la de fin.');
      desde.focus();
      return;
    }

    const actual = ++numeroConsulta;
    const consulta = `desde=${encodeURIComponent(desdeVal)}&hasta=${encodeURIComponent(hastaVal)}`;
    generar.disabled = true;
    panel.setAttribute('aria-busy', 'true');

    try {
      const [ingresos, masVendidos] = await Promise.all([
        api.get('/reportes/ingresos?' + consulta),
        api.get('/reportes/mas-vendidos?' + consulta),
      ]);
      if (actual !== numeroConsulta) return;

      valores[0].textContent = String(ingresos.numero_ventas);
      valores[1].textContent = precio(ingresos.monto_total_centimos);
      resumen.hidden = false;

      if (ingresos.numero_ventas === 0 && masVendidos.productos.length === 0) {
        estado.textContent = 'No hay ventas en el periodo elegido.';
        return;
      }

      for (const mes of ingresos.meses) {
        const fila = elemento('tr');
        fila.append(
          elemento('td', mesVisible(mes.mes)),
          elemento('td', String(mes.numero_ventas), 'reportes-numero'),
          elemento('td', precio(mes.monto_total_centimos), 'reportes-numero')
        );
        ingresosTabla.cuerpo.append(fila);
      }

      masVendidos.productos.slice(0, 10).forEach((producto, indice) => {
        const fila = elemento('tr');
        fila.append(
          elemento('td', String(indice + 1), 'reportes-numero'),
          elemento('td', producto.nombre),
          elemento('td', String(producto.unidades), 'reportes-numero'),
          elemento('td', precio(producto.monto_centimos), 'reportes-numero')
        );
        masVendidosTabla.cuerpo.append(fila);
      });

      ingresosTabla.seccion.hidden = false;
      masVendidosTabla.seccion.hidden = false;
      nota.hidden = false;
    } catch (error) {
      if (actual !== numeroConsulta) return;
      resumen.hidden = true;
      const entrada = campos[error.campo];
      if (entrada) {
        marcarError(entrada, error.message);
        entrada.focus();
      } else {
        estado.textContent = error.message;
      }
    } finally {
      if (actual === numeroConsulta) {
        generar.disabled = false;
        panel.setAttribute('aria-busy', 'false');
      }
    }
  });
}
