<template>
<NavigationMain />
<QrcodeTool v-if="(webData.showSharePopup && !fullScreenSet)" />
<VolumeWidget />
<NuxtPage />

<NuxtLoadingIndicator :color="LOADING_BAR_COLOR" :height="2" />
<WebCover v-if="(webData.useWebpageCover && !fullScreenSet)" :zIndex="500" />
<Teleport to="body"> <div id="invisible-css-layout"></div> </Teleport>
</template>

<script setup>
const LOADING_BAR_COLOR = "linear-gradient(to right, var(--blue-one) 0%, var(--blue-two) 100%)";
const webData = useWebsiteDataStore();
const fullScreenSet = getFullScreenSet();

onMounted(async() => { await webData.mountStore(); });
onBeforeUnmount(() => { webData.unmountStore(); });
</script>