// =====================================================================
//  PagaYa - Script de restricciones y datos de prueba (Neo4j / Cypher)
//  Ejecutar en Neo4j Aura > Query. Correr cada PASO por separado.
// =====================================================================


// ---------------------------------------------------------------------
// PASO 0. (Opcional) Borrar todo lo que haya en la instancia
// ---------------------------------------------------------------------
MATCH (n) DETACH DELETE n;


// ---------------------------------------------------------------------
// PASO 1. Restricciones (evitan duplicados y crean índices)
// ---------------------------------------------------------------------
CREATE CONSTRAINT cuenta_numero IF NOT EXISTS FOR (c:Cuenta) REQUIRE c.numero IS UNIQUE;
CREATE CONSTRAINT persona_id IF NOT EXISTS FOR (p:Persona) REQUIRE p.id IS UNIQUE;
CREATE CONSTRAINT telefono_numero IF NOT EXISTS FOR (t:Telefono) REQUIRE t.numero IS UNIQUE;
CREATE CONSTRAINT correo_dir IF NOT EXISTS FOR (c:Correo) REQUIRE c.direccion IS UNIQUE;
CREATE CONSTRAINT direccion_id IF NOT EXISTS FOR (d:Direccion) REQUIRE d.id IS UNIQUE;
CREATE CONSTRAINT dispositivo_id IF NOT EXISTS FOR (d:Dispositivo) REQUIRE d.id IS UNIQUE;
CREATE CONSTRAINT ip_ip IF NOT EXISTS FOR (i:DireccionIP) REQUIRE i.ip IS UNIQUE;
CREATE CONSTRAINT transferencia_id IF NOT EXISTS FOR (t:Transferencia) REQUIRE t.id IS UNIQUE;
CREATE CONSTRAINT tarjeta_id IF NOT EXISTS FOR (t:Tarjeta) REQUIRE t.id IS UNIQUE;
CREATE CONSTRAINT pago_folio IF NOT EXISTS FOR (p:Pago) REQUIRE p.folio IS UNIQUE;
CREATE CONSTRAINT comercio_id IF NOT EXISTS FOR (c:Comercio) REQUIRE c.id IS UNIQUE;
CREATE CONSTRAINT alerta_id IF NOT EXISTS FOR (a:Alerta) REQUIRE a.id IS UNIQUE;
CREATE CONSTRAINT caso_id IF NOT EXISTS FOR (c:Caso) REQUIRE c.id IS UNIQUE;
CREATE CONSTRAINT usuario_login IF NOT EXISTS FOR (u:Usuario) REQUIRE u.usuario IS UNIQUE;
CREATE CONSTRAINT rol_nombre IF NOT EXISTS FOR (r:Rol) REQUIRE r.nombre IS UNIQUE;
CREATE CONSTRAINT permiso_clave IF NOT EXISTS FOR (p:Permiso) REQUIRE p.clave IS UNIQUE;


// ---------------------------------------------------------------------
// PASO 2. Personas y sus datos de contacto
//   * P10, P11 y P12 comparten el mismo TELÉFONO y DIRECCIÓN
//     -> posible persona con varias identidades (fraude)
// ---------------------------------------------------------------------
UNWIND [
  {id:'P01', nombre:'Ana López',        nac:'1998-03-14', tel:'4271000001', correo:'ana.lopez@mail.com',     dir:'D01'},
  {id:'P02', nombre:'Bruno Hernández',  nac:'1995-07-22', tel:'4271000002', correo:'bruno.h@mail.com',       dir:'D02'},
  {id:'P03', nombre:'Carla Martínez',   nac:'2001-11-05', tel:'4271000003', correo:'carla.mtz@mail.com',     dir:'D03'},
  {id:'P04', nombre:'Diego Ramírez',    nac:'1990-01-30', tel:'4271000004', correo:'diego.r@mail.com',       dir:'D04'},
  {id:'P05', nombre:'Elena Torres',     nac:'1987-06-18', tel:'4271000005', correo:'elena.t@mail.com',       dir:'D05'},
  {id:'P06', nombre:'Fernando Ruiz',    nac:'1999-09-09', tel:'4271000006', correo:'fer.ruiz@mail.com',      dir:'D06'},
  {id:'P07', nombre:'Gabriela Sánchez', nac:'2000-12-01', tel:'4271000007', correo:'gaby.s@mail.com',        dir:'D07'},
  {id:'P08', nombre:'Héctor Morales',   nac:'1993-04-27', tel:'4271000008', correo:'hector.m@mail.com',      dir:'D08'},
  {id:'P09', nombre:'Isabel Castro',    nac:'1996-08-15', tel:'4271000009', correo:'isa.castro@mail.com',    dir:'D09'},
  {id:'P10', nombre:'Jorge Peña',       nac:'1994-02-11', tel:'4279999999', correo:'jorge.pena@mail.com',    dir:'D10'},
  {id:'P11', nombre:'Julio Peralta',    nac:'1994-02-12', tel:'4279999999', correo:'julio.peralta@mail.com', dir:'D10'},
  {id:'P12', nombre:'Javier Pardo',     nac:'1994-02-13', tel:'4279999999', correo:'javi.pardo@mail.com',    dir:'D10'}
] AS x
CREATE (p:Persona {id:x.id, nombre:x.nombre, fecha_nacimiento:date(x.nac), fecha_registro:date('2026-06-01')})
MERGE (t:Telefono {numero:x.tel})
MERGE (c:Correo {direccion:x.correo})
MERGE (d:Direccion {id:x.dir})
CREATE (p)-[:REGISTRA_TELEFONO]->(t),
       (p)-[:REGISTRA_CORREO]->(c),
       (p)-[:VIVE_EN]->(d);

