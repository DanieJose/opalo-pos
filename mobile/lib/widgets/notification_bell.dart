import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/constants/app_colors.dart';
import '../models/notification_model.dart';
import '../providers/notification_provider.dart';

/// InheritedWidget ligero para cambiar de pestaña en MainNavigation desde cualquier módulo
class ModuleNavigationScope extends InheritedWidget {
  final void Function(int index) switchTab;

  const ModuleNavigationScope({
    super.key,
    required this.switchTab,
    required super.child,
  });

  static ModuleNavigationScope? of(BuildContext context) {
    return context.dependOnInheritedWidgetOfExactType<ModuleNavigationScope>();
  }

  @override
  bool updateShouldNotify(ModuleNavigationScope oldWidget) => false;
}

class NotificationBellButton extends StatelessWidget {
  final Color iconColor;

  const NotificationBellButton({
    super.key,
    this.iconColor = AppColors.slateDark,
  });

  @override
  Widget build(BuildContext context) {
    return Consumer<NotificationProvider>(
      builder: (context, provider, _) {
        final unread = provider.unreadCount;

        return Stack(
          alignment: Alignment.center,
          children: [
            IconButton(
              icon: Icon(
                unread > 0
                    ? Icons.notifications_active_rounded
                    : Icons.notifications_outlined,
                color: unread > 0 ? AppColors.primary : iconColor,
                size: 22,
              ),
              tooltip: 'Notificaciones',
              padding: const EdgeInsets.symmetric(horizontal: 4),
              constraints: const BoxConstraints(minWidth: 34, minHeight: 34),
              onPressed: () {
                provider.loadNotifications(silent: true);
                _showNotificationsSheet(context);
              },
            ),
            if (unread > 0)
              Positioned(
                right: 3,
                top: 6,
                child: IgnorePointer(
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1),
                    decoration: BoxDecoration(
                      color: Colors.redAccent,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: Colors.white, width: 1.2),
                    ),
                    constraints: const BoxConstraints(minWidth: 16, minHeight: 16),
                    child: Text(
                      unread > 99 ? '99+' : '$unread',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 9,
                        fontWeight: FontWeight.w900,
                      ),
                      textAlign: TextAlign.center,
                    ),
                  ),
                ),
              ),
          ],
        );
      },
    );
  }

  void _showNotificationsSheet(BuildContext parentContext) {
    final navScope = ModuleNavigationScope.of(parentContext);

    showModalBottomSheet(
      context: parentContext,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) {
        return _NotificationsSheetBody(navScope: navScope);
      },
    );
  }
}

class _NotificationsSheetBody extends StatefulWidget {
  final ModuleNavigationScope? navScope;

  const _NotificationsSheetBody({this.navScope});

  @override
  State<_NotificationsSheetBody> createState() => _NotificationsSheetBodyState();
}

class _NotificationsSheetBodyState extends State<_NotificationsSheetBody> {
  String _activeFilter = 'TODAS';

  static const _filters = [
    {'key': 'TODAS', 'label': 'Todas'},
    {'key': 'STOCK_BAJO', 'label': '⚠️ Stock'},
    {'key': 'VENTAS', 'label': '🧾 Ventas'},
    {'key': 'CAJA', 'label': '💵 Caja'},
    {'key': 'RECLUTAMIENTO', 'label': '💼 Talento'},
  ];

  List<AppNotification> _filterList(List<AppNotification> items) {
    if (_activeFilter == 'TODAS') return items;
    if (_activeFilter == 'VENTAS') {
      return items
          .where((n) => ['VENTA', 'ANULACION', 'DEVOLUCION'].contains(n.tipo))
          .toList();
    }
    return items.where((n) => n.tipo == _activeFilter).toList();
  }

