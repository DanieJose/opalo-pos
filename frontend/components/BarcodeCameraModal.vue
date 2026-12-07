<template>
  <Teleport to="body">
    <div
      v-if="modelValue"
      class="fixed inset-0 z-[90] bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      @click.self="closeModal"
    >
      <div class="bg-slate-900 text-white rounded-3xl max-w-md w-full overflow-hidden border border-slate-700/80 shadow-2xl">
        <!-- Cabecera -->
        <div class="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-gradient-to-tr from-sky-500 to-opalo-500 text-white flex items-center justify-center text-xl shadow-md">
              📷
            </div>
            <div>
              <h3 class="text-sm sm:text-base font-black tracking-tight">{{ title }}</h3>
              <p class="text-[11px] text-slate-400">{{ subtitle }}</p>
            </div>
          </div>

          <button
            type="button"
            @click="closeModal"
            class="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold flex items-center justify-center transition cursor-pointer shrink-0"
            title="Cerrar cámara"
          >
            ✕
          </button>
        </div>

        <!-- Visor de Cámara -->
        <div class="p-4 space-y-3">
          <div class="relative rounded-2xl overflow-hidden bg-black border border-slate-800 min-h-[260px] flex items-center justify-center">
            <div :id="scannerElementId" class="w-full"></div>

            <!-- Estado cargando -->
            <div
              v-if="isStarting"
              class="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center gap-2 text-center p-4"
            >
              <span class="animate-spin text-2xl">⏳</span>
              <p class="text-xs font-bold text-slate-200">Iniciando cámara en modo escáner...</p>
              <p class="text-[11px] text-slate-400">Permite el acceso a la cámara si el navegador lo solicita.</p>
            </div>
          </div>

          <!-- Error amigable + alternativa foto -->
          <div
            v-if="errorMessage"
            class="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs space-y-1.5"
          >
            <p class="font-bold">⚠️ {{ errorMessage }}</p>
            <p class="text-[11px] text-rose-300/90">
              También puedes usar el botón <strong>Tomar Foto del Código</strong> abajo para decodificarlo desde la cámara nativa.
            </p>
          </div>

          <!-- Guía rápida -->
          <p v-else class="text-[11px] text-center text-slate-400">
            Centra el código de barras dentro del recuadro horizontal. Se capturará automáticamente.
          </p>

          <!-- Controles de Cámara / Linterna / Foto -->
          <div class="flex flex-wrap items-center gap-2 pt-1">
            <button
              v-if="cameras.length > 1"
              type="button"
              @click="switchCamera"
              :disabled="isStarting"
              class="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-bold text-slate-200 transition cursor-pointer flex items-center gap-1.5"
            >
              <span>🔄</span>
              <span>Cambiar Cámara</span>
            </button>

            <button
              v-if="torchSupported"
              type="button"
              @click="toggleTorch"
              class="px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 border"
              :class="torchEnabled
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'"
            >
              <span>🔦</span>
              <span>{{ torchEnabled ? 'Apagar Flash' : 'Encender Flash' }}</span>
            </button>

            <label class="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-sky-300 transition cursor-pointer flex items-center gap-1.5 border border-slate-700">
              <span>📸</span>
              <span>Tomar Foto del Código</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                class="hidden"
                @change="onScanImageFile"
              />
            </label>

            <button
              type="button"
              @click="closeModal"
              class="ml-auto px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black transition cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false
  },
  title: {
    type: String,
    default: 'Escanear Código de Barras'
  },
  subtitle: {
    type: String,
    default: 'Usa la cámara de tu celular para capturar el código'
  }
});

const emit = defineEmits(['update:modelValue', 'detected']);

const scannerElementId = `opalo-barcode-scanner-${Math.random().toString(36).slice(2, 9)}`;
const isStarting = ref(false);
const errorMessage = ref('');
const cameras = ref([]);
const currentCameraIdx = ref(0);
const torchSupported = ref(false);
const torchEnabled = ref(false);

let html5QrInstance = null;
let Html5QrcodeClass = null;
let supportedFormats = null;
let hasCaptured = false;

const playBeep = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 1100;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      osc.stop();
      ctx.close?.();
    }, 110);
  } catch {
    // Audio feedback opcional
  }
};

const stopScanner = async () => {
  torchEnabled.value = false;
  torchSupported.value = false;
  if (!html5QrInstance) return;
  try {
    if (html5QrInstance.isScanning) {
      await html5QrInstance.stop();
    }
    html5QrInstance.clear();
  } catch {
    // Ignorar errores al detener stream ya cerrado
  } finally {
    html5QrInstance = null;
  }
};

const checkTorchSupport = () => {
  try {
    const caps = html5QrInstance?.getRunningTrackCapabilities?.();
    torchSupported.value = Boolean(caps && 'torch' in caps);
  } catch {
    torchSupported.value = false;
  }
};

const toggleTorch = async () => {
  if (!html5QrInstance || !torchSupported.value) return;
  const nextVal = !torchEnabled.value;
  try {
    await html5QrInstance.applyVideoConstraints({
      advanced: [{ torch: nextVal }]
    });
    torchEnabled.value = nextVal;
  } catch {
    torchSupported.value = false;
  }
};

