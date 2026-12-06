import 'package:flutter/foundation.dart';
import '../core/constants/api_constants.dart';
import '../core/network/api_client.dart';
import '../core/network/socket_service.dart';
import '../models/notification_model.dart';

class NotificationProvider extends ChangeNotifier {
  final ApiClient _client = ApiClient();
  final SocketService _socket = SocketService();

  List<AppNotification> _notifications = [];
  int _unreadCount = 0;
  int _lowStockCount = 0;
  bool _isLoading = false;

  List<AppNotification> get notifications => _notifications;
  int get unreadCount => _unreadCount;
  int get lowStockCount => _lowStockCount;
  bool get isLoading => _isLoading;

  NotificationProvider() {
    _initSocketListeners();
  }

  void _initSocketListeners() {
    _socket.on('pos:notificacion_nueva', (data) {
      if (data is Map) {
        try {
          final incoming = AppNotification.fromJson(Map<String, dynamic>.from(data));
          if (incoming.id > 0 && !_notifications.any((n) => n.id == incoming.id)) {
            _notifications = [incoming, ..._notifications].take(50).toList();
            _recalculateUnread();
            notifyListeners();
          }
        } catch (e) {
          debugPrint('[NotificationProvider] Error parseando nueva notificación: $e');
        }
      }
    });

    _socket.on('pos:notificacion_leida', (data) {
      if (data is Map && data['id'] != null) {
        final targetId = int.tryParse(data['id'].toString());
        if (targetId != null) {
          _notifications = _notifications
              .map((n) => n.id == targetId ? n.copyWith(leida: true) : n)
              .toList();
          _recalculateUnread();
          notifyListeners();
        }
      }
    });

    _socket.on('pos:notificaciones_leidas_todas', (_) {
      _notifications = _notifications.map((n) => n.copyWith(leida: true)).toList();
      _unreadCount = 0;
      notifyListeners();
    });

    _socket.on('pos:notificaciones_limpiadas', (_) {
      _notifications = _notifications.where((n) => !n.leida).toList();
      _recalculateUnread();
      notifyListeners();
    });

    _socket.on('pos:stock_updated', (_) {
      loadNotifications(silent: true);
    });
  }

  void _recalculateUnread() {
    _unreadCount = _notifications.where((n) => !n.leida).length;
  }

  Future<void> loadNotifications({bool silent = false}) async {
    if (!silent) {
      _isLoading = true;
      notifyListeners();
    }

    try {
      final response = await _client.dio.get(
        ApiConstants.notifications,
        queryParameters: {'limit': 40},
      );

      if (response.data['success'] == true) {
        final List list = response.data['data'] ?? [];
        _notifications = list
            .map((e) => AppNotification.fromJson(Map<String, dynamic>.from(e)))
            .toList();

        final meta = response.data['meta'];
        if (meta is Map) {
          _unreadCount = int.tryParse(meta['unreadCount']?.toString() ?? '') ??
              _notifications.where((n) => !n.leida).length;
          _lowStockCount = int.tryParse(meta['lowStockCount']?.toString() ?? '0') ?? 0;
        } else {
          _recalculateUnread();
        }
      }
    } catch (e) {
      debugPrint('[NotificationProvider] Error cargando notificaciones: $e');
    }

    _isLoading = false;
    notifyListeners();
  }

  Future<void> markAsRead(int id) async {
    _notifications = _notifications
        .map((n) => n.id == id ? n.copyWith(leida: true) : n)
        .toList();
    _recalculateUnread();
    notifyListeners();

    try {
      await _client.dio.patch('${ApiConstants.notifications}/$id/leer');
    } catch (e) {
      debugPrint('[NotificationProvider] Error marcando leída: $e');
    }
  }

  Future<void> markAllAsRead() async {
    _notifications = _notifications.map((n) => n.copyWith(leida: true)).toList();
    _unreadCount = 0;
    notifyListeners();

    try {
      await _client.dio.patch('${ApiConstants.notifications}/leer-todas');
    } catch (e) {
      debugPrint('[NotificationProvider] Error marcando todas como leídas: $e');
    }
  }

  Future<void> clearReadNotifications() async {
    _notifications = _notifications.where((n) => !n.leida).toList();
    _recalculateUnread();
    notifyListeners();

    try {
      await _client.dio.delete('${ApiConstants.notifications}/limpiar');
    } catch (e) {
      debugPrint('[NotificationProvider] Error limpiando leídas: $e');
    }
  }
}