  @override
  Widget build(BuildContext context) {
    return DraggableScrollableSheet(
      initialChildSize: 0.72,
      minChildSize: 0.45,
      maxChildSize: 0.92,
      expand: false,
      builder: (context, scrollController) {
        return Consumer<NotificationProvider>(
          builder: (context, provider, _) {
            final filtered = _filterList(provider.notifications);
            final hasRead = provider.notifications.any((n) => n.leida);

            return Column(
              children: [
                // Handle bar
                Container(
                  margin: const EdgeInsets.only(top: 10, bottom: 6),
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    color: Colors.grey.shade300,
                    borderRadius: BorderRadius.circular(10),
                  ),
                ),

                // Header
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 8),
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: AppColors.primaryLight,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: const Icon(
                          Icons.notifications_active_rounded,
                          color: AppColors.primary,
                          size: 20,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Centro de Notificaciones',
                              style: TextStyle(
                                fontWeight: FontWeight.w900,
                                fontSize: 15,
                                color: AppColors.slateDark,
                              ),
                            ),
                            Text(
                              provider.unreadCount > 0
                                  ? '${provider.unreadCount} alerta(s) sin leer • En Vivo'
                                  : 'Todo al día • Sincronizado con Web',
                              style: const TextStyle(
                                fontSize: 11,
                                color: AppColors.slateGray,
                              ),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.refresh_rounded, size: 20),
                        tooltip: 'Actualizar',
                        onPressed: () => provider.loadNotifications(),
                      ),
                      if (provider.unreadCount > 0)
                        TextButton(
                          onPressed: () => provider.markAllAsRead(),
                          child: const Text(
                            'Leídas',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              color: AppColors.emerald,
                            ),
                          ),
                        ),
                    ],
                  ),
                ),

