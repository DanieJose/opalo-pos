<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="activeDialog"
        class="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        @click.self="onBackdropClick"
      >
        <Transition
          appear
          enter-active-class="transition duration-200 ease-out"
          enter-from-class="opacity-0 scale-95 translate-y-2"
          enter-to-class="opacity-100 scale-100 translate-y-0"
        >
          <div
            :key="activeDialog.id"
            role="dialog"
            aria-modal="true"
            class="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200/90 overflow-hidden"
          >
            <!-- Barra superior de estado -->
            <div class="h-1.5 w-full" :class="accentBarClass"></div>

            <div class="p-6 space-y-4">
              <!-- Cabecera institucional -->
              <div class="flex items-start gap-3.5">
                <div
                  class="w-11 h-11 rounded-2xl flex items-center justify-center text-xl font-black shrink-0 shadow-xs border"
                  :class="iconBoxClass"
                >
                  <span v-if="activeDialog.variant === 'success'">✓</span>
                  <span v-else-if="activeDialog.variant === 'error'">!</span>
                  <span v-else-if="activeDialog.variant === 'warning'">⚠</span>
                  <span v-else>i</span>
                </div>

                <div class="flex-1 min-w-0 pt-0.5">
                  <p class="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
                    {{ companyConfig?.nombre_empresa || 'Ópalo Accesorios' }} • Sistema POS
                  </p>
                  <h3 class="text-base font-black text-slate-900 leading-tight mt-0.5">
                    {{ activeDialog.title }}
                  </h3>
                </div>

                <button
                  type="button"
                  @click="onCancel"
                  class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold text-xs flex items-center justify-center transition cursor-pointer shrink-0"
                  aria-label="Cerrar"
                >
                  ✕
                </button>
              </div>

              <!-- Cuerpo del mensaje -->
              <div class="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-4">
                <p class="text-sm text-slate-700 font-medium leading-relaxed whitespace-pre-line">
                  {{ activeDialog.message }}
                </p>

                <!-- Campo de texto si es Prompt -->
                <div v-if="activeDialog.mode === 'prompt'" class="mt-3">
                  <input
                    ref="promptInputRef"
                    v-model="promptValue"
                    type="text"
                    :placeholder="activeDialog.placeholder"
                    @keydown.enter.prevent="onConfirm"
                    class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-opalo-500"
                  />
                </div>
              </div>

              <!-- Acciones -->
              <div class="flex items-center justify-end gap-2.5 pt-1">
                <button
                  v-if="activeDialog.mode !== 'alert'"
                  type="button"
                  @click="onCancel"
                  class="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                >
                  {{ activeDialog.cancelText }}
                </button>

                <button
                  ref="confirmButtonRef"
                  type="button"
                  @click="onConfirm"
                  class="px-5 py-2.5 rounded-xl text-white text-xs font-black transition cursor-pointer shadow-md"
                  :class="confirmButtonClass"
                >
                  {{ activeDialog.confirmText }}
                </button>
              </div>
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
const { activeDialog, resolveActiveDialog } = useAppDialog();
const { companyConfig } = useCompanyConfig();

const promptValue = ref('');
const promptInputRef = ref(null);
const confirmButtonRef = ref(null);

const accentBarClass = computed(() => {
  switch (activeDialog.value?.variant) {
    case 'success':
      return 'bg-gradient-to-r from-emerald-500 to-teal-500';
    case 'error':
      return 'bg-gradient-to-r from-rose-500 to-red-600';
    case 'warning':
      return 'bg-gradient-to-r from-amber-400 to-orange-500';
    default:
      return 'bg-gradient-to-r from-opalo-600 to-rose-500';
  }
});

const iconBoxClass = computed(() => {
  switch (activeDialog.value?.variant) {
    case 'success':
      return 'bg-emerald-50 text-emerald-600 border-emerald-200';
    case 'error':
      return 'bg-rose-50 text-rose-600 border-rose-200';
    case 'warning':
      return 'bg-amber-50 text-amber-600 border-amber-200';
    default:
      return 'bg-sky-50 text-sky-600 border-sky-200';
  }
});

const confirmButtonClass = computed(() => {
  if (activeDialog.value?.danger || activeDialog.value?.variant === 'error') {
    return 'bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 shadow-rose-500/25';
  }
  if (activeDialog.value?.variant === 'success') {
    return 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-500/25';
  }
  if (activeDialog.value?.variant === 'warning') {
    return 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 shadow-amber-500/25';
  }
  return 'bg-slate-900 hover:bg-slate-800 shadow-slate-900/20';
});

const onConfirm = () => {
  const dlg = activeDialog.value;
  if (!dlg) return;
  if (dlg.mode === 'alert') resolveActiveDialog(undefined);
  else if (dlg.mode === 'confirm') resolveActiveDialog(true);
  else resolveActiveDialog(promptValue.value);
};

const onCancel = () => {
  const dlg = activeDialog.value;
  if (!dlg) return;
  if (dlg.mode === 'alert') resolveActiveDialog(undefined);
  else if (dlg.mode === 'confirm') resolveActiveDialog(false);
  else resolveActiveDialog(null);
};

const onBackdropClick = () => {
  if (activeDialog.value?.mode === 'alert') {
    onConfirm();
  }
};

const handleKeydown = (e) => {
  if (!activeDialog.value) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    onCancel();
  } else if (e.key === 'Enter' && activeDialog.value.mode === 'alert') {
    e.preventDefault();
    onConfirm();
  }
};

watch(activeDialog, async (dlg) => {
  if (!dlg) return;
  promptValue.value = dlg.defaultValue || '';
  await nextTick();
  if (dlg.mode === 'prompt') {
    promptInputRef.value?.focus();
    promptInputRef.value?.select?.();
  } else {
    confirmButtonRef.value?.focus();
  }
});

onMounted(() => {
  if (import.meta.client) {
    window.addEventListener('keydown', handleKeydown);
  }
});

onBeforeUnmount(() => {
  if (import.meta.client) {
    window.removeEventListener('keydown', handleKeydown);
  }
});
</script>
