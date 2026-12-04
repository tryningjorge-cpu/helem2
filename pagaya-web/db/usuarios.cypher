// =====================================================================
//  PagaYa - Contraseñas de los usuarios de prueba
//  Ejecutar en Neo4j Aura > Query DESPUÉS de semilla_pagaya.cypher (PASO 6).
//
//  El hash es SHA-256 de  "pagaya:<usuario>:<contraseña>"  (lo calcula el
//  navegador al iniciar sesión y lo compara con este valor).
//
//    admin    -> admin123
//    analista -> analista123
//    soporte  -> soporte123
// =====================================================================
UNWIND [
  {u:'admin',    h:'933a057dc6ab2426b47da992bfc27150a716bf6a821bce1e8680c05949d6d4b4'},
  {u:'analista', h:'e885bc008b5902b846d00ae3fa144fc5211d85b82228b87b7f91429da2d6f678'},
  {u:'soporte',  h:'0892bd5c4a8b54be867d9e92fc830ea85ba554ccb3d68175c7ecde92b4599f88'}
] AS x
MATCH (u:Usuario {usuario:x.u})
SET u.password_hash = x.h
RETURN u.usuario AS usuario, u.activo AS activo;
