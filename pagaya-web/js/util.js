// Utilidades generales
const U = {
  esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
  money: n => '$' + Number(n || 0).toLocaleString('es-MX'),
  fecha: s => (s || '').replace('T', ' ').slice(0, 16),
  id: p => p + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase(),

  async hash(usuario, pass) {
    if (!window.crypto || !crypto.subtle) throw new Error('Abre la app desde http://localhost (usa iniciar.bat) o desde file://');
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('pagaya:' + usuario + ':' + pass));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  },

  badge(t) {
    const m = { Activa:'ok', 'En revisión':'warn', Bloqueada:'bad', Alto:'bad', Medio:'warn', Bajo:'ok',
      Abierta:'warn', 'En caso':'info', Cerrada:'muted', Descartada:'muted',
      Abierto:'warn', 'En investigación':'info', Cerrado:'muted' };
    return `<span class="badge b-${m[t] || 'muted'}">${U.esc(t)}</span>`;
  },

  toast(msg, tipo = '') {
    const d = document.createElement('div');
    d.className = tipo; d.textContent = msg;
    document.getElementById('toast').appendChild(d);
    setTimeout(() => d.remove(), 4000);
  },

  modal(titulo, html) {
    document.getElementById('modal-title').textContent = titulo;
    document.getElementById('modal-body').innerHTML = html;
    document.getElementById('modal').hidden = false;
    return document.getElementById('modal-body');
  },
  cerrarModal() { document.getElementById('modal').hidden = true; document.getElementById('modal-body').innerHTML = ''; }
};