const loadScannerLib = async () => {
  if (Html5QrcodeClass && supportedFormats) return;
  const mod = await import('html5-qrcode');
  Html5QrcodeClass = mod.Html5Qrcode;
  const F = mod.Html5QrcodeSupportedFormats;
  supportedFormats = [
    F.EAN_13,
    F.EAN_8,
    F.UPC_A,
    F.UPC_E,
    F.CODE_128,
    F.CODE_39,
    F.CODE_93,
    F.ITF,
    F.CODABAR,
    F.QR_CODE,
    F.DATA_MATRIX
  ];
};

const onScanSuccess = async (decodedText) => {
  if (hasCaptured) return;
  const cleaned = (decodedText || '').trim();
  if (!cleaned) return;
  hasCaptured = true;
  playBeep();
  await stopScanner();
  emit('detected', cleaned);
  emit('update:modelValue', false);
};

const startWithCameraTarget = async (cameraTarget) => {
  await stopScanner();
  html5QrInstance = new Html5QrcodeClass(scannerElementId, {
    formatsToSupport: supportedFormats,
    useBarCodeDetectorIfSupported: true,
    verbose: false
  });

  const config = {
    fps: 12,
    qrbox: (viewfinderWidth, viewfinderHeight) => {
      const w = Math.min(Math.max(Math.floor(viewfinderWidth * 0.84), 200), 340);
      const h = Math.min(Math.max(Math.floor(viewfinderHeight * 0.45), 110), 170);
      return { width: w, height: h };
    },
    aspectRatio: 1.333
  };

  await html5QrInstance.start(cameraTarget, config, onScanSuccess, () => {});
  checkTorchSupport();
};

const startScanner = async () => {
  if (!import.meta.client) return;
  hasCaptured = false;
  errorMessage.value = '';
  isStarting.value = true;

  try {
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      throw new Error('La cámara requiere conexión segura (HTTPS) o localhost en el navegador del celular.');
    }

    await loadScannerLib();
    await nextTick();

    try {
      const available = await Html5QrcodeClass.getCameras();
      cameras.value = available || [];
      const backIdx = cameras.value.findIndex((c) => /back|rear|trasera|environment/i.test(c.label || ''));
      currentCameraIdx.value = backIdx >= 0 ? backIdx : Math.max(0, cameras.value.length - 1);
    } catch {
      cameras.value = [];
    }

    try {
      await startWithCameraTarget({ facingMode: 'environment' });
    } catch (envErr) {
      if (cameras.value.length > 0) {
        await startWithCameraTarget(cameras.value[currentCameraIdx.value].id);
      } else {
        throw envErr;
      }
    }
  } catch (err) {
    const rawMsg = err?.message || String(err || '');
    if (/NotAllowedError|Permission/i.test(rawMsg)) {
      errorMessage.value = 'Permiso de cámara denegado. Habilita la cámara en la configuración de tu navegador.';
    } else if (/NotFoundError|Requested device not found/i.test(rawMsg)) {
      errorMessage.value = 'No se detectó ninguna cámara disponible en este dispositivo.';
    } else if (/HTTPS|secure context/i.test(rawMsg)) {
      errorMessage.value = rawMsg;
    } else {
      errorMessage.value = 'No se pudo iniciar la vista en vivo de la cámara.';
    }
  } finally {
    isStarting.value = false;
  }
};

const switchCamera = async () => {
  if (cameras.value.length < 2) return;
  currentCameraIdx.value = (currentCameraIdx.value + 1) % cameras.value.length;
  isStarting.value = true;
  errorMessage.value = '';
  try {
    await startWithCameraTarget(cameras.value[currentCameraIdx.value].id);
  } catch {
    errorMessage.value = 'No se pudo cambiar a la cámara seleccionada.';
  } finally {
    isStarting.value = false;
  }
};

const onScanImageFile = async (event) => {
  const file = event.target?.files?.[0];
  if (!file) return;
  errorMessage.value = '';
  try {
    await loadScannerLib();
    await stopScanner();
    html5QrInstance = new Html5QrcodeClass(scannerElementId, {
      formatsToSupport: supportedFormats,
      useBarCodeDetectorIfSupported: true,
      verbose: false
    });
    const decoded = await html5QrInstance.scanFile(file, false);
    await onScanSuccess(decoded);
  } catch {
    errorMessage.value = 'No se detectó un código de barras legible en la imagen. Intenta acercando más la cámara y con buena luz.';
    await startScanner();
  } finally {
    if (event.target) event.target.value = '';
  }
};

const closeModal = async () => {
  await stopScanner();
  emit('update:modelValue', false);
};

watch(() => props.modelValue, async (isOpen) => {
  if (isOpen) {
    await startScanner();
  } else {
    await stopScanner();
  }
});

onBeforeUnmount(() => {
  stopScanner();
});
</script>

<style scoped>
:deep(video) {
  width: 100% !important;
  border-radius: 1rem;
  object-fit: cover;
}
</style>
