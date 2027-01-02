<template>
<div ref="doc-top-bar" class="mohit-document-topBar" :style="topBarStyle">
    <div class="mohit-document-topBar-sideSection">
        <button class="doc-save-opt" @click="documentStore.downloadDoc()"
            :title="documentStore.downloadTitle"
            v-action-cursor="documentStore.documentDownloadStatus" v-pulse-loop>

            <FontAwesomeActionIcon :baseIcon="DOCUMENT_DOWNLOAD_BASE_ICON" :status="documentStore.documentDownloadStatus" />
        </button>
        <button class="doc-save-opt" v-if="webData.saveAsSupported"
            @click="documentStore.saveDoc()"
            :title="documentStore.saveDocTitle"
            v-action-cursor="documentStore.documentSaveStatus" v-pulse-loop>

            <FontAwesomeActionIcon :baseIcon="DOCUMENT_SAVE_BASE_ICON" :status="documentStore.documentSaveStatus" />
        </button>
        <button class="doc-save-opt" v-if="webData.shareSupported"
            @click="documentStore.shareDoc()"
            :title="documentStore.shareTitle"
            v-action-cursor="documentStore.documentShareStatus" v-pulse-loop>

            <FontAwesomeActionIcon :baseIcon="DOCUMENT_SHARE_BASE_ICON" :status="documentStore.documentShareStatus" />
        </button>

        <button class="doc-save-opt" v-if="documentStore.iframeSupported"
            @click="(event) => { documentStore.callCustomPrint(event); }"
            :style="documentStore.customPrintCursor"
            :title="documentStore.customPrintTitle" v-pulse-loop>

            <FontAwesomeActionIcon :baseIcon="DOCUMENT_PRINT_BASE_ICON" :status="documentStore.documentCustomPrintStatus" />
        </button>
        <button class="doc-save-opt" v-if="(documentStore.iframeSupported && documentStore.browserPdfViewerPresent)"
            :title="documentStore.printTitle"
            @click="(event) => { documentStore.callBrowserPrint(event); }"
            :style="documentStore.printCursor" v-pulse-loop>

            <FontAwesomeActionIcon :baseIcon="DOCUMENT_PRINT_BASE_ICON" :status="documentStore.documentPrintStatus" :browserPrint="true" />
        </button>
    </div>
    <div class="mohit-document-topBar-sideSection">
        <button class="flame largeSvg" v-if="documentStore.onResumeRoute" @click="openWebsiteMenu(RESUME_MENU)" title="Edit Resume Components" v-pulse-loop>
            <FontAwesomeIcon icon="fa-gears" />
        </button>
        <button class="flame" v-if="documentStore.onCreateGithubRepoRoute" @click="documentStore.scrollToPage(2)" title="Scroll To Table Of Contents" v-pulse-loop>
            <FontAwesomeIcon icon="fa-list" />
        </button>
        <button class="largeSvg" @click="openWebsiteMenu(DOCUMENT_MENU)" title="Open Document Options" v-pulse-loop>
            <FontAwesomeIcon icon="fa-file-pdf" />
        </button>
        <button @click="documentStore.toggleDocumentFullScreen()" :title="fullScreenStore.elementTitle" v-pulse-loop>
            <FontAwesomeIcon :icon="fullScreenStore.faIcon" />
        </button>
    </div>
</div>
</template>

<script setup>
const webData = useWebsiteDataStore();
const fullScreenStore = useFullScreenStore();
const documentStore = useDocumentStore();

const visibilityRootMargin = computed(() => { return (fullScreenStore.fullScreenSet ? "0px 0px 0px 0px" : "-64px 0px 0px 0px"); });
const topBarRef = useTemplateRef('doc-top-bar');
const topBarVisible = useElementVisibility(topBarRef, { rootMargin: visibilityRootMargin });

const topBarStyle = computed(() => {
    const loadPercent = (documentStore.customPrintRenderInProgress ? documentStore.customPrintRenderProgress : 0);
    return { "--action-progress-pct": (String(loadPercent) + "%"), boxShadow: ((loadPercent == 0) ? "" : "0px 0px 10px 2px black") }
});

onAfterMounted(() => { documentStore.documentTopBarVisible = topBarVisible.value; });
onBeforeUnmount(() => { documentStore.documentTopBarVisible = false; });
watch(topBarVisible, () => { documentStore.documentTopBarVisible = topBarVisible.value; });

/** This function opens the document menu. */
function openWebsiteMenu(index = 3) {
    webData.bypassBodyClick();
    webData.setMenuOpen(index, true);
}
</script>