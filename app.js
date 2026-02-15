/* app.js
   Lista rápida de funciones principales y para qué sirven (en lenguaje coloquial):
   - inicializarDatosDePrueba: crea usuarios, categorías y productos de ejemplo en localStorage.
   - guardarEnLocal: guarda un objeto en localStorage con prefijo invApp_.
   - leerDeLocal: lee y parsea JSON desde localStorage.
   - generarId: crea un id simple único.
   - obtenerSesionActiva / guardarSesionActiva / cerrarSesion: manejo simple de sesión.
   - autenticarUsuario: valida credenciales y crea sesión.
   - cargarVistasSegunRol: muestra/oculta vistas según rol.
   - guardarProducto / obtenerProductos / eliminarProducto: CRUD productos.
   - guardarCategoria / obtenerCategorias / eliminarCategoria: CRUD categorías.
   - registrarMovimiento / obtenerMovimientos: historial y control de stock.
   - actualizarStock: ajusta stock y evita negativos.
   - render...: varias funciones para renderizar UI (productos, categorias, historial, inventario, estadisticas).
   - mostrarNotificacion: muestra mensajes temporales.
   - confirmarAccion: wrapper para confirm().
*/

/* -------------------- Helpers de persistencia y utilidades -------------------- */

// guardarEnLocal: guarda un valor (objeto/array) en localStorage con prefijo invApp_
function guardarEnLocal(clave, valor) {
  localStorage.setItem(`invApp_${clave}`, JSON.stringify(valor));
}

// leerDeLocal: lee y parsea JSON desde localStorage, devuelve valor por defecto si no existe
function leerDeLocal(clave, valorPorDefecto) {
  const raw = localStorage.getItem(`invApp_${clave}`);
  return raw ? JSON.parse(raw) : valorPorDefecto;
}

