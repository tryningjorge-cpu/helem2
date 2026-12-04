// Login, menú según rol y acciones de los botones
const MENU = [
  ['dashboard', '📊'], ['deteccion', '🔍'], ['alertas', '🚨'], ['casos', '📁'],
  ['cuentas', '💳'], ['transferencias', '💸'], ['usuarios', '👤']
];
let actual = 'dashboard';

async function ir(id) {
  actual = id;
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.v === id));
  const main = $('#main');
  main.innerHTML = vacio('Cargando…');
  try { await Vistas[id].render(main); }
  catch (e) { main.innerHTML = `<div class="card error">Error: ${U.esc(e.message)}</div>`; }
}
App.refrescar = () => ir(actual);

function armarMenu() {
  $('#nav').innerHTML = MENU.filter(([id]) => !Vistas[id].permiso || App.can(Vistas[id].permiso))
    .map(([id, ic]) => `<button data-v="${id}">${ic}  ${Vistas[id].titulo}</button>`).join('');
  $('#who').innerHTML = `<b>${U.esc(App.user.nombre)}</b>${U.esc(App.user.rol)}`;
}

/* ---- Login ---- */
const estado = (ok, txt) => { const s = $('#l-status'); s.className = 'status ' + (ok ? 'ok' : 'bad'); s.querySelector('span').textContent = txt; };

DB.conectar().then(() => estado(true, 'Conectado a Neo4j Aura'))
  .catch(e => estado(false, 'Sin conexión: ' + e.message));

$('#login-form').onsubmit = async e => {
  e.preventDefault();
  const err = $('#l-err'); err.textContent = '';
  const u = $('#l-user').value.trim(), p = $('#l-pass').value;
  try {
    await DB.conectar();
    const r = await DB.leer(`MATCH (u:Usuario {usuario:$u})-[:TIENE_ROL]->(r:Rol)
      OPTIONAL MATCH (r)-[:PUEDE]->(p:Permiso)
      RETURN u.usuario AS usuario, u.nombre AS nombre, u.password_hash AS hash, u.activo AS activo, r.nombre AS rol, collect(p.clave) AS permisos`, { u });
    if (r.length && r[0].hash === 'PENDIENTE') return err.textContent = 'Faltan las contraseñas: ejecuta db/usuarios.cypher en Aura';
    if (!r.length || !r[0].activo || r[0].hash !== await U.hash(u, p)) return err.textContent = 'Usuario o contraseña incorrectos';
    App.user = r[0];
    $('#login-view').hidden = true; $('#app').hidden = false;
    $('#l-pass').value = '';
    armarMenu(); ir('dashboard');
  } catch (ex) { err.textContent = ex.message; }
};

$('#logout').onclick = () => { App.user = null; $('#app').hidden = true; $('#login-view').hidden = false; };
$('#nav').onclick = e => { const b = e.target.closest('button'); if (b) ir(b.dataset.v); };
$('#modal-x').onclick = U.cerrarModal;

/* ---- Acciones de botones (delegación de eventos) ---- */
const verRed = async (titulo, cypher, params) => {
  const body = U.modal(titulo, '<div id="mg" class="grafo"></div><div id="ml" class="leyenda"></div>');
  const rows = await DB.leer(cypher, params);
  const acc = Grafo.nuevo(); rows.forEach(r => Grafo.agregar(acc, r.p));
  Grafo.dibujar($('#mg', body), acc); Grafo.leyenda($('#ml', body), acc);
};

