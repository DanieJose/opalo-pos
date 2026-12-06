class AppNotification {
  final int id;
  final String tipo;
  final String titulo;
  final String mensaje;
  final String modulo;
  final String? rutaWeb;
  final int? referenciaId;
  final String severidad;
  final bool leida;
  final String createdAt;

  const AppNotification({
    required this.id,
    required this.tipo,
    required this.titulo,
    required this.mensaje,
    required this.modulo,
    this.rutaWeb,
    this.referenciaId,
    required this.severidad,
    required this.leida,
    required this.createdAt,
  });

  factory AppNotification.fromJson(Map<String, dynamic> json) {
    final rawLeida = json['leida'];
    final isRead = rawLeida == true || rawLeida == 1 || rawLeida == '1';

    return AppNotification(
      id: int.tryParse(json['id']?.toString() ?? '0') ?? 0,
      tipo: (json['tipo'] ?? 'SISTEMA').toString(),
      titulo: (json['titulo'] ?? 'Notificación').toString(),
      mensaje: (json['mensaje'] ?? '').toString(),
      modulo: (json['modulo'] ?? 'sistema').toString(),
      rutaWeb: json['ruta_web']?.toString(),
      referenciaId: json['referencia_id'] != null
          ? int.tryParse(json['referencia_id'].toString())
          : null,
      severidad: (json['severidad'] ?? 'INFO').toString(),
      leida: isRead,
      createdAt: (json['created_at'] ?? '').toString(),
    );
  }

  AppNotification copyWith({bool? leida}) {
    return AppNotification(
      id: id,
      tipo: tipo,
      titulo: titulo,
      mensaje: mensaje,
      modulo: modulo,
      rutaWeb: rutaWeb,
      referenciaId: referenciaId,
      severidad: severidad,
      leida: leida ?? this.leida,
      createdAt: createdAt,
    );
  }
}
