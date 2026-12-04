// Pantallas de la aplicación
const $ = (s, r = document) => r.querySelector(s);
const App = { user: null, can: p => !!App.user && App.user.permisos.includes(p), refrescar: null };
const Vistas = {};

const vacio = (t) => `<div class="empty">${t}</div>`;

/* ---------------- PANEL ---------------- */
Vistas.dashboard = {
  titulo: 'Panel', permiso: null,
  async render(root) {
    root.innerHTML = `<h1>Panel</h1><div class="stats" id="stats"></div>
      <div class="card"><h2>Red de cuentas, transferencias y dispositivos</h2><div id="g" class="grafo"></div><div id="leg" class="leyenda"></div></div>`;
    const [s] = await DB.leer(`
      CALL { MATCH (c:Cuenta) RETURN count(c) AS cuentas }
      CALL { MATCH (c:Cuenta {estado:'Bloqueada'}) RETURN count(c) AS bloqueadas }
      CALL { MATCH (a:Alerta {estado:'Abierta'}) RETURN count(a) AS alertas }
      CALL { MATCH (k:Caso) WHERE k.estado <> 'Cerrado' RETURN count(k) AS casos }
      CALL { MATCH (t:Transferencia) RETURN count(t) AS transferencias }
      RETURN cuentas, bloqueadas, alertas, casos, transferencias`);
    $('#stats').innerHTML = [['Cuentas', s.cuentas], ['Transferencias', s.transferencias], ['Alertas abiertas', s.alertas, s.alertas > 0],
      ['Casos activos', s.casos], ['Cuentas bloqueadas', s.bloqueadas]]
      .map(([t, v, bad]) => `<div class="stat ${bad ? 'bad' : ''}"><b>${v}</b><span>${t}</span></div>`).join('');
    const [tr, us] = await Promise.all([
      DB.leer('MATCH p=(a:Cuenta)-[:TRANSFIRIO]->(b:Cuenta) RETURN p'),
      DB.leer('MATCH p=(c:Cuenta)-[:USA]->(d:Dispositivo) RETURN p')]);
    const acc = Grafo.nuevo();
    [...tr, ...us].forEach(r => Grafo.agregar(acc, r.p));
    Grafo.dibujar($('#g'), acc); Grafo.leyenda($('#leg'), acc);
  }
};

/* ---------------- DETECCIÓN ---------------- */
Vistas.deteccion = {
  titulo: 'Detección', permiso: 'ejecutar_deteccion',
  async render(root) {
    root.innerHTML = `<h1>Detección de fraude</h1>
      <div class="card toolbar">
        <button class="btn primary" data-act="detectar" data-t="ciclo">1 · Ciclos de dinero</button>
        <button class="btn primary" data-act="detectar" data-t="disp">2 · Dispositivos compartidos</button>
        <button class="btn primary" data-act="detectar" data-t="ident">3 · Identidades repetidas</button>
        <button class="btn primary" data-act="detectar" data-t="ref">4 · Cadenas de referidos</button>
        <label>Mín. cuentas por dispositivo<input id="min" type="number" min="2" value="3"></label>
      </div><div id="res">${vacio('Elige un patrón para ejecutar la consulta en Neo4j.')}</div>`;
  }
};
let ultimaDeteccion = null;
async function detectar(tipo) {
  const res = $('#res');
  res.innerHTML = vacio('Consultando Neo4j…');
  const r = await Deteccion.ejecutar(tipo, Number($('#min').value) || 3);
  ultimaDeteccion = r;
  pintarDeteccion();
}
function pintarDeteccion() {
  const { cypher, hallazgos } = ultimaDeteccion;
  const nuevos = hallazgos.filter(h => !h.existe).length;
  $('#res').innerHTML = `<div class="split">
    <div><h2>${hallazgos.length} hallazgo(s)</h2>
      ${hallazgos.map(h => `<div class="hall ${h.existe ? 'existe' : 'nuevo'}">
        <div class="row">${U.badge(h.riesgo)} <span class="t">${U.esc(h.titulo)}</span></div>
        <div class="muted">${U.esc(h.detalle)}</div>
        <div class="chips">${h.cuentas.map(c => `<span>${U.esc(c)}</span>`).join('')}</div>
        <div class="muted">${h.existe ? 'Ya tiene alerta: ' + U.esc(h.existe) : 'Sin alerta todavía'}</div></div>`).join('') || vacio('Sin hallazgos')}
      ${App.can('gestionar_alertas') && nuevos ? `<button class="btn danger" data-act="crear-alertas">Generar ${nuevos} alerta(s)</button>` : ''}
    </div>
    <div><div id="g" class="grafo"></div><div id="leg" class="leyenda"></div></div></div>
    <details class="card"><summary>Ver consulta Cypher</summary><pre>${U.esc(cypher)}</pre></details>`;
  const acc = Grafo.nuevo();
  hallazgos.forEach(h => Grafo.agregar(acc, h.items));
  Grafo.dibujar($('#g'), acc, { resaltar: true }); Grafo.leyenda($('#leg'), acc);
}

