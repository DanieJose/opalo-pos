<template>
  <Teleport to="body">
    <div
      v-if="modelValue"
      class="fixed inset-0 z-[95] bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      @click.self="closeModal"
    >
      <div class="bg-slate-900 text-white rounded-3xl max-w-md w-full overflow-hidden border border-slate-700/80 shadow-2xl">
        <!-- Cabecera -->
        <div class="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-gradient-to-tr from-opalo-600 to-rose-500 text-white flex items-center justify-center text-xl shadow-md">
              📸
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

        <!-- Visor / Vista Previa -->
        <div class="p-4 space-y-3">
          <div class="relative rounded-2xl overflow-hidden bg-black border border-slate-800 aspect-[4/3] flex items-center justify-center">
            <img
              v-if="capturedPreviewUrl"
              :src="capturedPreviewUrl"
              alt="Fotografía capturada"
              class="w-full h-full object-contain bg-black"
            />
            <video
              v-show="!capturedPreviewUrl"
              ref="videoRef"
              autoplay
              playsinline
              muted
              class="w-full h-full object-cover"
            ></video>

            <!-- Estado cargando -->
            <div
              v-if="isStarting"
              class="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center gap-2 text-center p-4"
            >
              <span class="animate-spin text-2xl">⏳</span>
              <p class="text-xs font-bold text-slate-200">Iniciando cámara...</p>
              <p class="text-[11px] text-slate-400">Permite el acceso a la cámara si el navegador lo solicita.</p>
            </div>
          </div>

          <!-- Error amigable -->
          <div
            v-if="errorMessage"
            class="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs space-y-1.5"
          >
            <p class="font-bold">⚠️ {{ errorMessage }}</p>
            <p class="text-[11px] text-rose-300/90">
              Puedes usar el botón <strong>Cámara Nativa</strong> abajo para tomar la foto directamente con la app de cámara de tu teléfono.
            </p>
          </div>

          <!-- Acciones después de capturar -->
          <div v-if="capturedFile" class="flex items-center gap-2 pt-1">
            <button
              type="button"
              @click="confirmCapturedPhoto"
              class="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-600/25"
            >
              <span>✅</span>
              <span>Usar esta Fotografía</span>
            </button>
            <button
              type="button"
              @click="retakePhoto"
              class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition cursor-pointer"
            >
              🔄 Volver a Tomar
            </button>
          </div>

          <!-- Controles en vivo -->
          <div v-else class="space-y-2.5 pt-1">
            <button
              type="button"
              @click="captureFrame"
              :disabled="isStarting || !!errorMessage"
              class="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-opalo-600 to-rose-600 hover:from-opalo-500 hover:to-rose-500 disabled:opacity-50 text-white text-xs font-black transition cursor-pointer shadow-lg shadow-opalo-500/25 flex items-center justify-center gap-2"
            >
              <span>📸</span>
              <span>Capturar Fotografía</span>
            </button>

            <div class="flex flex-wrap items-center gap-2">
              <button
                v-if="videoDevices.length > 1"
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
                <span>{{ torchEnabled ? 'Apagar Flash' : 'Flash' }}</span>
              </button>

              <label class="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-sky-300 transition cursor-pointer flex items-center gap-1.5 border border-slate-700">
                <span>📱</span>
                <span>Cámara Nativa</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  class="hidden"
                  @change="onNativeCameraFile"
                />
              </label>

              <button
                type="button"
                @click="closeModal"
                class="ml-auto px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
              >
                Cancelar
              </button>
            </div>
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
    default: 'Tomar Fotografía del Producto'
  },
  subtitle: {
    type: String,
    default: 'Enfoca el producto y presiona Capturar Fotografía'
  }
});

const emit = defineEmits(['update:modelValue', 'captured']);

const videoRef = ref(null);
const isStarting = ref(false);
const errorMessage = ref('');
const videoDevices = ref([]);
const currentDeviceIdx = ref(0);
const torchSupported = ref(false);
const torchEnabled = ref(false);
const capturedFile = ref(null);
const capturedPreviewUrl = ref('');

let activeStream = null;

const revokeCapturedPreview = () => {
  if (capturedPreviewUrl.value) {
    URL.revokeObjectURL(capturedPreviewUrl.value);
    capturedPreviewUrl.value = '';
  }
  capturedFile.value = null;
};

const stopCamera = () => {
  torchSupported.value = false;
  torchEnabled.value = false;
  if (activeStream) {
    activeStream.getTracks().forEach((t) => {
      try {
        t.stop();
      } catch {
        // Ignorar errores al detener track
      }
    });
    activeStream = null;
  }
  if (videoRef.value) {
    videoRef.value.srcObject = null;
  }
};

