<template>
<Transition name="primary-widgets-transition" appear>
    <AnimatedIconButton v-if="showMinimizeWidget" id="minimizeScreen-widget" :title="minimizeTitle" :faIcon="'fa-compress'"
        :handleClick="() => { exitFS(); }"
    />
</Transition>
<Transition name="primary-widgets-transition" appear>
    <AnimatedIconButton v-if="!fullScreenSet" id="download-file-widget" :title="fileOptionsTitle"
        :faIcon="(onDocumentRoute ? 'fa-file-pdf' : 'fa-file-export')"
        :handleClick="() => { openOptions(); }"
    />
</Transition>
</template>

<script setup>
const webData = useWebsiteDataStore();
const documentStore = useDocumentStore();
const scriptsStore = useScriptsStore();
const styleStore = useStyleStore();

const fullScreenSet = getFullScreenSet();
const { onDocumentRoute } = storeToRefs(documentStore);

const minimizeTitle = computed(() => { return (onDocumentRoute.value ? "Minimize Document" : "Minimize Script"); });
const fileOptionsTitle = computed(() => { return (onDocumentRoute.value ? "Open Document Options" : "Open Script Options"); });

const hfBottomBarVisible = useState("hosted-file-bottom-bar-visible", () => { return false; });
const largeWindowWidth = computed(() => { return (onDocumentRoute.value && (styleStore.cssViewportWidth > (documentStore.customPdfWidth + 180))); });
const showMinimizeWidget = computed(() => { return (fullScreenSet.value && (!hfBottomBarVisible.value || largeWindowWidth.value)); });

/** This function opens the options for the file. */
function openOptions() {
    webData.bypassBodyClick();
    webData.setMenuOpen((onDocumentRoute.value ? DOCUMENT_MENU : SCRIPTS_MENU), true);
}

/** This function exits out of full screen mode for a hosted file. */
function exitFS() {
    if(!fullScreenSet.value) { return; }
    if(onDocumentRoute.value) {
        documentStore.toggleDocumentFullScreen();
    } else {
        scriptsStore.toggleScriptFullScreen();
    }
}
</script>

<style scoped lang="scss">
#minimizeScreen-widget {
    position: fixed;
    bottom: 12px;
    left: 12px;
    background-color: var(--dark-background);
    border: 2px solid var(--lightning-yellow);
    color: var(--lightning-yellow);
    height: 40px;
    width: 40px;
    border-radius: 50%;
    overflow: hidden;
    z-index: 1100;
    display: flex;
    justify-content: center;
    align-items: center;
    font-size: 20px;
    transition: var(--default-transition), scale 0.2s, opacity 0.5s, transform 0.5s;

    :fullscreen & {
        bottom: 16px;
        left: 16px;
    }
    &:hover {
        box-shadow: 0px 0px 10px 1px var(--lightning-yellow);
        scale: 1.1;
    }
}

#download-file-widget {
    position: fixed;
    bottom: 12px;
    left: 12px;
    background-color: var(--dark-background);
    border: 2px solid var(--website-light-text);
    color: var(--website-light-text);
    height: 40px;
    width: 40px;
    border-radius: 50%;
    overflow: hidden;
    z-index: 15;
    display: flex;
    justify-content: center;
    align-items: center;
    font-size: 20px;
    transition: var(--default-transition), scale 0.2s, opacity 0.5s, transform 0.5s;

    :fullscreen & {
        bottom: 16px;
        left: 16px;
    }
    &:hover {
        box-shadow: 0px 0px 10px 1px var(--website-light-text);
        scale: 1.1;
    }
}
</style>