/* ---------------- ALERTAS ---------------- */
Vistas.alertas = {
  titulo: 'Alertas', permiso: 'gestionar_alertas',
  async render(root) {
    const rows = await DB.leer(`MATCH (a:Alerta)
      OPTIONAL MATCH (a)-[:SOBRE]->(c:Cuenta) OPTIONAL MATCH (k:Caso)-[:AGRUPA]->(a)
      RETURN a.id AS id, a.tipo AS tipo, a.nivel_riesgo AS riesgo, toString(a.fecha) AS fecha, a.estado AS estado,
             a.detalle AS detalle, collect(DISTINCT c.numero) AS cuentas, collect(DISTINCT k.id) AS casos
      ORDER BY a.fecha DESC`);
    root.innerHTML = `<h1>Alertas</h1><div class="card">
      ${App.can('gestionar_casos') ? '<div class="row" style="margin-bottom:10px"><button class="btn primary" data-act="abrir-caso">Abrir caso con las seleccionadas</button></div>' : ''}
      <div class="tbl"><table><thead><tr><th></th><th>ID</th><th>Tipo</th><th>Riesgo</th><th>Cuentas</th><th>Estado</th><th>Caso</th><th></th></tr></thead><tbody>
      ${rows.map(a => `<tr><td>${a.estado === 'Abierta' ? `<input type="checkbox" class="sel" value="${U.esc(a.id)}" style="width:auto">` : ''}</td>
        <td>${U.esc(a.id)}</td><td>${U.esc(a.tipo)}<div class="muted">${U.esc(a.detalle || '')}</div></td><td>${U.badge(a.riesgo)}</td>
        <td>${a.cuentas.map(U.esc).join(', ')}</td><td>${U.badge(a.estado)}</td><td>${a.casos.map(U.esc).join(', ')}</td>
        <td>${a.estado === 'Abierta' ? `<button class="btn sm" data-act="descartar" data-id="${U.esc(a.id)}">Descartar</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div>${rows.length ? '' : vacio('No hay alertas. Ejecuta una detección.')}</div>`;
  }
};

/* ---------------- CASOS ---------------- */
Vistas.casos = {
  titulo: 'Casos', permiso: 'gestionar_casos',
  async render(root) {
    const rows = await DB.leer(`MATCH (k:Caso)
      OPTIONAL MATCH (k)-[:ASIGNADO_A]->(u:Usuario) OPTIONAL MATCH (k)-[:AGRUPA]->(a:Alerta)
      OPTIONAL MATCH (a)-[:SOBRE]->(c:Cuenta)
      RETURN k.id AS id, toString(k.fecha_apertura) AS fecha, k.estado AS estado, k.resolucion AS resolucion, u.nombre AS analista,
             collect(DISTINCT {id:a.id, tipo:a.tipo}) AS alertas, collect(DISTINCT {numero:c.numero, estado:c.estado}) AS cuentas
      ORDER BY k.fecha_apertura DESC, k.id DESC`);
    root.innerHTML = `<h1>Casos</h1>` + (rows.map(k => {
      const al = k.alertas.filter(a => a.id), cu = k.cuentas.filter(c => c.numero);
      const cerrado = k.estado === 'Cerrado';
      return `<div class="caso" data-caso="${U.esc(k.id)}">
        <div class="caso-head"><div><b>${U.esc(k.id)}</b> · ${U.esc(k.fecha)} · ${U.esc(k.analista || 'Sin asignar')}</div>${U.badge(k.estado)}</div>
        <div class="chips">${al.map(a => `<span>${U.esc(a.id)} · ${U.esc(a.tipo)}</span>`).join('')}</div>
        <div class="muted">Cuentas: ${cu.map(c => `${U.esc(c.numero)} (${U.esc(c.estado)})`).join(', ') || '—'}</div>
        <div class="form-grid" style="margin:10px 0">
          <label>Estado<select class="k-estado" ${cerrado ? 'disabled' : ''}>${['Abierto', 'En investigación', 'Cerrado'].map(e => `<option ${e === k.estado ? 'selected' : ''}>${e}</option>`).join('')}</select></label>
          <label>Resolución<input class="k-res" value="${U.esc(k.resolucion || '')}" ${cerrado ? 'disabled' : ''}></label></div>
        <div class="row">
          <button class="btn sm" data-act="red-caso" data-id="${U.esc(k.id)}" data-cuentas="${U.esc(cu.map(c => c.numero).join(','))}">Ver red</button>
          ${cerrado ? '' : `<button class="btn sm primary" data-act="guardar-caso" data-id="${U.esc(k.id)}">Guardar</button>`}
          ${cerrado || !App.can('bloquear_cuentas') ? '' : `<button class="btn sm danger" data-act="bloquear-caso" data-id="${U.esc(k.id)}">Bloquear cuentas del caso</button>`}
        </div></div>`;
    }).join('') || `<div class="card">${vacio('No hay casos. Abre uno desde Alertas.')}</div>`);
  }
};

/* ---------------- CUENTAS ---------------- */
Vistas.cuentas = {
  titulo: 'Cuentas', permiso: 'ver_cuentas',
  async render(root) {
    const rows = await DB.leer(`MATCH (p:Persona)-[:TITULAR_DE]->(c:Cuenta)
      RETURN c.numero AS numero, p.nombre AS titular, c.tipo AS tipo, c.saldo AS saldo, c.estado AS estado
      ORDER BY c.numero`);
    root.innerHTML = `<h1>Cuentas</h1><div class="card">
      <div class="form-grid" style="margin-bottom:10px"><label>Buscar<input id="q" placeholder="Número o titular"></label>
      <label>Estado<select id="fe"><option value="">Todos</option><option>Activa</option><option>En revisión</option><option>Bloqueada</option></select></label></div>
      <div class="tbl"><table><thead><tr><th>Cuenta</th><th>Titular</th><th>Tipo</th><th>Saldo</th><th>Estado</th><th></th></tr></thead><tbody id="tb"></tbody></table></div></div>`;
    const pintar = () => {
      const q = $('#q').value.toLowerCase(), fe = $('#fe').value;
      $('#tb').innerHTML = rows.filter(r => (!fe || r.estado === fe) && (r.numero + r.titular).toLowerCase().includes(q)).map(r => `<tr>
        <td>${U.esc(r.numero)}</td><td>${U.esc(r.titular)}</td><td>${U.esc(r.tipo)}</td><td>${U.money(r.saldo)}</td><td>${U.badge(r.estado)}</td>
        <td class="row"><button class="btn sm" data-act="red-cuenta" data-id="${U.esc(r.numero)}">Ver red</button>
        ${App.can('bloquear_cuentas') ? (r.estado === 'Bloqueada'
          ? `<button class="btn sm" data-act="estado-cuenta" data-id="${U.esc(r.numero)}" data-e="Activa">Desbloquear</button>`
          : `<button class="btn sm danger" data-act="estado-cuenta" data-id="${U.esc(r.numero)}" data-e="Bloqueada">Bloquear</button>`) : ''}</td></tr>`).join('');
    };
    $('#q').oninput = pintar; $('#fe').onchange = pintar; pintar();
  }
};

/* ---------------- TRANSFERENCIAS ---------------- */
Vistas.transferencias = {
  titulo: 'Registrar movimiento', permiso: 'registrar_transfer',
  async render(root) {
    const [cs, tr] = await Promise.all([
      DB.leer('MATCH (c:Cuenta) WHERE c.estado <> "Bloqueada" RETURN c.numero AS n, c.saldo AS saldo ORDER BY n'),
      DB.leer(`MATCH (o:Cuenta)-[:ENVIO]->(t:Transferencia)-[:RECIBIO]->(d:Cuenta)
        RETURN t.id AS id, o.numero AS de, d.numero AS a, t.monto AS monto, toString(t.fecha) AS fecha, t.concepto AS concepto
        ORDER BY t.fecha DESC LIMIT 12`)]);
    const op = cs.map(c => `<option value="${U.esc(c.n)}">${U.esc(c.n)} · ${U.money(c.saldo)}</option>`).join('');
    root.innerHTML = `<h1>Registrar transferencia</h1><form id="tf" class="card form-grid">
      <label>Origen<select id="t-de">${op}</select></label><label>Destino<select id="t-a">${op}</select></label>
      <label>Monto<input id="t-m" type="number" min="1" step="0.01" required></label><label>Concepto<input id="t-c" required></label>
      <button class="btn primary" type="submit">Registrar</button></form>
      <div class="card"><h2>Últimos movimientos</h2><div class="tbl"><table><thead><tr><th>ID</th><th>De</th><th>A</th><th>Monto</th><th>Fecha</th><th>Concepto</th></tr></thead><tbody>
      ${tr.map(t => `<tr><td>${U.esc(t.id)}</td><td>${U.esc(t.de)}</td><td>${U.esc(t.a)}</td><td>${U.money(t.monto)}</td><td>${U.fecha(t.fecha)}</td><td>${U.esc(t.concepto)}</td></tr>`).join('')}
      </tbody></table></div></div>`;
    $('#tf').onsubmit = async e => {
      e.preventDefault();
      const de = $('#t-de').value, a = $('#t-a').value, monto = Number($('#t-m').value);
      if (de === a) return U.toast('Origen y destino deben ser distintos', 'bad');
      const r = await DB.escribir(`MATCH (o:Cuenta {numero:$de}), (d:Cuenta {numero:$a})
        WHERE o.estado <> 'Bloqueada' AND d.estado <> 'Bloqueada' AND o.saldo >= $monto
        SET o.saldo = o.saldo - $monto, d.saldo = d.saldo + $monto
        CREATE (o)-[:ENVIO]->(t:Transferencia {id:$id, monto:$monto, fecha:datetime(), concepto:$concepto, estado:'Completada'})-[:RECIBIO]->(d)
        MERGE (o)-[r:TRANSFIRIO]->(d)
          ON CREATE SET r.total = $monto, r.veces = 1
          ON MATCH SET r.total = r.total + $monto, r.veces = r.veces + 1
        RETURN t.id AS id`, { de, a, monto, concepto: $('#t-c').value, id: U.id('T') });
      if (!r.length) return U.toast('Saldo insuficiente o cuenta bloqueada', 'bad');
      U.toast('Transferencia ' + r[0].id + ' registrada'); App.refrescar();
    };
  }
};

/* ---------------- USUARIOS ---------------- */
Vistas.usuarios = {
  titulo: 'Usuarios', permiso: 'admin_usuarios',
  async render(root) {
    const [us, roles] = await Promise.all([
      DB.leer('MATCH (u:Usuario)-[:TIENE_ROL]->(r:Rol) RETURN u.usuario AS usuario, u.nombre AS nombre, u.activo AS activo, r.nombre AS rol ORDER BY usuario'),
      DB.leer('MATCH (r:Rol) RETURN r.nombre AS n ORDER BY n')]);
    const ro = sel => roles.map(r => `<option ${r.n === sel ? 'selected' : ''}>${U.esc(r.n)}</option>`).join('');
    root.innerHTML = `<h1>Usuarios</h1><div class="card"><div class="tbl"><table><thead><tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Activo</th><th></th></tr></thead><tbody>
      ${us.map(u => `<tr><td>${U.esc(u.usuario)}</td><td>${U.esc(u.nombre)}</td>
        <td><select data-chg="rol" data-id="${U.esc(u.usuario)}" ${u.usuario === App.user.usuario ? 'disabled' : ''}>${ro(u.rol)}</select></td>
        <td>${u.activo ? U.badge('Activa').replace('Activa', 'Sí') : U.badge('Cerrado').replace('Cerrado', 'No')}</td>
        <td>${u.usuario === App.user.usuario ? '' : `<button class="btn sm" data-act="toggle-usuario" data-id="${U.esc(u.usuario)}">${u.activo ? 'Desactivar' : 'Activar'}</button>`}</td></tr>`).join('')}
      </tbody></table></div></div>
      <form id="nu" class="card form-grid"><label>Usuario<input id="n-u" required></label><label>Nombre<input id="n-n" required></label>
      <label>Contraseña<input id="n-p" type="password" minlength="6" required></label><label>Rol<select id="n-r">${ro()}</select></label>
      <button class="btn primary" type="submit">Crear usuario</button></form>`;
    $('#nu').onsubmit = async e => {
      e.preventDefault();
      const u = $('#n-u').value.trim();
      try {
        await DB.escribir(`MATCH (r:Rol {nombre:$rol}) CREATE (:Usuario {usuario:$u, nombre:$n, password_hash:$h, activo:true})-[:TIENE_ROL]->(r)`,
          { rol: $('#n-r').value, u, n: $('#n-n').value, h: await U.hash(u, $('#n-p').value) });
        U.toast('Usuario creado'); App.refrescar();
      } catch (err) { U.toast('No se pudo crear (¿ya existe?)', 'bad'); }
    };
  }
};