const refreshVideoDevices = async () => {
  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    videoDevices.value = all.filter((d) => d.kind === 'videoinput');
    const backIdx = videoDevices.value.findIndex((d) => /back|rear|trasera|environment/i.test(d.label || ''));
    if (backIdx >= 0) currentDeviceIdx.value = backIdx;
  } catch {
    videoDevices.value = [];
  }
};

const toggleTorch = async () => {
  const track = activeStream?.getVideoTracks?.()[0];
  if (!track || !torchSupported.value) return;
  const nextVal = !torchEnabled.value;
  try {
    await track.applyConstraints({ advanced: [{ torch: nextVal }] });
    torchEnabled.value = nextVal;
  } catch {
    torchSupported.value = false;
  }
};

const startStreamWithConstraints = async (videoConstraints) => {
  stopCamera();
  activeStream = await navigator.mediaDevices.getUserMedia({
    video: videoConstraints,
    audio: false
  });
  await nextTick();
  if (videoRef.value) {
    videoRef.value.srcObject = activeStream;
    await videoRef.value.play().catch(() => {});
  }
  const track = activeStream.getVideoTracks?.()[0];
  try {
    const caps = track?.getCapabilities?.();
    torchSupported.value = Boolean(caps && 'torch' in caps);
  } catch {
    torchSupported.value = false;
  }
};

const startCamera = async () => {
  if (!import.meta.client) return;
  revokeCapturedPreview();
  errorMessage.value = '';
  isStarting.value = true;

  try {
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      throw new Error('La cámara requiere conexión segura (HTTPS) o localhost en el navegador del celular.');
    }
    if (!navigator?.mediaDevices?.getUserMedia) {
      throw new Error('Tu navegador no soporta cámara web directa. Usa "Cámara Nativa".');
    }

    try {
      await startStreamWithConstraints({
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 960 }
      });
    } catch {
      await startStreamWithConstraints(true);
    }

    await refreshVideoDevices();
  } catch (err) {
    const rawMsg = err?.message || String(err || '');
    if (/NotAllowedError|Permission/i.test(rawMsg)) {
      errorMessage.value = 'Permiso de cámara denegado. Habilita el permiso en tu navegador.';
    } else if (/NotFoundError|Requested device not found/i.test(rawMsg)) {
      errorMessage.value = 'No se encontró ninguna cámara disponible en este dispositivo.';
    } else {
      errorMessage.value = rawMsg || 'No se pudo iniciar la cámara.';
    }
  } finally {
    isStarting.value = false;
  }
};

const switchCamera = async () => {
  if (videoDevices.value.length < 2) return;
  currentDeviceIdx.value = (currentDeviceIdx.value + 1) % videoDevices.value.length;
  isStarting.value = true;
  errorMessage.value = '';
  try {
    await startStreamWithConstraints({
      deviceId: { exact: videoDevices.value[currentDeviceIdx.value].deviceId },
      width: { ideal: 1280 },
      height: { ideal: 960 }
    });
  } catch {
    errorMessage.value = 'No se pudo cambiar a la cámara seleccionada.';
  } finally {
    isStarting.value = false;
  }
};

const captureFrame = () => {
  const video = videoRef.value;
  if (!video || !video.videoWidth || !video.videoHeight) return;

  const maxDim = 1200;
  let width = video.videoWidth;
  let height = video.videoHeight;
  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(video, 0, 0, width, height);

  canvas.toBlob(
    (blob) => {
      if (!blob) return;
      revokeCapturedPreview();
      const file = new File([blob], `producto-${Date.now()}.jpg`, { type: 'image/jpeg' });
      capturedFile.value = file;
      capturedPreviewUrl.value = URL.createObjectURL(blob);
    },
    'image/jpeg',
    0.86
  );
};

const retakePhoto = () => {
  revokeCapturedPreview();
};

const confirmCapturedPhoto = () => {
  if (!capturedFile.value) return;
  const file = capturedFile.value;
  stopCamera();
  capturedFile.value = null;
  if (capturedPreviewUrl.value) {
    URL.revokeObjectURL(capturedPreviewUrl.value);
    capturedPreviewUrl.value = '';
  }
  emit('captured', file);
  emit('update:modelValue', false);
};

const onNativeCameraFile = (event) => {
  const file = event.target?.files?.[0];
  if (!file) return;
  stopCamera();
  revokeCapturedPreview();
  emit('captured', file);
  emit('update:modelValue', false);
  if (event.target) event.target.value = '';
};

const closeModal = () => {
  stopCamera();
  revokeCapturedPreview();
  emit('update:modelValue', false);
};

watch(() => props.modelValue, async (isOpen) => {
  if (isOpen) {
    await startCamera();
  } else {
    stopCamera();
    revokeCapturedPreview();
  }
});

onBeforeUnmount(() => {
  stopCamera();
  revokeCapturedPreview();
});
</script>