// generarId: genera un id corto único
function generarId(prefijo = '') {
  return prefijo + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// mostrarNotificacion: muestra un mensaje temporal en pantalla
function mostrarNotificacion(texto, tipo = 'ok', duracion = 3000) {
  const nodo = document.getElementById('notificacion');
  nodo.textContent = texto;
  nodo.classList.remove('oculto');
  nodo.style.background = tipo === 'error' ? '#e53e3e' : '#2f855a';
  setTimeout(() => nodo.classList.add('oculto'), duracion);
}

// confirmarAccion: wrapper para confirm con mensaje
function confirmarAccion(mensaje) {
  return confirm(mensaje);
}

/* -------------------- Sesión y autenticación -------------------- */

// obtenerSesionActiva: devuelve la sesión actual desde localStorage
function obtenerSesionActiva() {
  return leerDeLocal('sesionActiva', null);
}

// guardarSesionActiva: guarda la sesión actual en localStorage
function guardarSesionActiva(sesion) {
  guardarEnLocal('sesionActiva', sesion);
}

// cerrarSesion: borra la sesión y redirige a login
function cerrarSesion() {
  localStorage.removeItem('invApp_sesionActiva');
  renderLogin();
  mostrarNotificacion('Sesión cerrada', 'ok');
}

// autenticarUsuario: valida usuario y contraseña, crea sesión si ok
function autenticarUsuario(usuarioTexto, contrasenaTexto) {
  const usuarios = leerDeLocal('usuarios', []);
  const usuario = usuarios.find(u => u.usuario === usuarioTexto && u.contrasena === contrasenaTexto);
  if (!usuario) return null;
  const sesion = { usuarioId: usuario.id, rol: usuario.rol, tokenSimulado: generarId('t_') };
  guardarSesionActiva(sesion);
  return sesion;
}

/* -------------------- Modelos: usuarios, productos, categorias, movimientos -------------------- */

// obtenerUsuarios: devuelve lista de usuarios
function obtenerUsuarios() {
  return leerDeLocal('usuarios', []);
}

// guardarUsuarios: guarda lista de usuarios
function guardarUsuarios(usuarios) {
  guardarEnLocal('usuarios', usuarios);
}

// obtenerProductos: devuelve lista de productos
function obtenerProductos() {
  return leerDeLocal('productos', []);
}

// guardarProductos: guarda lista de productos
function guardarProductos(productos) {
  guardarEnLocal('productos', productos);
}

// guardarProducto: crea o actualiza un producto
// guardarProducto: guarda o actualiza un producto en localStorage
function guardarProducto(producto) {
  const productos = obtenerProductos();
  if (!producto.id) {
    // crear nuevo
    producto.id = generarId('p_');
    productos.push(producto);
  } else {
    // actualizar
    const idx = productos.findIndex(p => p.id === producto.id);
    if (idx >= 0) productos[idx] = producto;
    else productos.push(producto);
  }
  guardarProductos(productos);
}

// eliminarProducto: elimina un producto por id (solo admin)
function eliminarProducto(productoId) {
  const productos = obtenerProductos();
  const nuevo = productos.filter(p => p.id !== productoId);
  guardarProductos(nuevo);
}

// obtenerCategorias: devuelve lista de categorias
function obtenerCategorias() {
  return leerDeLocal('categorias', []);
}

// guardarCategorias: guarda lista de categorias
function guardarCategorias(categorias) {
  guardarEnLocal('categorias', categorias);
}

// guardarCategoria: crea o actualiza categoria
function guardarCategoria(categoria) {
  const categorias = obtenerCategorias();
  if (!categoria.id) {
    categoria.id = generarId('c_');
    categorias.push(categoria);
  } else {
    const idx = categorias.findIndex(c => c.id === categoria.id);
    if (idx >= 0) categorias[idx] = categoria;
    else categorias.push(categoria);
  }
  guardarCategorias(categorias);
}

// eliminarCategoria: elimina categoria por id
function eliminarCategoria(categoriaId) {
  const categorias = obtenerCategorias();
  const nuevo = categorias.filter(c => c.id !== categoriaId);
  guardarCategorias(nuevo);
}

/* -------------------- Movimientos y control de stock -------------------- */

// obtenerMovimientos: devuelve lista de movimientos
function obtenerMovimientos() {
  return leerDeLocal('movimientos', []);
}

// guardarMovimientos: guarda lista de movimientos
function guardarMovimientos(movimientos) {
  guardarEnLocal('movimientos', movimientos);
}

// registrarMovimiento: crea un registro de entrada/salida, actualiza stock y guarda todo en localStorage
function registrarMovimiento({ productoId, usuarioId, tipo, cantidad, nota }) {
  // validar cantidad
  cantidad = Number(cantidad);
  if (!productoId || !tipo || cantidad <= 0) {
    throw new Error('Datos inválidos para movimiento');
  }

  // actualizar stock
  actualizarStock(productoId, tipo, cantidad);

  // crear movimiento
  const movimientos = obtenerMovimientos();
  const movimiento = {
    id: generarId('m_'),
    productoId,
    usuarioId,
    tipo,
    cantidad,
    fecha: new Date().toISOString(),
    nota: nota || ''
  };
  movimientos.push(movimiento);
  guardarMovimientos(movimientos);
}

// actualizarStock: ajusta stock según tipo (entrada suma, salida resta), evita stock negativo
function actualizarStock(productoId, tipo, cantidad) {
  const productos = obtenerProductos();
  const producto = productos.find(p => p.id === productoId);
  if (!producto) throw new Error('Producto no encontrado');

  if (tipo === 'entrada') {
    producto.stock = Number(producto.stock) + Number(cantidad);
  } else if (tipo === 'salida') {
    if (Number(producto.stock) < Number(cantidad)) {
      throw new Error('Stock insuficiente');
    }
    producto.stock = Number(producto.stock) - Number(cantidad);
  } else if (tipo === 'ajuste') {
    producto.stock = Number(cantidad); // ajuste directo
  }
  guardarProductos(productos);
}

/* -------------------- Renderizado y UI -------------------- */

// renderLogin: muestra la vista de login
function renderLogin() {
  document.getElementById('vistaLogin').classList.remove('oculto');
  document.getElementById('vistaAdmin').classList.add('oculto');
  document.getElementById('vistaEmpleado').classList.add('oculto');
  document.getElementById('headerUsuario').textContent = '';
}

// cargarVistasSegunRol: muestra panel admin o empleado según rol
function cargarVistasSegunRol() {
  const sesion = obtenerSesionActiva();
  if (!sesion) return renderLogin();
  const usuarios = obtenerUsuarios();
  const usuario = usuarios.find(u => u.id === sesion.usuarioId);
  const nombre = usuario ? usuario.nombre : 'Usuario';
  document.getElementById('headerUsuario').textContent = `${nombre} (${sesion.rol})`;

  if (sesion.rol === 'admin') {
    document.getElementById('vistaLogin').classList.add('oculto');
    document.getElementById('vistaEmpleado').classList.add('oculto');
    document.getElementById('vistaAdmin').classList.remove('oculto');
    renderPanelAdmin('productos');
  } else {
    document.getElementById('vistaLogin').classList.add('oculto');
    document.getElementById('vistaAdmin').classList.add('oculto');
    document.getElementById('vistaEmpleado').classList.remove('oculto');
    renderPanelEmpleado('registrarEntrada');
  }
}

/* -------------------- Render Admin: productos, categorias, historial, estadisticas -------------------- */

// renderPanelAdmin: cambia sección dentro del panel admin
function renderPanelAdmin(panel) {
  const secciones = ['panelProductos','panelCategorias','panelHistorial','panelEstadisticas'];
  secciones.forEach(id => document.getElementById(id).classList.add('oculto'));
  if (panel === 'productos') document.getElementById('panelProductos').classList.remove('oculto');
  if (panel === 'categorias') document.getElementById('panelCategorias').classList.remove('oculto');
  if (panel === 'historial') document.getElementById('panelHistorial').classList.remove('oculto');
  if (panel === 'estadisticas') document.getElementById('panelEstadisticas').classList.remove('oculto');

  // renderizar contenido según panel
  if (panel === 'productos') renderListaProductos();
  if (panel === 'categorias') renderListaCategorias();
  if (panel === 'historial') renderTablaHistorial();
  if (panel === 'estadisticas') renderEstadisticas();
}

// renderListaProductos: muestra la tabla de productos en admin
function renderListaProductos() {
  const tbody = document.querySelector('#tablaProductos tbody');
  tbody.innerHTML = '';
  const productos = obtenerProductos();
  const categorias = obtenerCategorias();
  productos.forEach(p => {
    const tr = document.createElement('tr');
    const cat = categorias.find(c => c.id === p.categoriaId);
    tr.innerHTML = `
      <td>${p.sku}</td>
      <td>${p.nombre}</td>
      <td>${cat ? cat.nombre : '-'}</td>
      <td>${p.precio}</td>
      <td>${p.stock}</td>
      <td>
        <button class="btn" data-accion="editar" data-id="${p.id}">Editar</button>
        <button class="btn danger" data-accion="eliminar" data-id="${p.id}">Eliminar</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

// renderListaCategorias: muestra lista de categorias
function renderListaCategorias() {
  const ul = document.getElementById('listaCategorias');
  ul.innerHTML = '';
  const categorias = obtenerCategorias();
  categorias.forEach(c => {
    const li = document.createElement('li');
    li.innerHTML = `<span>${c.nombre}</span>
      <span>
        <button class="btn" data-accion="editar-cat" data-id="${c.id}">Editar</button>
        <button class="btn danger" data-accion="eliminar-cat" data-id="${c.id}">Eliminar</button>
      </span>`;
    ul.appendChild(li);
  });
}

// renderTablaHistorial: muestra movimientos con filtros
function renderTablaHistorial(filtros = {}) {
  const tbody = document.querySelector('#tablaHistorial tbody');
  tbody.innerHTML = '';
  let movimientos = obtenerMovimientos();
  const productos = obtenerProductos();
  const usuarios = obtenerUsuarios();

  // aplicar filtros
  if (filtros.tipo) movimientos = movimientos.filter(m => m.tipo === filtros.tipo);
  if (filtros.desde) movimientos = movimientos.filter(m => new Date(m.fecha) >= new Date(filtros.desde));
  if (filtros.hasta) movimientos = movimientos.filter(m => new Date(m.fecha) <= new Date(filtros.hasta + 'T23:59:59'));

  movimientos.sort((a,b) => new Date(b.fecha) - new Date(a.fecha));
  movimientos.forEach(m => {
    const prod = productos.find(p => p.id === m.productoId);
    const usr = usuarios.find(u => u.id === m.usuarioId);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${new Date(m.fecha).toLocaleString()}</td>
      <td>${prod ? prod.nombre : '—'}</td>
      <td>${m.tipo}</td>
      <td>${m.cantidad}</td>
      <td>${usr ? usr.nombre : '—'}</td>
      <td>${m.nota || ''}</td>
    `;
    tbody.appendChild(tr);
  });
}

// renderEstadisticas: calcula y muestra estadísticas simples
function renderEstadisticas() {
  const cont = document.getElementById('estadisticasContenido');
  cont.innerHTML = '';
  const umbral = Number(document.getElementById('inputUmbralBajoStock').value || 5);
  const productos = obtenerProductos();
  const movimientos = obtenerMovimientos();

  // productos bajo stock
  const bajoStock = productos.filter(p => Number(p.stock) <= umbral);
  // top productos por movimientos
  const conteoMov = {};
  movimientos.forEach(m => { conteoMov[m.productoId] = (conteoMov[m.productoId] || 0) + Number(m.cantidad); });
  const topMov = Object.entries(conteoMov).sort((a,b) => b[1]-a[1]).slice(0,5);

  const divBajo = document.createElement('div');
  divBajo.innerHTML = `<h4>Productos con stock bajo (<= ${umbral})</h4>`;
  if (bajoStock.length === 0) divBajo.innerHTML += `<p>Todo bien, no hay productos con stock bajo.</p>`;
  else {
    const ul = document.createElement('ul');
    bajoStock.forEach(p => { const li = document.createElement('li'); li.textContent = `${p.nombre} — stock: ${p.stock}`; ul.appendChild(li); });
    divBajo.appendChild(ul);
  }

  const divTop = document.createElement('div');
  divTop.innerHTML = `<h4>Top productos por movimientos</h4>`;
  if (topMov.length === 0) divTop.innerHTML += `<p>No hay movimientos aún.</p>`;
  else {
    const ul = document.createElement('ul');
    topMov.forEach(([prodId, total]) => {
      const p = productos.find(x => x.id === prodId);
      const nombre = p ? p.nombre : prodId;
      const li = document.createElement('li');
      li.textContent = `${nombre} — total mov: ${total}`;
      ul.appendChild(li);
    });
    divTop.appendChild(ul);
  }

  cont.appendChild(divBajo);
  cont.appendChild(divTop);
}

/* -------------------- Render Empleado: registrar entrada/salida, inventario -------------------- */

// renderPanelEmpleado: cambia sección dentro del panel empleado
function renderPanelEmpleado(panel) {
  const secciones = ['panelRegistrarEntrada','panelRegistrarSalida','panelConsultarInventario'];
  secciones.forEach(id => document.getElementById(id).classList.add('oculto'));
  if (panel === 'registrarEntrada') document.getElementById('panelRegistrarEntrada').classList.remove('oculto');
  if (panel === 'registrarSalida') document.getElementById('panelRegistrarSalida').classList.remove('oculto');
  if (panel === 'consultarInventario') document.getElementById('panelConsultarInventario').classList.remove('oculto');

  // renderizar selects/tablas
  if (panel === 'registrarEntrada') renderSelectProductos('selectProductoEntrada');
  if (panel === 'registrarSalida') renderSelectProductos('selectProductoSalida');
  if (panel === 'consultarInventario') renderTablaInventario();
}

// renderSelectProductos: llena un select con productos disponibles
function renderSelectProductos(selectId) {
  const select = document.getElementById(selectId);
  select.innerHTML = '';
  const productos = obtenerProductos();
  productos.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.sku} — ${p.nombre} (stock: ${p.stock})`;
    select.appendChild(opt);
  });
}

// renderTablaInventario: muestra inventario para empleados
function renderTablaInventario() {
  const tbody = document.querySelector('#tablaInventario tbody');
  tbody.innerHTML = '';
  const productos = obtenerProductos();
  const categorias = obtenerCategorias();
  productos.forEach(p => {
    const tr = document.createElement('tr');
    const cat = categorias.find(c => c.id === p.categoriaId);
    tr.innerHTML = `<td>${p.sku}</td><td>${p.nombre}</td><td>${cat ? cat.nombre : '-'}</td><td>${p.precio}</td><td>${p.stock}</td>`;
    tbody.appendChild(tr);
  });
}

/* -------------------- Eventos y lógica de formularios -------------------- */

function inicializarEventos() {
  // login
  document.getElementById('botonEntrar').addEventListener('click', () => {
    const usuario = document.getElementById('inputUsuario').value.trim();
    const contrasena = document.getElementById('inputContrasena').value.trim();
    const sesion = autenticarUsuario(usuario, contrasena);
    if (!sesion) {
      mostrarNotificacion('Usuario o contraseña incorrectos', 'error');
      return;
    }
    mostrarNotificacion('Bienvenido', 'ok');
    cargarVistasSegunRol();
  });

  document.getElementById('botonInicializar').addEventListener('click', () => {
    if (confirm('Esto sobreescribirá datos de prueba. ¿Continuar?')) {
      inicializarDatosDePrueba();
      mostrarNotificacion('Datos de prueba cargados', 'ok');
    }
  });

  // admin menu
  document.querySelectorAll('#vistaAdmin .menu-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const panel = e.target.getAttribute('data-panel');
      renderPanelAdmin(panel);
    });
  });

  // empleado menu
  document.querySelectorAll('#vistaEmpleado .menu-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const panel = e.target.getAttribute('data-panel');
      renderPanelEmpleado(panel);
    });
  });

  // cerrar sesión
  document.getElementById('botonCerrarAdmin').addEventListener('click', cerrarSesion);
  document.getElementById('botonCerrarEmpleado').addEventListener('click', cerrarSesion);

  // form producto (admin)
  document.getElementById('formProducto').addEventListener('submit', (ev) => {
    ev.preventDefault();
    try {
      const id = document.getElementById('inputProductoId').value || null;
      const sku = document.getElementById('inputSku').value.trim();
      const nombre = document.getElementById('inputNombreProducto').value.trim();
      const categoriaId = document.getElementById('selectCategoriaProducto').value || null;
      const precio = Number(document.getElementById('inputPrecio').value);
      const stock = Number(document.getElementById('inputStock').value);
      const descripcion = document.getElementById('inputDescripcion').value.trim();

      if (!sku || !nombre) { mostrarNotificacion('SKU y nombre son obligatorios', 'error'); return; }

      // evitar SKU duplicado
      const productos = obtenerProductos();
      const duplicado = productos.find(p => p.sku === sku && p.id !== id);
      if (duplicado) { mostrarNotificacion('Ya existe un producto con ese SKU', 'error'); return; }

      const producto = { id, sku, nombre, categoriaId, precio, stock, descripcion };
      guardarProducto(producto);
      mostrarNotificacion('Producto guardado', 'ok');
      limpiarFormularioProducto();
      renderListaProductos();
      renderSelectProductos('selectProductoEntrada');
      renderSelectProductos('selectProductoSalida');
    } catch (err) {
      mostrarNotificacion(err.message, 'error');
    }
  });

  document.getElementById('botonLimpiarProducto').addEventListener('click', limpiarFormularioProducto);

  // tabla productos acciones (delegación)
  document.querySelector('#tablaProductos tbody').addEventListener('click', (e) => {
    const accion = e.target.getAttribute('data-accion');
    const id = e.target.getAttribute('data-id');
    if (!accion) return;
    if (accion === 'editar') {
      const producto = obtenerProductos().find(p => p.id === id);
      if (!producto) return;
      document.getElementById('inputProductoId').value = producto.id;
      document.getElementById('inputSku').value = producto.sku;
      document.getElementById('inputNombreProducto').value = producto.nombre;
      document.getElementById('selectCategoriaProducto').value = producto.categoriaId || '';
      document.getElementById('inputPrecio').value = producto.precio;
      document.getElementById('inputStock').value = producto.stock;
      document.getElementById('inputDescripcion').value = producto.descripcion || '';
      mostrarNotificacion('Edita y guarda el producto', 'ok');
    } else if (accion === 'eliminar') {
      // confirmar y eliminar (solo admin)
      if (!confirm('¿Seguro que quieres eliminar este producto? Esta acción no se puede deshacer.')) return;
      eliminarProducto(id);
      mostrarNotificacion('Producto eliminado', 'ok');
      renderListaProductos();
      renderSelectProductos('selectProductoEntrada');
      renderSelectProductos('selectProductoSalida');
    }
  });

  // form categoria
  document.getElementById('formCategoria').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const id = document.getElementById('inputCategoriaId').value || null;
    const nombre = document.getElementById('inputNombreCategoria').value.trim();
    if (!nombre) { mostrarNotificacion('Nombre de categoría obligatorio', 'error'); return; }
    guardarCategoria({ id, nombre });
    mostrarNotificacion('Categoría guardada', 'ok');
    limpiarFormularioCategoria();
    renderListaCategorias();
    llenarSelectCategorias();
  });

  document.getElementById('botonLimpiarCategoria').addEventListener('click', limpiarFormularioCategoria);

  // acciones categorias (delegación)
  document.getElementById('listaCategorias').addEventListener('click', (e) => {
    const accion = e.target.getAttribute('data-accion');
    const id = e.target.getAttribute('data-id');
    if (!accion) return;
    if (accion === 'editar-cat') {
      const cat = obtenerCategorias().find(c => c.id === id);
      if (!cat) return;
      document.getElementById('inputCategoriaId').value = cat.id;
      document.getElementById('inputNombreCategoria').value = cat.nombre;
      mostrarNotificacion('Edita y guarda la categoría', 'ok');
    } else if (accion === 'eliminar-cat') {
      if (!confirm('Eliminar categoría. Los productos no se borran pero quedarán sin categoría. ¿Continuar?')) return;
      eliminarCategoria(id);
      mostrarNotificacion('Categoría eliminada', 'ok');
      renderListaCategorias();
      llenarSelectCategorias();
      renderListaProductos();
    }
  });

  // historial filtros
  document.getElementById('botonFiltrarHistorial').addEventListener('click', () => {
    const tipo = document.getElementById('filtroTipo').value;
    const desde = document.getElementById('filtroDesde').value;
    const hasta = document.getElementById('filtroHasta').value;
    renderTablaHistorial({ tipo, desde, hasta });
  });

  // estadisticas actualizar
  document.getElementById('botonActualizarEstadisticas').addEventListener('click', renderEstadisticas);

  // registrar entrada (empleado)
  document.getElementById('formEntrada').addEventListener('submit', (ev) => {
    ev.preventDefault();
    try {
      const productoId = document.getElementById('selectProductoEntrada').value;
      const cantidad = Number(document.getElementById('inputCantidadEntrada').value);
      const nota = document.getElementById('inputNotaEntrada').value.trim();
      const sesion = obtenerSesionActiva();
      if (!sesion) { mostrarNotificacion('Sesión inválida', 'error'); return; }
      registrarMovimiento({ productoId, usuarioId: sesion.usuarioId, tipo: 'entrada', cantidad, nota });
      mostrarNotificacion('Entrada registrada', 'ok');
      document.getElementById('formEntrada').reset();
      renderTablaInventario();
      renderListaProductos();
    } catch (err) {
      mostrarNotificacion(err.message, 'error');
    }
  });

  // registrar salida (empleado)
  document.getElementById('formSalida').addEventListener('submit', (ev) => {
    ev.preventDefault();
    try {
      const productoId = document.getElementById('selectProductoSalida').value;
      const cantidad = Number(document.getElementById('inputCantidadSalida').value);
      const nota = document.getElementById('inputNotaSalida').value.trim();
      const sesion = obtenerSesionActiva();
      if (!sesion) { mostrarNotificacion('Sesión inválida', 'error'); return; }
      registrarMovimiento({ productoId, usuarioId: sesion.usuarioId, tipo: 'salida', cantidad, nota });
      mostrarNotificacion('Salida registrada', 'ok');
      document.getElementById('formSalida').reset();
      renderTablaInventario();
      renderListaProductos();
    } catch (err) {
      mostrarNotificacion(err.message, 'error');
    }
  });

  // tabla inventario (empleado) no acciones necesarias
}

/* -------------------- Formularios helpers -------------------- */

// limpiarFormularioProducto: limpia inputs del formulario de producto
function limpiarFormularioProducto() {
  document.getElementById('inputProductoId').value = '';
  document.getElementById('inputSku').value = '';
  document.getElementById('inputNombreProducto').value = '';
  document.getElementById('selectCategoriaProducto').value = '';
  document.getElementById('inputPrecio').value = '';
  document.getElementById('inputStock').value = '';
  document.getElementById('inputDescripcion').value = '';
}

// limpiarFormularioCategoria: limpia inputs del formulario de categoria
function limpiarFormularioCategoria() {
  document.getElementById('inputCategoriaId').value = '';
  document.getElementById('inputNombreCategoria').value = '';
}

/* -------------------- UI helpers: llenar selects -------------------- */

// llenarSelectCategorias: llena select de categorias en formulario producto
function llenarSelectCategorias() {
  const select = document.getElementById('selectCategoriaProducto');
  select.innerHTML = '<option value="">-- sin categoría --</option>';
  const categorias = obtenerCategorias();
  categorias.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = c.nombre;
    select.appendChild(opt);
  });
}

/* -------------------- Datos de prueba y arranque -------------------- */

// inicializarDatosDePrueba: crea usuarios, categorias, productos y movimientos de ejemplo
function inicializarDatosDePrueba() {
  // usuarios de ejemplo
  const usuarios = [
    { id: 'u_admin', nombre: 'Ana Admin', usuario: 'ana', contrasena: 'admin123', rol: 'admin' },
    { id: 'u_juan', nombre: 'Juan Empleado', usuario: 'juan', contrasena: 'emple123', rol: 'empleado' },
    { id: 'u_maria', nombre: 'María Emple', usuario: 'maria', contrasena: 'emple123', rol: 'empleado' }
  ];
  guardarUsuarios(usuarios);

  // categorias
  const categorias = [
    { id: 'c_bebidas', nombre: 'Bebidas' },
    { id: 'c_comestibles', nombre: 'Comestibles' },
    { id: 'c_limpieza', nombre: 'Limpieza' }
  ];
  guardarCategorias(categorias);

  // productos
  const productos = [
    { id: 'p1', sku: 'CAF-001', nombre: 'Café molido 500g', categoriaId: 'c_bebidas', precio: 12000, stock: 50, descripcion: 'Bolsa 500g' },
    { id: 'p2', sku: 'TEA-001', nombre: 'Té verde 100g', categoriaId: 'c_bebidas', precio: 8000, stock: 30, descripcion: '' },
    { id: 'p3', sku: 'PAN-001', nombre: 'Pan integral', categoriaId: 'c_comestibles', precio: 3000, stock: 20, descripcion: '' },
    { id: 'p4', sku: 'JAB-001', nombre: 'Jabón líquido 1L', categoriaId: 'c_limpieza', precio: 15000, stock: 10, descripcion: '' },
    { id: 'p5', sku: 'AZU-001', nombre: 'Azúcar 1kg', categoriaId: 'c_comestibles', precio: 4000, stock: 60, descripcion: '' }
  ];
  guardarProductos(productos);

  // movimientos de ejemplo
  const movimientos = [
    { id: 'm1', productoId: 'p1', usuarioId: 'u_juan', tipo: 'salida', cantidad: 2, fecha: new Date(Date.now()-86400000).toISOString(), nota: 'Venta mostrador' },
    { id: 'm2', productoId: 'p5', usuarioId: 'u_maria', tipo: 'entrada', cantidad: 20, fecha: new Date(Date.now()-43200000).toISOString(), nota: 'Compra proveedor' }
  ];
  guardarMovimientos(movimientos);

  // limpiar sesión
  localStorage.removeItem('invApp_sesionActiva');

  // renderizar
  llenarSelectCategorias();
  renderListaProductos();
  renderListaCategorias();
  renderTablaHistorial();
  renderSelectProductos('selectProductoEntrada');
  renderSelectProductos('selectProductoSalida');
  renderTablaInventario();
}

/* -------------------- Inicialización al cargar la página -------------------- */

document.addEventListener('DOMContentLoaded', () => {
  inicializarEventos();

  // si no hay datos de usuarios, inicializar datos de prueba automáticamente
  if (!leerDeLocal('usuarios', null)) {
    inicializarDatosDePrueba();
  }

  // llenar selects y render inicial
  llenarSelectCategorias();
  renderListaProductos();
  renderListaCategorias();
  renderTablaHistorial();
  renderSelectProductos('selectProductoEntrada');
  renderSelectProductos('selectProductoSalida');
  renderTablaInventario();

  // si hay sesión activa, cargar vista correspondiente
  if (obtenerSesionActiva()) {
    cargarVistasSegunRol();
  } else {
    renderLogin();
  }
});

/* -------------------- Notas finales y funciones de prueba -------------------- */
/*
  - Para probar rápido: en la consola del navegador ejecutar:
      inicializarDatosDePrueba()
    Luego iniciar sesión con ana/admin123 (admin) o juan/emple123 (empleado).

  - Recordatorio: las contraseñas están en texto plano solo para la demo.
  - Todas las claves en localStorage usan prefijo invApp_ (ej.: invApp_productos).
*/