// Completar los datos de las direcciones
UNWIND [
  {id:'D01', calle:'Av. Juárez 120',       colonia:'Centro',          cp:'76800'},
  {id:'D02', calle:'Calle Hidalgo 45',     colonia:'San Cayetano',    cp:'76806'},
  {id:'D03', calle:'Av. Central 300',      colonia:'Valle de Oro',    cp:'76802'},
  {id:'D04', calle:'Calle Morelos 18',     colonia:'La Rueda',        cp:'76804'},
  {id:'D05', calle:'Blvd. Hidalgo 900',    colonia:'Lomas de Guadalupe', cp:'76808'},
  {id:'D06', calle:'Calle Allende 7',      colonia:'Centro',          cp:'76800'},
  {id:'D07', calle:'Av. Universidad 55',   colonia:'Granjas Banthí',  cp:'76807'},
  {id:'D08', calle:'Calle Zaragoza 230',   colonia:'San Isidro',      cp:'76803'},
  {id:'D09', calle:'Av. Paseo Central 12', colonia:'Indeco',          cp:'76805'},
  {id:'D10', calle:'Privada Robles 3',     colonia:'El Sitio',        cp:'76809'}
] AS x
MATCH (d:Direccion {id:x.id})
SET d.calle = x.calle, d.colonia = x.colonia, d.cp = x.cp, d.ciudad = 'San Juan del Río';

// Programa de referidos: P11 y P12 fueron referidos por P10 (cadena sospechosa)
UNWIND [['P02','P01'],['P03','P01'],['P11','P10'],['P12','P11']] AS r
MATCH (a:Persona {id:r[0]}), (b:Persona {id:r[1]})
CREATE (a)-[:REFERIDO_POR {fecha:date('2026-07-01')}]->(b);


// ---------------------------------------------------------------------
// PASO 3. Cuentas, dispositivos e IPs
//   * DV09 lo usan 4 cuentas distintas (C10, C11, C12, C13) -> sospechoso
// ---------------------------------------------------------------------
UNWIND [
  {num:'C01', titular:'P01', tipo:'personal', saldo:5200,  disp:'DV01'},
  {num:'C02', titular:'P02', tipo:'personal', saldo:1800,  disp:'DV02'},
  {num:'C03', titular:'P03', tipo:'personal', saldo:950,   disp:'DV03'},
  {num:'C04', titular:'P04', tipo:'negocio',  saldo:23000, disp:'DV04'},
  {num:'C05', titular:'P05', tipo:'personal', saldo:7400,  disp:'DV05'},
  {num:'C06', titular:'P06', tipo:'personal', saldo:3100,  disp:'DV06'},
  {num:'C07', titular:'P07', tipo:'personal', saldo:640,   disp:'DV07'},
  {num:'C08', titular:'P08', tipo:'negocio',  saldo:15800, disp:'DV08'},
  {num:'C09', titular:'P09', tipo:'personal', saldo:2700,  disp:'DV08'},
  {num:'C10', titular:'P10', tipo:'personal', saldo:12000, disp:'DV09'},
  {num:'C11', titular:'P11', tipo:'personal', saldo:9800,  disp:'DV09'},
  {num:'C12', titular:'P12', tipo:'personal', saldo:11500, disp:'DV09'},
  {num:'C13', titular:'P10', tipo:'personal', saldo:4300,  disp:'DV09'}
] AS x
MATCH (p:Persona {id:x.titular})
CREATE (c:Cuenta {numero:x.num, tipo:x.tipo, saldo:x.saldo, estado:'Activa', fecha_apertura:date('2026-06-01')})
CREATE (p)-[:TITULAR_DE {desde:date('2026-06-01')}]->(c)
MERGE (d:Dispositivo {id:x.disp})
CREATE (c)-[:USA {primer_uso:datetime('2026-06-01T10:00:00'), ultimo_uso:datetime('2026-11-20T18:00:00')}]->(d);

