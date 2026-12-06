<template>
  <div class="relative" ref="bellContainerRef">
    <!-- Botón Campanita de Notificaciones -->
    <button
      type="button"
      @click="toggleDropdown"
      class="relative p-2 rounded-xl border transition flex items-center justify-center cursor-pointer"
      :class="isOpen
        ? 'bg-opalo-50 text-opalo-700 border-opalo-300 shadow-xs'
        : unreadCount > 0
          ? 'bg-rose-50/70 text-slate-700 border-rose-200 hover:bg-rose-50 hover:text-opalo-700'
          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'"
      :title="unreadCount > 0 ? `${unreadCount} notificaciones sin leer` : 'Notificaciones del Sistema'"
      aria-label="Notificaciones"
    >
      <!-- Icono Campana SVG limpio -->
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="w-5 h-5 transition-transform"
        :class="unreadCount > 0 ? 'animate-[wiggle_1.8s_ease-in-out_infinite]' : ''"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        stroke-width="2"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
        />
      </svg>

      <!-- Badge de Contador -->
      <span
        v-if="unreadCount > 0"
        class="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center shadow-sm ring-2 ring-white"
      >
        {{ unreadCount > 99 ? '99+' : unreadCount }}
      </span>
    </button>

    <!-- Panel Desplegable de Notificaciones -->
    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 scale-95 -translate-y-1"
      enter-to-class="opacity-100 scale-100 translate-y-0"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100 scale-100 translate-y-0"
      leave-to-class="opacity-0 scale-95 -translate-y-1"
    >
      <div
        v-if="isOpen"
        class="fixed sm:absolute right-2 sm:right-0 left-2 sm:left-auto top-16 sm:top-full sm:mt-2 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden flex flex-col max-h-[78vh]"
      >
        <!-- Encabezado del Panel -->
        <div class="px-4 py-3 bg-gradient-to-r from-slate-900 to-opalo-950 text-white flex items-center justify-between">
          <div class="flex items-center space-x-2">
            <span class="text-base">🔔</span>
            <div>
              <h3 class="text-xs font-black tracking-wide uppercase">Centro de Notificaciones</h3>
              <p class="text-[10px] text-slate-300">
                {{ unreadCount > 0 ? `${unreadCount} alerta(s) pendiente(s)` : 'Todo al día en tiempo real' }}
              </p>
            </div>
          </div>

          <div class="flex items-center space-x-1">
            <button
              type="button"
              @click="fetchNotifications()"
              title="Actualizar"
              class="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs transition cursor-pointer"
            >
              🔄
            </button>
            <button
              v-if="unreadCount > 0"
              type="button"
              @click="markAllAsRead"
              class="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 text-[10px] font-bold transition cursor-pointer"
            >
              Marcar todas
            </button>
          </div>
        </div>

        <!-- Filtros por Tipo -->
        <div class="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center space-x-1.5 overflow-x-auto scrollbar-none">
          <button
            v-for="tab in filterTabs"
            :key="tab.key"
            type="button"
            @click="activeFilter = tab.key"
            class="px-2.5 py-1 rounded-full text-[10px] font-extrabold transition shrink-0 cursor-pointer border"
            :class="activeFilter === tab.key
              ? 'bg-opalo-600 text-white border-opalo-600 shadow-xs'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'"
          >
            {{ tab.label }}
          </button>
        </div>

        <!-- Lista de Notificaciones -->
        <div class="flex-1 overflow-y-auto divide-y divide-slate-100 max-h-[420px]">
          <div v-if="isLoading && filteredNotifications.length === 0" class="py-10 text-center text-xs text-slate-400">
            Cargando notificaciones...
          </div>

          <div v-else-if="filteredNotifications.length === 0" class="py-10 px-4 text-center">
            <div class="text-3xl mb-2">✨</div>
            <p class="text-xs font-bold text-slate-700">Sin notificaciones en esta vista</p>
            <p class="text-[11px] text-slate-400 mt-0.5">
              Las alertas de stock, ventas, caja y postulaciones aparecerán aquí en vivo.
            </p>
          </div>

          <button
            v-for="item in filteredNotifications"
            :key="item.id"
            type="button"
            @click="handleNotificationClick(item)"
            class="w-full text-left px-4 py-3 flex items-start space-x-3 transition cursor-pointer hover:bg-slate-50"
            :class="!item.leida ? 'bg-opalo-50/40' : 'bg-white opacity-80'"
          >
            <!-- Icono Semántico -->
            <div
              class="w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0 border"
              :class="getBadgeStyle(item)"
            >
              {{ getTipoEmoji(item.tipo) }}
            </div>

            <!-- Contenido -->
            <div class="flex-1 min-w-0">
              <div class="flex items-center justify-between gap-2">
                <p class="text-xs font-extrabold text-slate-900 truncate">
                  {{ item.titulo }}
                </p>
                <span class="text-[10px] text-slate-400 font-medium shrink-0">
                  {{ formatRelativeTime(item.created_at) }}
                </span>
              </div>
              <p class="text-[11px] text-slate-600 leading-snug mt-0.5 line-clamp-2">
                {{ item.mensaje }}
              </p>
              <div class="flex items-center justify-between mt-1.5">
                <span class="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                  {{ getTipoLabel(item.tipo) }}
                </span>
                <span v-if="!item.leida" class="inline-flex items-center space-x-1 text-[10px] font-bold text-opalo-600">
                  <span class="w-2 h-2 rounded-full bg-rose-500"></span>
                  <span>Nueva</span>
                </span>
              </div>
            </div>
          </button>
        </div>

        <!-- Pie del Panel -->
        <div
          v-if="notifications.some((n) => n.leida)"
          class="px-4 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between"
        >
          <span class="text-[10px] text-slate-400 font-medium">
            Sincronizado Web ↔ Móvil
          </span>
          <button
            type="button"
            @click="clearReadNotifications"
            class="text-[11px] font-bold text-slate-500 hover:text-rose-600 transition cursor-pointer"
          >
            🗑️ Limpiar leídas
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import type { AppNotification } from '~/composables/useNotifications';