                // Filter chips
                SizedBox(
                  height: 40,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    itemCount: _filters.length,
                    separatorBuilder: (_, _) => const SizedBox(width: 8),
                    itemBuilder: (context, index) {
                      final f = _filters[index];
                      final isSelected = _activeFilter == f['key'];
                      return ChoiceChip(
                        label: Text(
                          f['label']!,
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.bold,
                            color: isSelected ? Colors.white : AppColors.slateDark,
                          ),
                        ),
                        selected: isSelected,
                        selectedColor: AppColors.primary,
                        backgroundColor: AppColors.surface,
                        side: BorderSide(
                          color: isSelected ? AppColors.primary : Colors.grey.shade300,
                        ),
                        onSelected: (_) => setState(() => _activeFilter = f['key']!),
                      );
                    },
                  ),
                ),

                const SizedBox(height: 8),
                const Divider(height: 1),

                // Lista de notificaciones
                Expanded(
                  child: provider.isLoading && filtered.isEmpty
                      ? const Center(
                          child: CircularProgressIndicator(color: AppColors.primary),
                        )
                      : filtered.isEmpty
                          ? Center(
                              child: Padding(
                                padding: const EdgeInsets.all(24),
                                child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(
                                      Icons.notifications_none_rounded,
                                      size: 46,
                                      color: Colors.grey.shade400,
                                    ),
                                    const SizedBox(height: 10),
                                    const Text(
                                      'Sin notificaciones en esta vista',
                                      style: TextStyle(
                                        fontWeight: FontWeight.bold,
                                        fontSize: 14,
                                        color: AppColors.slateDark,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    const Text(
                                      'Aquí verás alertas de stock bajo, ventas, caja y postulaciones en tiempo real.',
                                      textAlign: TextAlign.center,
                                      style: TextStyle(
                                        fontSize: 12,
                                        color: AppColors.slateGray,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            )
                          : ListView.separated(
                              controller: scrollController,
                              padding: const EdgeInsets.all(14),
                              itemCount: filtered.length,
                              separatorBuilder: (_, _) => const SizedBox(height: 8),
                              itemBuilder: (context, index) {
                                final item = filtered[index];
                                return _buildNotificationTile(context, provider, item);
                              },
                            ),
                ),

                if (hasRead)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 10),
                    decoration: BoxDecoration(
                      color: AppColors.surface,
                      border: Border(top: BorderSide(color: Colors.grey.shade200)),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Sincronizado Web ↔ Móvil',
                          style: TextStyle(fontSize: 11, color: AppColors.slateGray),
                        ),
                        TextButton.icon(
                          onPressed: () => provider.clearReadNotifications(),
                          icon: const Icon(Icons.delete_sweep_outlined, size: 16, color: Colors.redAccent),
                          label: const Text(
                            'Limpiar leídas',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.bold,
                              color: Colors.redAccent,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
              ],
            );
          },
        );
      },
    );
  }

  Widget _buildNotificationTile(
    BuildContext context,
    NotificationProvider provider,
    AppNotification item,
  ) {
    final style = _resolveStyle(item);

    return InkWell(
      borderRadius: BorderRadius.circular(14),
      onTap: () async {
        if (!item.leida) {
          await provider.markAsRead(item.id);
        }
        if (context.mounted) {
          Navigator.pop(context);
          if (widget.navScope != null) {
            if (item.tipo == 'STOCK_BAJO' || item.modulo == 'inventario') {
              widget.navScope!.switchTab(2); // Inventario
            } else if (item.tipo == 'VENTA' || item.tipo == 'CAJA') {
              widget.navScope!.switchTab(0); // POS Caja
            }
          }
        }
      },
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: item.leida ? Colors.white : const Color(0xFFFFF1F2).withValues(alpha: 0.45),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: item.leida ? Colors.grey.shade200 : AppColors.primary.withValues(alpha: 0.3),
          ),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                color: style.bgColor,
                borderRadius: BorderRadius.circular(11),
              ),
              child: Icon(style.icon, color: style.fgColor, size: 20),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          item.titulo,
                          style: const TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: 13,
                            color: AppColors.slateDark,
                          ),
                        ),
                      ),
                      Text(
                        _formatRelative(item.createdAt),
                        style: const TextStyle(fontSize: 10, color: AppColors.slateGray),
                      ),
                    ],
                  ),
                  const SizedBox(height: 3),
                  Text(
                    item.mensaje,
                    style: const TextStyle(fontSize: 11.5, color: Colors.black87, height: 1.3),
                  ),
                  const SizedBox(height: 6),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                        decoration: BoxDecoration(
                          color: Colors.grey.shade100,
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Text(
                          _labelForTipo(item.tipo),
                          style: const TextStyle(
                            fontSize: 9.5,
                            fontWeight: FontWeight.bold,
                            color: AppColors.slateGray,
                          ),
                        ),
                      ),
                      if (!item.leida)
                        Row(
                          children: [
                            Container(
                              width: 7,
                              height: 7,
                              decoration: const BoxDecoration(
                                color: Colors.redAccent,
                                shape: BoxShape.circle,
                              ),
                            ),
                            const SizedBox(width: 4),
                            const Text(
                              'Nueva',
                              style: TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.bold,
                                color: AppColors.primary,
                              ),
                            ),
                          ],
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  _NotifVisualStyle _resolveStyle(AppNotification item) {
    switch (item.severidad) {
      case 'CRITICAL':
        return const _NotifVisualStyle(
          icon: Icons.error_outline_rounded,
          bgColor: Color(0xFFFEE2E2),
          fgColor: Color(0xFFDC2626),
        );
      case 'WARNING':
        return const _NotifVisualStyle(
          icon: Icons.warning_amber_rounded,
          bgColor: Color(0xFFFEF3C7),
          fgColor: Color(0xFFD97706),
        );
      case 'SUCCESS':
        return const _NotifVisualStyle(
          icon: Icons.check_circle_outline_rounded,
          bgColor: Color(0xFFD1FAE5),
          fgColor: Color(0xFF059669),
        );
      default:
        return const _NotifVisualStyle(
          icon: Icons.notifications_rounded,
          bgColor: Color(0xFFDBEAFE),
          fgColor: Color(0xFF2563EB),
        );
    }
  }

  String _labelForTipo(String tipo) {
    switch (tipo) {
      case 'STOCK_BAJO':
        return 'INVENTARIO';
      case 'VENTA':
        return 'VENTA POS';
      case 'ANULACION':
        return 'ANULACIÓN';
      case 'DEVOLUCION':
        return 'DEVOLUCIÓN';
      case 'CAJA':
        return 'CONTROL CAJA';
      case 'RECLUTAMIENTO':
        return 'RECLUTAMIENTO';
      default:
        return 'SISTEMA';
    }
  }

  String _formatRelative(String iso) {
    if (iso.isEmpty) return '';
    try {
      final dt = DateTime.parse(iso).toLocal();
      final diff = DateTime.now().difference(dt);
      if (diff.inSeconds < 60) return 'Ahora';
      if (diff.inMinutes < 60) return 'Hace ${diff.inMinutes}m';
      if (diff.inHours < 24) return 'Hace ${diff.inHours}h';
      return '${dt.day.toString().padLeft(2, '0')}/${dt.month.toString().padLeft(2, '0')}';
    } catch (_) {
      return '';
    }
  }
}

class _NotifVisualStyle {
  final IconData icon;
  final Color bgColor;
  final Color fgColor;

  const _NotifVisualStyle({
    required this.icon,
    required this.bgColor,
    required this.fgColor,
  });
}