// Datos de dispositivos
UNWIND [
  {id:'DV01', modelo:'Samsung A54',   so:'Android'}, {id:'DV02', modelo:'iPhone 13',   so:'iOS'},
  {id:'DV03', modelo:'Xiaomi Redmi 12', so:'Android'}, {id:'DV04', modelo:'iPhone 15', so:'iOS'},
  {id:'DV05', modelo:'Motorola G84',  so:'Android'}, {id:'DV06', modelo:'Samsung S23', so:'Android'},
  {id:'DV07', modelo:'iPhone 12',     so:'iOS'},     {id:'DV08', modelo:'Huawei P30',  so:'Android'},
  {id:'DV09', modelo:'Xiaomi Poco X5', so:'Android'}
] AS x
MATCH (d:Dispositivo {id:x.id})
SET d.modelo = x.modelo, d.sistema_operativo = x.so;

// Conexiones de dispositivos a IPs (DV09 se conecta desde una IP extranjera)
UNWIND [
  ['DV01','187.190.10.1','México'], ['DV02','187.190.10.2','México'], ['DV03','187.190.10.3','México'],
  ['DV04','187.190.10.4','México'], ['DV05','187.190.10.5','México'], ['DV06','187.190.10.6','México'],
  ['DV07','187.190.10.7','México'], ['DV08','187.190.10.8','México'],
  ['DV09','187.190.10.9','México'], ['DV09','45.77.120.33','Países Bajos']
] AS x
MATCH (d:Dispositivo {id:x[0]})
MERGE (ip:DireccionIP {ip:x[1]}) ON CREATE SET ip.pais = x[2]
CREATE (d)-[:CONECTADO_DESDE {fecha:datetime('2026-11-15T12:00:00')}]->(ip);


// ---------------------------------------------------------------------
// PASO 4. Transferencias
//   * Normales entre amigos/negocios
//   * ANILLO 1: C10 -> C11 -> C12 -> C13 -> C10 (dinero que da la vuelta)
//   * ANILLO 2: C05 -> C06 -> C07 -> C05
//   La relación TRANSFIRIO (atajo) acumula total y veces.
// ---------------------------------------------------------------------
UNWIND [
  {id:'T001', de:'C01', a:'C02', monto:350,   f:'2026-11-01T09:15:00', concepto:'Comida'},
  {id:'T002', de:'C02', a:'C03', monto:200,   f:'2026-11-02T13:40:00', concepto:'Cine'},
  {id:'T003', de:'C03', a:'C01', monto:150,   f:'2026-11-03T20:05:00', concepto:'Uber'},
  {id:'T004', de:'C01', a:'C04', monto:1200,  f:'2026-11-04T11:00:00', concepto:'Renta local'},
  {id:'T005', de:'C08', a:'C09', monto:800,   f:'2026-11-05T17:30:00', concepto:'Nómina'},
  {id:'T006', de:'C04', a:'C08', monto:2500,  f:'2026-11-06T10:10:00', concepto:'Proveedor'},
  {id:'T007', de:'C02', a:'C01', monto:350,   f:'2026-11-07T08:45:00', concepto:'Préstamo'},
  {id:'T008', de:'C09', a:'C04', monto:300,   f:'2026-11-08T19:20:00', concepto:'Compra'},
  // Anillo 1 (mismo día, montos casi iguales, en minutos)
  {id:'T101', de:'C10', a:'C11', monto:9500,  f:'2026-11-18T02:01:00', concepto:'Pago'},
  {id:'T102', de:'C11', a:'C12', monto:9400,  f:'2026-11-18T02:07:00', concepto:'Pago'},
  {id:'T103', de:'C12', a:'C13', monto:9300,  f:'2026-11-18T02:12:00', concepto:'Pago'},
  {id:'T104', de:'C13', a:'C10', monto:9200,  f:'2026-11-18T02:18:00', concepto:'Pago'},
  {id:'T105', de:'C10', a:'C11', monto:9100,  f:'2026-11-19T02:03:00', concepto:'Pago'},
  {id:'T106', de:'C11', a:'C12', monto:9000,  f:'2026-11-19T02:09:00', concepto:'Pago'},
  {id:'T107', de:'C12', a:'C13', monto:8900,  f:'2026-11-19T02:15:00', concepto:'Pago'},
  {id:'T108', de:'C13', a:'C10', monto:8800,  f:'2026-11-19T02:20:00', concepto:'Pago'},
  // Anillo 2
  {id:'T201', de:'C05', a:'C06', monto:4000,  f:'2026-11-20T23:10:00', concepto:'Varios'},
  {id:'T202', de:'C06', a:'C07', monto:3900,  f:'2026-11-20T23:25:00', concepto:'Varios'},
  {id:'T203', de:'C07', a:'C05', monto:3800,  f:'2026-11-20T23:40:00', concepto:'Varios'}
] AS x
MATCH (o:Cuenta {numero:x.de}), (d:Cuenta {numero:x.a})
CREATE (o)-[:ENVIO]->(t:Transferencia {id:x.id, monto:x.monto, fecha:datetime(x.f), concepto:x.concepto, estado:'Completada'})-[:RECIBIO]->(d)
MERGE (o)-[r:TRANSFIRIO]->(d)
  ON CREATE SET r.total = x.monto, r.veces = 1
  ON MATCH SET r.total = r.total + x.monto, r.veces = r.veces + 1;


