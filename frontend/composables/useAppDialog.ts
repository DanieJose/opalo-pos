export type DialogVariant = 'success' | 'error' | 'warning' | 'info';
export type DialogMode = 'alert' | 'confirm' | 'prompt';

export interface AppDialogOptions {
  title?: string;
  variant?: DialogVariant;
  confirmText?: string;
  cancelText?: string;
  placeholder?: string;
  danger?: boolean;
}

interface DialogItem {
  id: number;
  mode: DialogMode;
  message: string;
  title: string;
  variant: DialogVariant;
  confirmText: string;
  cancelText: string;
  placeholder: string;
  defaultValue: string;
  danger: boolean;
  resolve: (value: any) => void;
}

const inferVariant = (message: string, mode: DialogMode): DialogVariant => {
  const lower = (message || '').toLowerCase();
  if (mode === 'confirm') {
    if (/eliminar|anular|desactivar|quitar/.test(lower)) return 'warning';
    return 'info';
  }
  if (
    /error|no se pudo|no se encontraron|inválid|restringid|debes |no hay |máximo|insuficiente|falló|solo un administrador|solo los administradores/.test(
      lower
    )
  ) {
    return 'error';
  }
  if (
    /exitosa|exitoso|éxito|guardad|actualizad|registrad|cread|ingresaron|copiada|finalizad|cerrad|devoluci/.test(
      lower
    )
  ) {
    return 'success';
  }
  if (/atención|cuidado|advertencia/.test(lower)) {
    return 'warning';
  }
  return 'info';
};

const defaultTitleFor = (variant: DialogVariant, mode: DialogMode): string => {
  if (mode === 'confirm') {
    return variant === 'warning' ? 'Confirmar Acción' : 'Confirmación Requerida';
  }
  if (mode === 'prompt') return 'Ingresar Valor';
  switch (variant) {
    case 'success':
      return 'Operación Exitosa';
    case 'error':
      return 'No se pudo completar';
    case 'warning':
      return 'Atención';
    default:
      return 'Aviso del Sistema';
  }
};

export const useAppDialog = () => {
  const queue = useState<DialogItem[]>('opalo_app_dialog_queue', () => []);
  const seq = useState<number>('opalo_app_dialog_seq', () => 0);

  const activeDialog = computed(() => queue.value[0] || null);

  const enqueue = (
    mode: DialogMode,
    message: string,
    defaultValue = '',
    options: AppDialogOptions = {}
  ): Promise<any> => {
    const cleanMsg = String(message ?? '').trim();
    const variant = options.variant || inferVariant(cleanMsg, mode);
    const title = options.title || defaultTitleFor(variant, mode);
    const isDanger =
      options.danger !== undefined
        ? options.danger
        : mode === 'confirm' && /eliminar|anular|desactivar|quitar/.test(cleanMsg.toLowerCase());

    return new Promise((resolve) => {
      seq.value += 1;
      queue.value.push({
        id: seq.value,
        mode,
        message: cleanMsg,
        title,
        variant,
        confirmText:
          options.confirmText ||
          (mode === 'alert' ? 'Aceptar' : mode === 'prompt' ? 'Aplicar' : 'Confirmar'),
        cancelText: options.cancelText || 'Cancelar',
        placeholder: options.placeholder || '',
        defaultValue,
        danger: isDanger,
        resolve
      });
    });
  };

  const showAlert = (message: string, options: AppDialogOptions = {}): Promise<void> => {
    return enqueue('alert', message, '', options);
  };

  const showConfirm = (message: string, options: AppDialogOptions = {}): Promise<boolean> => {
    return enqueue('confirm', message, '', options);
  };

  const showPrompt = (
    message: string,
    defaultValue = '',
    options: AppDialogOptions = {}
  ): Promise<string | null> => {
    return enqueue('prompt', message, defaultValue, options);
  };

  const resolveActiveDialog = (result: any) => {
    const current = queue.value.shift();
    if (current) {
      current.resolve(result);
    }
  };

  return {
    activeDialog,
    showAlert,
    showConfirm,
    showPrompt,
    resolveActiveDialog
  };
};
