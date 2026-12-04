// Dibuja nodos/relaciones que devuelve Neo4j usando vis-network
const Grafo = (() => {
  const COL = { Cuenta:'#3b82f6', Persona:'#8b5cf6', Telefono:'#f59e0b', Correo:'#fbbf24', Direccion:'#14b8a6',
    Dispositivo:'#64748b', DireccionIP:'#94a3b8', Transferencia:'#0ea5e9', Alerta:'#ef4444', Caso:'#ec4899' };
  const redes = new Map();

  const nuevo = () => ({ nodos: new Map(), aristas: new Map() });

  function etiqueta(l, p) {
    switch (l) {
      case 'Cuenta': return p.numero;
      case 'Persona': return p.nombre;
      case 'Telefono': return '📞 ' + p.numero;
      case 'Direccion': return '🏠 ' + (p.calle || p.id);
      case 'Dispositivo': return '📱 ' + (p.modelo || p.id);
      case 'DireccionIP': return p.ip + '\n' + (p.pais || '');
      case 'Correo': return p.direccion;
      default: return p.id || p.nombre || l;
    }
  }

  function agregar(acc, v) {
    if (v == null) return;
    if (Array.isArray(v)) return v.forEach(x => agregar(acc, x));
    if (neo4j.isPath(v)) { agregar(acc, v.start); v.segments.forEach(s => { agregar(acc, s.relationship); agregar(acc, s.end); }); return; }
    if (neo4j.isNode(v)) {
      const l = v.labels[0], p = v.properties;
      let bg = COL[l] || '#94a3b8';
      if (l === 'Cuenta' && p.estado === 'Bloqueada') bg = '#1e293b';
      if (l === 'Cuenta' && p.estado === 'En revisión') bg = '#fb923c';
      acc.nodos.set(v.elementId, { id: v.elementId, label: etiqueta(l, p), l, bg });
    } else if (neo4j.isRelationship(v)) {
      let lab = v.type.toLowerCase().replace(/_/g, ' ');
      if (v.type === 'TRANSFIRIO') lab = U.money(v.properties.total) + ' (' + v.properties.veces + '×)';
      acc.aristas.set(v.elementId, { id: v.elementId, from: v.startNodeElementId, to: v.endNodeElementId, label: lab });
    }
  }

  function dibujar(el, acc, opt = {}) {
    if (redes.has(el)) { redes.get(el).destroy(); redes.delete(el); }
    if (!acc.nodos.size) { el.innerHTML = '<div class="empty">Sin datos para dibujar</div>'; return; }
    const rojo = '#dc2626';
    const nodes = [...acc.nodos.values()].map(n => ({
      id: n.id, label: n.label, shape: 'dot', size: n.l === 'Cuenta' ? 20 : 14,
      color: { background: n.bg, border: opt.resaltar ? rojo : n.bg },
      borderWidth: opt.resaltar ? 4 : 1, font: { size: 12, color: '#0f172a' }
    }));
    const edges = [...acc.aristas.values()].map(e => ({
      ...e, arrows: 'to', smooth: { type: 'dynamic' },
      color: { color: opt.resaltar ? rojo : '#94a3b8' }, width: opt.resaltar ? 2.5 : 1,
      font: { size: 10, color: '#475569', strokeWidth: 3, strokeColor: '#fff' }
    }));
    el.innerHTML = '';
    redes.set(el, new vis.Network(el, { nodes, edges }, {
      physics: { stabilization: { iterations: 200 }, barnesHut: { springLength: 120, avoidOverlap: .3 } },
      interaction: { hover: true }
    }));
  }

  function leyenda(el, acc) {
    const ls = [...new Set([...acc.nodos.values()].map(n => n.l))];
    el.innerHTML = ls.map(l => `<span><i style="background:${COL[l] || '#94a3b8'}"></i>${l}</span>`).join('');
  }

  return { nuevo, agregar, dibujar, leyenda };
})();