// ---------------------------------------------------------------------
// PASO 5. Comercios, tarjetas y pagos
// ---------------------------------------------------------------------
UNWIND [
  {id:'M01', nombre:'Oxxo Centro',          giro:'Tienda de conveniencia'},
  {id:'M02', nombre:'Cinépolis Plaza',      giro:'Entretenimiento'},
  {id:'M03', nombre:'Farmacia del Ahorro',  giro:'Farmacia'},
  {id:'M04', nombre:'ElectroMax Online',    giro:'Electrónica'}
] AS x
CREATE (:Comercio {id:x.id, nombre:x.nombre, giro:x.giro});

UNWIND [
  {id:'TJ01', cuenta:'C01', u4:'4417', banco:'BBVA',      tipo:'débito'},
  {id:'TJ02', cuenta:'C02', u4:'1290', banco:'Banorte',   tipo:'débito'},
  {id:'TJ03', cuenta:'C05', u4:'7781', banco:'Santander', tipo:'crédito'},
  {id:'TJ04', cuenta:'C10', u4:'3355', banco:'HSBC',      tipo:'crédito'},
  {id:'TJ05', cuenta:'C11', u4:'3355', banco:'HSBC',      tipo:'crédito'}
] AS x
MATCH (c:Cuenta {numero:x.cuenta})
CREATE (t:Tarjeta {id:x.id, ultimos4:x.u4, banco:x.banco, tipo:x.tipo})-[:VINCULADA_A]->(c);

UNWIND [
  {folio:'PG001', cuenta:'C01', tarjeta:'TJ01', comercio:'M01', monto:85,    f:'2026-11-02T08:30:00'},
  {folio:'PG002', cuenta:'C02', tarjeta:'TJ02', comercio:'M02', monto:240,   f:'2026-11-02T19:00:00'},
  {folio:'PG003', cuenta:'C05', tarjeta:'TJ03', comercio:'M03', monto:430,   f:'2026-11-10T12:15:00'},
  {folio:'PG004', cuenta:'C10', tarjeta:'TJ04', comercio:'M04', monto:18999, f:'2026-11-21T03:05:00'},
  {folio:'PG005', cuenta:'C11', tarjeta:'TJ05', comercio:'M04', monto:18999, f:'2026-11-21T03:07:00'}
] AS x
MATCH (c:Cuenta {numero:x.cuenta}), (t:Tarjeta {id:x.tarjeta}), (m:Comercio {id:x.comercio})
CREATE (c)-[:REALIZO]->(p:Pago {folio:x.folio, monto:x.monto, fecha:datetime(x.f)})
CREATE (p)-[:A_COMERCIO]->(m), (p)-[:CON_TARJETA]->(t);


// ---------------------------------------------------------------------
// PASO 6. Personal del sistema: roles, permisos y usuarios
//   Las contraseñas reales se guardarán cifradas con bcrypt desde Python.
//   Aquí van marcadores temporales que el programa reemplazará.
// ---------------------------------------------------------------------
UNWIND [
  {clave:'ver_cuentas',        desc:'Consultar cuentas y personas'},
  {clave:'registrar_transfer', desc:'Registrar transferencias y pagos'},
  {clave:'ejecutar_deteccion', desc:'Ejecutar las consultas de detección de fraude'},
  {clave:'gestionar_alertas',  desc:'Crear y cerrar alertas'},
  {clave:'gestionar_casos',    desc:'Abrir, asignar y cerrar casos'},
  {clave:'bloquear_cuentas',   desc:'Bloquear o desbloquear cuentas'},
  {clave:'admin_usuarios',     desc:'Administrar usuarios y roles'}
] AS x
CREATE (:Permiso {clave:x.clave, descripcion:x.desc});

