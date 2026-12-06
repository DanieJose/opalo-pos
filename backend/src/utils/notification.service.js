const db = require('../config/db');
const { emitEvent } = require('../config/socket');

let tableEnsured = false;

/**
 * Garantiza que la tabla notificaciones exista incluso si autoMigrate aún no se ejecutó
 */
const ensureNotificationsTable = async () => {
  if (tableEnsured) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS notificaciones (
      id INT AUTO_INCREMENT PRIMARY KEY,
      tipo ENUM('STOCK_BAJO', 'VENTA', 'ANULACION', 'DEVOLUCION', 'CAJA', 'RECLUTAMIENTO', 'SISTEMA') NOT NULL DEFAULT 'SISTEMA',
      titulo VARCHAR(160) NOT NULL,
      mensaje TEXT NOT NULL,
      modulo VARCHAR(50) NOT NULL DEFAULT 'sistema',
      ruta_web VARCHAR(120) NULL,
      referencia_id INT NULL,
      severidad ENUM('INFO', 'SUCCESS', 'WARNING', 'CRITICAL') NOT NULL DEFAULT 'INFO',
      leida TINYINT(1) NOT NULL DEFAULT 0,
      leida_at TIMESTAMP NULL,
      leida_por INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_notif_leida (leida),
      INDEX idx_notif_tipo (tipo),
      INDEX idx_notif_created (created_at)
    ) ENGINE=InnoDB
  `);
  tableEnsured = true;
};

/**
 * Crea una notificación persistente y la transmite en tiempo real a Web y Móvil
 */
const createNotification = async ({
  tipo = 'SISTEMA',
  titulo,
  mensaje,
  modulo = 'sistema',
  ruta_web = '/',
  referencia_id = null,
  severidad = 'INFO',
  emit = true
}) => {
  try {
    await ensureNotificationsTable();

    const [result] = await db.query(
      `INSERT INTO notificaciones (tipo, titulo, mensaje, modulo, ruta_web, referencia_id, severidad)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [tipo, titulo, mensaje, modulo, ruta_web, referencia_id, severidad]
    );

    const [rows] = await db.query(
      `SELECT id, tipo, titulo, mensaje, modulo, ruta_web, referencia_id, severidad, leida, leida_at, leida_por, created_at
       FROM notificaciones WHERE id = ?`,
      [result.insertId]
    );

    const notif = rows[0] ? { ...rows[0], leida: Boolean(rows[0].leida) } : null;

    if (emit && notif) {
      emitEvent('pos:notificacion_nueva', notif);
    }

    return notif;
  } catch (err) {
    console.warn('[Notification Service Error]:', err.message);
    return null;
  }
};

/**
 * Verifica un subconjunto de variantes (o todo el catálogo activo) y genera/resuelve alertas de stock bajo
 */
const syncLowStockNotifications = async (variantIds = null, emitNew = true) => {
  try {
    await ensureNotificationsTable();

    // Resolver automáticamente alertas de stock bajo cuyos productos ya recuperaron existencias o fueron inactivados
    await db.query(`
      UPDATE notificaciones n
      LEFT JOIN variantes_producto v ON n.referencia_id = v.id
      LEFT JOIN productos p ON v.producto_id = p.id
      SET n.leida = 1, n.leida_at = NOW()
      WHERE n.tipo = 'STOCK_BAJO'
        AND n.leida = 0
        AND (
          v.id IS NULL
          OR v.estado <> 'ACTIVO'
          OR p.estado <> 'ACTIVO'
          OR v.stock > v.stock_minimo
        )
    `);

    const params = [];
    let filterSql = '';
    if (Array.isArray(variantIds) && variantIds.length > 0) {
      const cleanIds = variantIds.map((id) => parseInt(id, 10)).filter((id) => !isNaN(id));
      if (cleanIds.length === 0) return;
      filterSql = `AND v.id IN (${cleanIds.map(() => '?').join(',')})`;
      params.push(...cleanIds);
    }

    // Buscar variantes con stock <= stock_minimo que aún no tengan una alerta STOCK_BAJO sin leer
    const [lowRows] = await db.query(
      `SELECT v.id AS variante_id, v.sku, v.talla, v.color, v.stock, v.stock_minimo,
              p.nombre AS producto_nombre
       FROM variantes_producto v
       INNER JOIN productos p ON v.producto_id = p.id
       WHERE v.estado = 'ACTIVO'
         AND p.estado = 'ACTIVO'
         AND v.stock <= v.stock_minimo
         ${filterSql}
         AND NOT EXISTS (
           SELECT 1 FROM notificaciones n
           WHERE n.tipo = 'STOCK_BAJO'
             AND n.leida = 0
             AND n.referencia_id = v.id
         )
       ORDER BY v.stock ASC
       LIMIT 30`,
      params
    );

    for (const v of lowRows) {
      const isOutOfStock = Number(v.stock) <= 0;
      await createNotification({
        tipo: 'STOCK_BAJO',
        severidad: isOutOfStock ? 'CRITICAL' : 'WARNING',
        titulo: isOutOfStock ? 'Producto Agotado' : 'Stock Bajo Mínimo',
        mensaje: `${v.producto_nombre} (${v.talla} / ${v.color}) — Stock actual: ${v.stock} (Mínimo: ${v.stock_minimo}) • SKU ${v.sku}`,
        modulo: 'inventario',
        ruta_web: '/inventario',
        referencia_id: v.variante_id,
        emit: emitNew
      });
    }
  } catch (err) {
    console.warn('[Notification Sync LowStock Warning]:', err.message);
  }
};

/**
 * Garantiza que postulaciones nuevas sin notificar aparezcan en la campanita
 */
const syncNewCandidateNotifications = async () => {
  try {
    await ensureNotificationsTable();

    const [candidates] = await db.query(`
      SELECT c.id, c.nombre_completo, c.puesto_interes, v.titulo AS vacante_titulo
      FROM candidatos_postulaciones c
      LEFT JOIN vacantes_empleo v ON c.vacante_id = v.id
      WHERE c.estado = 'NUEVO'
        AND NOT EXISTS (
          SELECT 1 FROM notificaciones n
          WHERE n.tipo = 'RECLUTAMIENTO'
            AND n.referencia_id = c.id
        )
      ORDER BY c.id DESC
      LIMIT 15
    `);

    for (const c of candidates) {
      await createNotification({
        tipo: 'RECLUTAMIENTO',
        severidad: 'INFO',
        titulo: 'Nueva Postulación Recibida',
        mensaje: `${c.nombre_completo} se postuló para ${c.vacante_titulo || c.puesto_interes || 'Vacante General'}`,
        modulo: 'reclutamiento',
        ruta_web: '/reclutamiento',
        referencia_id: c.id,
        emit: false
      });
    }
  } catch (err) {
    console.warn('[Notification Sync Candidates Warning]:', err.message);
  }
};

module.exports = {
  ensureNotificationsTable,
  createNotification,
  syncLowStockNotifications,
  syncNewCandidateNotifications
};
