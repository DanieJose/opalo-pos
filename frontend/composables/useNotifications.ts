export interface AppNotification {
  id: number;
  tipo: 'STOCK_BAJO' | 'VENTA' | 'ANULACION' | 'DEVOLUCION' | 'CAJA' | 'RECLUTAMIENTO' | 'SISTEMA';
  titulo: string;
  mensaje: string;
  modulo: string;
  ruta_web?: string | null;
  referencia_id?: number | null;
  severidad: 'INFO' | 'SUCCESS' | 'WARNING' | 'CRITICAL';
  leida: boolean;
  leida_at?: string | null;
  created_at: string;
}

let socketListenersBound = false;

export const useNotifications = () => {
  const { apiFetch } = useApi();
  const { isAuthenticated } = useAuth();
  const { onEvent } = useSocket();

  const notifications = useState<AppNotification[]>('pos_notifications_list', () => []);
  const unreadCount = useState<number>('pos_notifications_unread', () => 0);
  const lowStockCount = useState<number>('pos_notifications_low_stock', () => 0);
  const isLoading = useState<boolean>('pos_notifications_loading', () => false);
  const lastNewNotification = useState<AppNotification | null>('pos_notifications_latest_toast', () => null);

  const recalcUnread = () => {
    unreadCount.value = notifications.value.filter((n) => !n.leida).length;
  };

  const fetchNotifications = async (silent = false) => {
    if (!isAuthenticated.value) return;
    if (!silent) isLoading.value = true;
    try {
      const res: any = await apiFetch('/notificaciones?limit=40');
      if (res?.success) {
        notifications.value = Array.isArray(res.data) ? res.data : [];
        unreadCount.value = typeof res.meta?.unreadCount === 'number'
          ? res.meta.unreadCount
          : notifications.value.filter((n) => !n.leida).length;
        lowStockCount.value = res.meta?.lowStockCount || 0;
      }
    } catch (err) {
      console.warn('[Notifications] Error al cargar:', err);
    } finally {
      if (!silent) isLoading.value = false;
    }
  };

  const markAsRead = async (id: number) => {
    const target = notifications.value.find((n) => n.id === id);
    if (target && !target.leida) {
      target.leida = true;
      recalcUnread();
    }
    try {
      await apiFetch(`/notificaciones/${id}/leer`, { method: 'PATCH' });
    } catch (err) {
      console.warn('[Notifications] Error marcando como leída:', err);
    }
  };

  const markAllAsRead = async () => {
    notifications.value = notifications.value.map((n) => ({ ...n, leida: true }));
    unreadCount.value = 0;
    try {
      await apiFetch('/notificaciones/leer-todas', { method: 'PATCH' });
    } catch (err) {
      console.warn('[Notifications] Error marcando todas como leídas:', err);
    }
  };

  const clearReadNotifications = async () => {
    notifications.value = notifications.value.filter((n) => !n.leida);
    recalcUnread();
    try {
      await apiFetch('/notificaciones/limpiar', { method: 'DELETE' });
    } catch (err) {
      console.warn('[Notifications] Error limpiando leídas:', err);
    }
  };

  const bindSocketListeners = () => {
    if (socketListenersBound || !process.client) return;
    socketListenersBound = true;

    onEvent('pos:notificacion_nueva', (incoming: AppNotification) => {
      if (!incoming || !incoming.id) return;
      const exists = notifications.value.some((n) => n.id === incoming.id);
      if (!exists) {
        notifications.value = [{ ...incoming, leida: Boolean(incoming.leida) }, ...notifications.value].slice(0, 50);
        recalcUnread();
        lastNewNotification.value = incoming;
      }
    });

    onEvent('pos:notificacion_leida', (payload: { id: number }) => {
      if (!payload?.id) return;
      const target = notifications.value.find((n) => n.id === payload.id);
      if (target && !target.leida) {
        target.leida = true;
        recalcUnread();
      }
    });

    onEvent('pos:notificaciones_leidas_todas', () => {
      notifications.value = notifications.value.map((n) => ({ ...n, leida: true }));
      unreadCount.value = 0;
    });

    onEvent('pos:notificaciones_limpiadas', () => {
      notifications.value = notifications.value.filter((n) => !n.leida);
      recalcUnread();
    });

    onEvent('pos:stock_updated', () => {
      // Refrescar silenciosamente para resolver alertas de stock si se repuso inventario
      fetchNotifications(true);
    });
  };

  const initNotifications = async () => {
    bindSocketListeners();
    await fetchNotifications();
  };

  return {
    notifications,
    unreadCount,
    lowStockCount,
    isLoading,
    lastNewNotification,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    clearReadNotifications,
    initNotifications
  };
};