UNWIND [
  {rol:'Administrador',      permisos:['ver_cuentas','registrar_transfer','ejecutar_deteccion','gestionar_alertas','gestionar_casos','bloquear_cuentas','admin_usuarios']},
  {rol:'Analista de fraude', permisos:['ver_cuentas','ejecutar_deteccion','gestionar_alertas','gestionar_casos','bloquear_cuentas']},
  {rol:'Soporte',            permisos:['ver_cuentas','registrar_transfer']}
] AS x
CREATE (r:Rol {nombre:x.rol})
WITH r, x
UNWIND x.permisos AS clave
MATCH (p:Permiso {clave:clave})
CREATE (r)-[:PUEDE]->(p);

UNWIND [
  {usuario:'admin',    nombre:'Administrador General', rol:'Administrador'},
  {usuario:'analista', nombre:'Analista de Fraude 1',  rol:'Analista de fraude'},
  {usuario:'soporte',  nombre:'Agente de Soporte 1',   rol:'Soporte'}
] AS x
MATCH (r:Rol {nombre:x.rol})
CREATE (u:Usuario {usuario:x.usuario, nombre:x.nombre, password_hash:'PENDIENTE', activo:true})-[:TIENE_ROL]->(r);


// ---------------------------------------------------------------------
// PASO 7. Una alerta y un caso de ejemplo (el resto los genera el programa)
// ---------------------------------------------------------------------
MATCH (c:Cuenta {numero:'C05'}), (t:Transferencia {id:'T201'}), (u:Usuario {usuario:'analista'})
CREATE (a:Alerta {id:'A001', tipo:'Ciclo de dinero', nivel_riesgo:'Alto', fecha:datetime('2026-11-21T08:00:00'), estado:'Abierta'})
CREATE (a)-[:SOBRE]->(c), (a)-[:DETECTADA_EN]->(t)
CREATE (k:Caso {id:'K001', fecha_apertura:date('2026-11-21'), estado:'En investigación', resolucion:''})
CREATE (k)-[:AGRUPA]->(a), (k)-[:ASIGNADO_A]->(u);


// =====================================================================
//  CONSULTAS DE PRUEBA (las que usará el programa)
// =====================================================================

// Ver todo el grafo
MATCH (n) OPTIONAL MATCH (n)-[r]->(m) RETURN n, r, m;

// 1) Ciclos de dinero: dinero que sale de una cuenta y regresa a ella (3 a 6 saltos)
MATCH p = (c:Cuenta)-[:TRANSFIRIO*3..6]->(c)
WHERE all(n IN nodes(p) WHERE c.numero <= n.numero)          // cada anillo una sola vez
  AND size(reduce(s = [], n IN nodes(p)[1..] |
        CASE WHEN n IN s THEN s ELSE s + n END)) = length(p)     // sin repetir cuentas
RETURN [n IN nodes(p) | n.numero] AS ciclo,
       reduce(t = 0, r IN relationships(p) | t + r.total) AS dinero_movido
ORDER BY dinero_movido DESC;

// 2) Dispositivos usados por varias cuentas
MATCH (c:Cuenta)-[:USA]->(d:Dispositivo)
WITH d, collect(c.numero) AS cuentas
WHERE size(cuentas) > 1
RETURN d.id AS dispositivo, d.modelo AS modelo, cuentas, size(cuentas) AS total
ORDER BY total DESC;

// 3) Personas distintas que comparten teléfono o dirección
MATCH (p1:Persona)-[:REGISTRA_TELEFONO|VIVE_EN]->(dato)<-[:REGISTRA_TELEFONO|VIVE_EN]-(p2:Persona)
WHERE p1.id < p2.id
RETURN p1.nombre AS persona_1, p2.nombre AS persona_2,
       collect(DISTINCT labels(dato)[0]) AS comparten
ORDER BY size(comparten) DESC;

// 4) Anillo completo alrededor de una cuenta sospechosa (para dibujarlo en la demo)
MATCH p = (c:Cuenta {numero:'C10'})-[:TITULAR_DE|USA|REGISTRA_TELEFONO|VIVE_EN|TRANSFIRIO*1..3]-(x)
RETURN p;

// 5) Cadena de referidos de una persona (a cualquier profundidad)
MATCH p = (:Persona {id:'P12'})-[:REFERIDO_POR*]->(origen:Persona)
RETURN [n IN nodes(p) | n.nombre] AS cadena;
