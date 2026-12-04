# PagaYa · Prevención de fraude (Neo4j)

Interfaz web (HTML + CSS + JavaScript, sin Python ni build) conectada directo a Neo4j Aura.
Detecta 4 patrones de fraude: ciclos de dinero, dispositivos compartidos, identidades repetidas y cadenas de referidos.

## Estructura

```
index.html            pantalla de login y contenedor
iniciar.bat           abre la app en http://localhost:5173
css/styles.css        diseño
js/config.example.js  plantilla de credenciales (copiar a config.js)
js/util.js            hash de contraseñas, avisos, etiquetas
js/db.js              conexión a Neo4j
js/grafo.js           dibujo del grafo (vis-network)
js/deteccion.js       las 4 consultas Cypher + creación de alertas
js/vistas.js          panel, detección, alertas, casos, cuentas, transferencias, usuarios
js/app.js             login, menú por rol, acciones
db/semilla_pagaya.cypher   restricciones y datos de prueba
db/usuarios.cypher         contraseñas de los usuarios de prueba
```

## Puesta en marcha

1. En **Neo4j Aura > Query**, ejecuta `db/semilla_pagaya.cypher` **paso por paso** (PASO 0 a PASO 7).
2. Ejecuta `db/usuarios.cypher` (pone las contraseñas).
3. Copia `js/config.example.js` como `js/config.js` y escribe tu *Connection URI* y contraseña de Aura.
4. Abre la app: doble clic en `iniciar.bat` (necesita Node.js) o usa la extensión *Live Server* de VS Code.

| Usuario  | Contraseña   | Rol                |
|----------|--------------|--------------------|
| admin    | admin123     | Administrador      |
| analista | analista123  | Analista de fraude |
| soporte  | soporte123   | Soporte            |

## Qué ve cada rol

- **Administrador:** todo, incluida la gestión de usuarios.
- **Analista de fraude:** detección, alertas, casos y bloqueo de cuentas.
- **Soporte:** consulta de cuentas y registro de transferencias.

## Subirlo a GitHub

```bash
git init
git add .
git commit -m "PagaYa: interfaz web conectada a Neo4j"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/pagaya-web.git
git push -u origin main
```

`js/config.js` está en `.gitignore`: tus credenciales de Aura no se suben.

## Limitaciones (es un proyecto escolar)

- Las credenciales de Aura viven en el navegador y los permisos por rol se aplican en la interfaz.
  En un sistema real iría un backend en medio que guarde la conexión y valide los permisos.
- La contraseña se guarda como SHA-256 con el usuario como sal; en producción se usaría bcrypt o similar.
