<template>
  <div>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <AppDialogHost />
  </div>
</template>

<script setup>
const { fetchCompanyConfig } = useCompanyConfig();
const { showAlert } = useAppDialog();

// Cargar la configuración institucional de la empresa (logo, datos fiscales, SAR) en SSR e hidratación
await callOnce(async () => {
  await fetchCompanyConfig();
});

onMounted(() => {
  if (import.meta.client) {
    window.alert = (message) => {
      void showAlert(String(message ?? ''));
    };
  }
});
</script>

