// Conexión a Neo4j Aura (driver oficial para navegador, por WebSocket)
const DB = (() => {
  let driver = null;

  async function conectar() {
    const c = window.PAGAYA_CONFIG;
    if (!c) throw new Error('Falta js/config.js (copia js/config.example.js y pon tus datos de Aura)');
    if (!driver) driver = neo4j.driver(c.uri, neo4j.auth.basic(c.user, c.password), { disableLosslessIntegers: true });
    await driver.verifyConnectivity();
  }

  async function ejecutar(cypher, params, escribir) {
    const c = window.PAGAYA_CONFIG;
    const s = driver.session(c.database ? { database: c.database } : {});
    try {
      const fn = tx => tx.run(cypher, params || {});
      const res = escribir ? await s.executeWrite(fn) : await s.executeRead(fn);
      return res.records.map(r => r.toObject());
    } finally { await s.close(); }
  }

  return {
    conectar,
    leer: (q, p) => ejecutar(q, p, false),
    escribir: (q, p) => ejecutar(q, p, true)
  };
})();