const Acciones = {
  detectar: d => detectar(d.t),
  async 'crear-alertas'() {
    const n = await Deteccion.crearAlertas(ultimaDeteccion.hallazgos);
    U.toast(n + ' alerta(s) creada(s)'); pintarDeteccion();
  },
  async descartar(d) {
    await DB.escribir(`MATCH (a:Alerta {id:$id}) SET a.estado='Descartada'`, { id: d.id }); App.refrescar();
  },
  async 'abrir-caso'() {
    const ids = [...document.querySelectorAll('.sel:checked')].map(x => x.value);
    if (!ids.length) return U.toast('Selecciona al menos una alerta', 'bad');
    await DB.escribir(`MATCH (u:Usuario {usuario:$u})
      CREATE (k:Caso {id:$kid, fecha_apertura:date(), estado:'Abierto', resolucion:''})-[:ASIGNADO_A]->(u)
      WITH k MATCH (a:Alerta) WHERE a.id IN $ids
      CREATE (k)-[:AGRUPA]->(a) SET a.estado = 'En caso'
      WITH DISTINCT a OPTIONAL MATCH (a)-[:SOBRE]->(c:Cuenta {estado:'Activa'})
      SET c.estado = 'En revisión'`, { u: App.user.usuario, kid: U.id('K'), ids });
    U.toast('Caso abierto'); ir('casos');
  },
  async 'guardar-caso'(d, btn) {
    const box = btn.closest('.caso'), estado = $('.k-estado', box).value, res = $('.k-res', box).value;
    if (estado === 'Cerrado' && !res.trim()) return U.toast('Escribe la resolución para cerrar el caso', 'bad');
    await DB.escribir(`MATCH (k:Caso {id:$id}) SET k.estado=$estado, k.resolucion=$res`, { id: d.id, estado, res });
    if (estado === 'Cerrado') {
      await DB.escribir(`MATCH (:Caso {id:$id})-[:AGRUPA]->(a:Alerta) SET a.estado='Cerrada'`, { id: d.id });
      await DB.escribir(`MATCH (:Caso {id:$id})-[:AGRUPA]->(:Alerta)-[:SOBRE]->(c:Cuenta {estado:'En revisión'}) SET c.estado='Activa'`, { id: d.id });
    }
    U.toast('Caso actualizado'); App.refrescar();
  },
  async 'bloquear-caso'(d) {
    if (!confirm('¿Bloquear todas las cuentas de este caso?')) return;
    const r = await DB.escribir(`MATCH (:Caso {id:$id})-[:AGRUPA]->(:Alerta)-[:SOBRE]->(c:Cuenta)
      SET c.estado='Bloqueada' RETURN count(DISTINCT c) AS n`, { id: d.id });
    U.toast(r[0].n + ' cuenta(s) bloqueada(s)'); App.refrescar();
  },
  'red-caso': d => verRed('Red del caso ' + d.id, `MATCH p=(c:Cuenta)-[:TITULAR_DE|USA|TRANSFIRIO*1..2]-(x)
    WHERE c.numero IN $n RETURN p`, { n: d.cuentas.split(',') }),
  'red-cuenta': d => verRed('Red de la cuenta ' + d.id, `MATCH p=(c:Cuenta {numero:$n})-[:TITULAR_DE|USA|REGISTRA_TELEFONO|VIVE_EN|TRANSFIRIO*1..3]-(x)
    RETURN p`, { n: d.id }),
  async 'estado-cuenta'(d) {
    await DB.escribir(`MATCH (c:Cuenta {numero:$n}) SET c.estado=$e`, { n: d.id, e: d.e });
    U.toast(`Cuenta ${d.id}: ${d.e}`); App.refrescar();
  },
  async 'toggle-usuario'(d) {
    await DB.escribir(`MATCH (u:Usuario {usuario:$u}) SET u.activo = NOT u.activo`, { u: d.id }); App.refrescar();
  }
};

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]');
  if (!b || !Acciones[b.dataset.act]) return;
  b.disabled = true;
  try { await Acciones[b.dataset.act](b.dataset, b); }
  catch (ex) { U.toast('Error: ' + ex.message, 'bad'); }
  finally { b.disabled = false; }
});

document.addEventListener('change', async e => {
  const s = e.target.closest('[data-chg="rol"]');
  if (!s) return;
  try {
    await DB.escribir(`MATCH (u:Usuario {usuario:$u})-[x:TIENE_ROL]->() DELETE x
      WITH u MATCH (r:Rol {nombre:$rol}) CREATE (u)-[:TIENE_ROL]->(r)`, { u: s.dataset.id, rol: s.value });
    U.toast('Rol actualizado');
  } catch (ex) { U.toast('Error: ' + ex.message, 'bad'); }
});