const router = useRouter();
const { isAuthenticated, canAccessModule } = useAuth();
const {
  notifications,
  unreadCount,
  isLoading,
  fetchNotifications,
  markAsRead,
  markAllAsRead,
  clearReadNotifications,
  initNotifications
} = useNotifications();

const isOpen = ref(false);
const activeFilter = ref<string>('TODAS');
const bellContainerRef = ref<HTMLElement | null>(null);

const filterTabs = [
  { key: 'TODAS', label: 'Todas' },
  { key: 'STOCK_BAJO', label: '⚠️ Stock' },
  { key: 'VENTAS', label: '🧾 Ventas' },
  { key: 'CAJA', label: '💵 Caja' },
  { key: 'RECLUTAMIENTO', label: '💼 Talento' }
];

const filteredNotifications = computed(() => {
  if (activeFilter.value === 'TODAS') return notifications.value;
  if (activeFilter.value === 'VENTAS') {
    return notifications.value.filter((n) =>
      ['VENTA', 'ANULACION', 'DEVOLUCION'].includes(n.tipo)
    );
  }
  return notifications.value.filter((n) => n.tipo === activeFilter.value);
});

const toggleDropdown = async () => {
  isOpen.value = !isOpen.value;
  if (isOpen.value) {
    await fetchNotifications(true);
  }
};

const handleNotificationClick = async (item: AppNotification) => {
  if (!item.leida) {
    await markAsRead(item.id);
  }
  isOpen.value = false;
  if (item.ruta_web && (!item.modulo || canAccessModule(item.modulo) || item.modulo === 'sistema')) {
    router.push(item.ruta_web);
  }
};

const getTipoEmoji = (tipo: string) => {
  switch (tipo) {
    case 'STOCK_BAJO': return '📦';
    case 'VENTA': return '🛍️';
    case 'ANULACION': return '🚫';
    case 'DEVOLUCION': return '↩️';
    case 'CAJA': return '💵';
    case 'RECLUTAMIENTO': return '💼';
    default: return '🔔';
  }
};

const getTipoLabel = (tipo: string) => {
  switch (tipo) {
    case 'STOCK_BAJO': return 'Inventario';
    case 'VENTA': return 'Venta POS';
    case 'ANULACION': return 'Anulación';
    case 'DEVOLUCION': return 'Devolución';
    case 'CAJA': return 'Control Caja';
    case 'RECLUTAMIENTO': return 'Reclutamiento';
    default: return 'Sistema';
  }
};

const getBadgeStyle = (item: AppNotification) => {
  switch (item.severidad) {
    case 'CRITICAL':
      return 'bg-rose-100 border-rose-200 text-rose-700';
    case 'WARNING':
      return 'bg-amber-100 border-amber-200 text-amber-700';
    case 'SUCCESS':
      return 'bg-emerald-100 border-emerald-200 text-emerald-700';
    default:
      return 'bg-blue-50 border-blue-200 text-blue-700';
  }
};

const formatRelativeTime = (dateStr: string) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Ahora';
  if (diffSec < 3600) return `Hace ${Math.floor(diffSec / 60)}m`;
  if (diffSec < 86400) return `Hace ${Math.floor(diffSec / 3600)}h`;
  return date.toLocaleDateString('es-HN', { day: '2-digit', month: 'short' });
};

const handleClickOutside = (event: MouseEvent) => {
  if (
    isOpen.value &&
    bellContainerRef.value &&
    !bellContainerRef.value.contains(event.target as Node)
  ) {
    isOpen.value = false;
  }
};

const handleKeyDown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    isOpen.value = false;
  }
};

onMounted(() => {
  initNotifications();
  document.addEventListener('click', handleClickOutside);
  document.addEventListener('keydown', handleKeyDown);
});

watch(isAuthenticated, (val) => {
  if (val) {
    initNotifications();
  }
});

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside);
  document.removeEventListener('keydown', handleKeyDown);
});
</script>
