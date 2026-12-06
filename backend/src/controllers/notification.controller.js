const db = require('../config/db');
const { emitEvent } = require('../config/socket');
const { successResponse, errorResponse } = require('../utils/response');
const {
  ensureNotificationsTable,
  syncLowStockNotifications,
  syncNewCandidateNotifications
} = require('../utils/notification.service');

/**
 * Listar notificaciones del sistema para Web y Móvil
 * GET /api/v1/notificaciones?tipo=STOCK_BAJO&limit=40
 */
const getNotifications = async (req, res, next) => {
  try {
    await ensureNotificationsTable();
    await syncLowStockNotifications(null, false);
    await syncNewCandidateNotifications();

    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit || '40', 10)));
    const { tipo, solo_no_leidas } = req.query;

    const whereClauses = [];
    const params = [];

    if (tipo && tipo !== 'TODAS') {
      whereClauses.push('tipo = ?');
      params.push(tipo.toUpperCase());
    }

    if (solo_no_leidas === 'true' || solo_no_leidas === '1') {
      whereClauses.push('leida = 0');
    }

    const whereSQL = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const [rows] = await db.query(
      `SELECT id, tipo, titulo, mensaje, modulo, ruta_web, referencia_id, severidad, leida, leida_at, leida_por, created_at
       FROM notificaciones
       ${whereSQL}
       ORDER BY leida ASC, id DESC
       LIMIT ?`,
      [...params, limit]
    );

    const [unreadRows] = await db.query('SELECT COUNT(*) AS count FROM notificaciones WHERE leida = 0');
    const [lowStockRows] = await db.query(`
      SELECT COUNT(*) AS count
      FROM variantes_producto v
      INNER JOIN productos p ON v.producto_id = p.id
      WHERE v.stock <= v.stock_minimo AND v.estado = 'ACTIVO' AND p.estado = 'ACTIVO'
    `);

    const formatted = rows.map((row) => ({
      ...row,
      leida: Boolean(row.leida)
    }));

    return successResponse(res, {
      message: 'Notificaciones obtenidas exitosamente',
      data: formatted,
      meta: {
        unreadCount: unreadRows[0]?.count || 0,
        lowStockCount: lowStockRows[0]?.count || 0
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Marcar una notificación individual como leída
 * PATCH /api/v1/notificaciones/:id/leer
 */
const markAsRead = async (req, res, next) => {
  try {
    await ensureNotificationsTable();
    const { id } = req.params;
    const usuarioId = req.user?.id || null;

    const [result] = await db.query(
      `UPDATE notificaciones SET leida = 1, leida_at = NOW(), leida_por = ? WHERE id = ?`,
      [usuarioId, id]
    );

    if (result.affectedRows === 0) {
      return errorResponse(res, {
        statusCode: 404,
        message: 'Notificación no encontrada'
      });
    }

    emitEvent('pos:notificacion_leida', { id: parseInt(id, 10) });

    return successResponse(res, {
      message: 'Notificación marcada como leída',
      data: { id: parseInt(id, 10), leida: true }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Marcar todas las notificaciones pendientes como leídas
 * PATCH /api/v1/notificaciones/leer-todas
 */
const markAllAsRead = async (req, res, next) => {
  try {
    await ensureNotificationsTable();
    const usuarioId = req.user?.id || null;

    await db.query(
      `UPDATE notificaciones SET leida = 1, leida_at = NOW(), leida_por = ? WHERE leida = 0`,
      [usuarioId]
    );

    emitEvent('pos:notificaciones_leidas_todas', { usuario_id: usuarioId });

    return successResponse(res, {
      message: 'Todas las notificaciones marcadas como leídas'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Eliminar notificaciones ya leídas para mantener la bandeja limpia
 * DELETE /api/v1/notificaciones/limpiar
 */
const clearReadNotifications = async (req, res, next) => {
  try {
    await ensureNotificationsTable();
    const [result] = await db.query('DELETE FROM notificaciones WHERE leida = 1');

    emitEvent('pos:notificaciones_limpiadas', { deleted: result.affectedRows });

    return successResponse(res, {
      message: `Se limpiaron ${result.affectedRows} notificaciones leídas`,
      data: { deleted: result.affectedRows }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  clearReadNotifications
};
