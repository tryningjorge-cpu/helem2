// Las 4 consultas de detección de fraude + creación de alertas
const Deteccion = (() => {

  const Q = {
    ciclo: `MATCH p = (c:Cuenta)-[:TRANSFIRIO*3..6]->(c)
WHERE all(n IN nodes(p) WHERE c.numero <= n.numero)
  AND size(reduce(s = [], n IN nodes(p)[1..] |
        CASE WHEN n IN s THEN s ELSE s + n END)) = length(p)
RETURN p AS path,
       [n IN nodes(p) | n.numero] AS ciclo,
       reduce(t = 0, r IN relationships(p) | t + r.total) AS dinero
ORDER BY dinero DESC`,

    disp: `MATCH p = (pe:Persona)-[:TITULAR_DE]->(c:Cuenta)-[:USA]->(d:Dispositivo)
WITH d, collect({cuenta:c.numero, persona:pe.nombre}) AS cs, collect(p) AS paths
WHERE size(cs) >= $min
RETURN d.id AS dispositivo, d.modelo AS modelo, cs, paths,
       [(d)-[:CONECTADO_DESDE]->(i:DireccionIP) | i.pais] AS paises,
       [pt = (d)-[:CONECTADO_DESDE]->(:DireccionIP) | pt] AS ips
ORDER BY size(cs) DESC`,

    ident: `MATCH (p:Persona)-[r:REGISTRA_TELEFONO|VIVE_EN]->(d)
WITH d, labels(d)[0] AS tipo, collect(DISTINCT p) AS ps,
     collect(DISTINCT p.nombre) AS noms, collect(r) AS rels
WHERE size(noms) > 1
RETURN tipo, coalesce(d.numero, d.calle, d.id) AS valor, d, ps, rels,
       [x IN ps | {id:x.id, nombre:x.nombre}] AS personas,
       [x IN ps | [(x)-[:TITULAR_DE]->(c:Cuenta) | c.numero]] AS cuentas`,

    ref: `MATCH p = (a:Persona)-[:REFERIDO_POR*2..5]->(o:Persona)
WHERE NOT (o)-[:REFERIDO_POR]->() AND NOT ()-[:REFERIDO_POR]->(a)
RETURN p AS path,
       [n IN nodes(p) | n.nombre] AS cadena,
       [n IN nodes(p) | [(n)-[:TITULAR_DE]->(c:Cuenta) | c.numero]] AS cuentas`
  };

  const flat = l => [...new Set(l.flat())].sort();

  async function ejecutar(tipo, min = 3) {
    const rows = await DB.leer(Q[tipo], tipo === 'disp' ? { min } : {});
    let hallazgos = [];

    if (tipo === 'ciclo') hallazgos = rows.map(r => {
      const cs = r.ciclo.slice(0, -1);
      const pares = r.ciclo.slice(0, -1).map((c, i) => [c, r.ciclo[i + 1]]);
      return { tipo: 'Ciclo de dinero', riesgo: 'Alto', titulo: [...cs, cs[0]].join(' → '),
        detalle: `El dinero da la vuelta: ${U.money(r.dinero)} movidos entre ${cs.length} cuentas`,
        cuentas: [...cs].sort(), pares, items: [r.path] };
    });

    if (tipo === 'disp') hallazgos = rows.map(r => {
      const ext = r.paises.filter(p => p && p !== 'México');
      const n = r.cs.length;
      return { tipo: 'Dispositivo compartido', riesgo: (n >= 4 || ext.length) ? 'Alto' : 'Medio',
        titulo: `${r.dispositivo} (${r.modelo}) usado por ${n} cuentas`,
        detalle: r.cs.map(x => `${x.cuenta} · ${x.persona}`).join(', ') + (ext.length ? ` · conexión desde ${ext.join(', ')}` : ''),
        cuentas: flat(r.cs.map(x => [x.cuenta])), pares: [], items: [r.paths, r.ips] };
    });

    if (tipo === 'ident') hallazgos = rows.map(r => ({
      tipo: 'Identidad repetida', riesgo: 'Medio',
      titulo: `${r.tipo === 'Telefono' ? 'Teléfono' : 'Dirección'} compartido: ${r.valor}`,
      detalle: 'Nombres distintos con el mismo dato: ' + r.personas.map(p => p.nombre).join(', '),
      cuentas: flat(r.cuentas), pares: [], items: [r.d, r.ps, r.rels]
    })).filter(h => h.cuentas.length);

    if (tipo === 'ref') hallazgos = rows.map(r => ({
      tipo: 'Cadena de referidos', riesgo: 'Medio',
      titulo: [...r.cadena].reverse().join(' → '),
      detalle: `Cadena de ${r.cadena.length} personas que se refirieron entre sí (cobro de bonos)`,
      cuentas: flat(r.cuentas), pares: [], items: [r.path]
    })).filter(h => h.cuentas.length);

    // Marca los que ya tienen alerta (mismo tipo y cuentas contenidas)
    const ex = await DB.leer(`MATCH (a:Alerta)-[:SOBRE]->(c:Cuenta)
      WITH a, collect(c.numero) AS cs RETURN a.id AS id, a.tipo AS tipo, cs`);
    hallazgos.forEach(h => {
      const e = ex.find(x => x.tipo === h.tipo && x.cs.length && x.cs.every(c => h.cuentas.includes(c)));
      h.existe = e ? e.id : null;
    });
    return { cypher: Q[tipo], hallazgos };
  }

  async function crearAlertas(hallazgos) {
    let n = 0;
    for (const h of hallazgos.filter(x => !x.existe && x.cuentas.length)) {
      const id = U.id('A');
      await DB.escribir(`CREATE (a:Alerta {id:$id, tipo:$tipo, nivel_riesgo:$riesgo, fecha:datetime(), estado:'Abierta', detalle:$detalle})
        WITH a UNWIND $cuentas AS num
        MATCH (c:Cuenta {numero:num}) CREATE (a)-[:SOBRE]->(c)`,
        { id, tipo: h.tipo, riesgo: h.riesgo, detalle: h.titulo + ' — ' + h.detalle, cuentas: h.cuentas });
      if (h.pares.length) await DB.escribir(`MATCH (a:Alerta {id:$id}) UNWIND $pares AS par
        MATCH (:Cuenta {numero:par[0]})-[:ENVIO]->(t:Transferencia)-[:RECIBIO]->(:Cuenta {numero:par[1]})
        MERGE (a)-[:DETECTADA_EN]->(t)`, { id, pares: h.pares });
      h.existe = id; n++;
    }
    return n;
  }

  return { Q, ejecutar, crearAlertas };
})();
