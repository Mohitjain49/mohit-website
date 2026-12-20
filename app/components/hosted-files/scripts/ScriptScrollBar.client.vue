<template>
<Teleport v-if="Boolean(codePreElement)" :to="codePreElement">
    <div id="mohit-scriptPage-horizontal-scrollbar" ref="script-horizontal-scrollbar" :style="mainScrollbarStyles">
        <div class="inner" :style="{ width: (String(scriptScrollWidth) + 'px') }"></div>
    </div>
</Teleport>
<Teleport to="[data-scrollbar-indicator-teleport-dest]">
    <div class="mohit-scriptPage-main-scrollbar-indicator" ref="script-main-scrollbar-indicator"></div>
</Teleport>
</template>

<script setup>
const PRE_ELEMENT_SCROLLABLE_CLASS = "is-scrollable";
const PRE_ELEMENT_NOT_SCROLLABLE_CLASS = "is-not-scrollable";

/** @type {AbortController} The Abort controller for this component's events. */
var eventsAbortController = null;
var scrollRafId = null;

const webData = useWebsiteDataStore();
const styleStore = useStyleStore();

const scrollbarRef = useTemplateRef('script-horizontal-scrollbar');
const mainScrollbarIndicator = useTemplateRef('script-main-scrollbar-indicator');
const mainScrollbarVisible = useElementVisibility(mainScrollbarIndicator);

/** @type {ShallowRef<HTMLElement>} This element is the scrollable element that displas the lines of code. */
const codePreElement = shallowRef(null);
const mounting = ref(false);
const scriptScrollable = ref(true);

const scriptScrollWidth = ref(0);
const scriptClientWidth = ref(0);

const hideStickyScrollbar = computed(() => {
    return ((!scriptScrollable.value) ||
        (mainScrollbarVisible.value) ||
        (webData.webFooterVisibility && webData.navFooterPresent) ||
        (styleStore.cssViewportHeight <= 200)
    );
});
const mainScrollbarStyles = computed(() => { return {
    display: (hideStickyScrollbar.value ? "none" : ""),
    width: (String(scriptClientWidth.value) + "px !important")
}});

/** This manages a Raf Loop that sets certain elements in this component given the Pre Element's Properties. */
const preElementDimensionsRaf = useRafFn(() => { onPreElementDimensionsChange(false); }, { immediate: false, fpsLimit: null });
watch(hideStickyScrollbar, (newValue) => { if(!newValue) { nextTick(() => { syncScroll(0, true); }); }});

// These hooks manage the event listeners that define the actions for this component.
onMounted(async () => { await mountScriptScrollbar(); });
onBeforeUnmount(() => { unmountScriptScrollbar(); });

/** This function mounts the full screen scroll bar and all its event listeners. */
async function mountScriptScrollbar() {
    try {
        if(mounting.value) { return; }
        mounting.value = true;

        await webData.waitForFullyMounted();
        await nextTick();
        codePreElement.value = document.getElementById(SCRIPT_HTML_ID);

        if(checkPreElementNotRecorded()) { throw new Error("Pre Element Not Detected."); }
        await nextTick();
        if(!Boolean(scrollbarRef.value)) { throw new Error("Sticky Scrollbar Not Detected."); }

        codePreElement.value.scrollTo({ top: 0, left: 0, behavior: "instant" });
        codePreElement.value.tabIndex = -1;

        eventsAbortController = new AbortController();
        const signal = eventsAbortController.signal;

        // This starts a Raf Loop that sets certain elements in this component given the Pre Element's Properties.
        onPreElementDimensionsChange(true);
        preElementDimensionsRaf.resume();
        signal.addEventListener("abort", () => { preElementDimensionsRaf.pause(); }, { once: true });

        scrollbarRef.value.addEventListener("contextmenu", (event) => { onScrollBarContextMenu(event); }, { signal });
        scrollbarRef.value.addEventListener("scroll", () => { syncScroll(1, false); }, { signal });
        codePreElement.value.addEventListener("scroll", () => { syncScroll(0, false); }, { signal });
    } catch(e) {
        if(import.meta.dev) { console.error(e); }
    } finally {
        mounting.value = false;
    }
}

/** This function unmounts the full screen scroll bar and all its actions. */
async function unmountScriptScrollbar() {
    await waitForBoolean(() => { return !(mounting.value); }, 15, 7000);
    await sleep(5);

    if(scrollRafId != null) { cancelAnimationFrame(scrollRafId); }
    if(eventsAbortController != null) { eventsAbortController.abort(); }
    scrollRafId = null;
}

/** This returns a boolean on whether the Pre Element is Present and Connected. */
function checkPreElementNotRecorded() { return !(Boolean(codePreElement.value) && Boolean(codePreElement.value.isConnected)); }

/**
 * This function runs every frame to get the pre element's dimensions.
 * @param {Boolean} firstRun This marks the function as its first time being run for the component.
 */
function onPreElementDimensionsChange(firstRun = false) {
    if(checkPreElementNotRecorded()) { return; }
    const preElementRaw = codePreElement.value;

    scriptClientWidth.value = preElementRaw.clientWidth;
    scriptScrollWidth.value = preElementRaw.scrollWidth;

    const oldScrollStatus = scriptScrollable.value;
    scriptScrollable.value = ((scriptClientWidth.value + 2) < scriptScrollWidth.value);
    const diffStatus = ((oldScrollStatus != scriptScrollable.value) || firstRun);

    if(diffStatus) {
        if(scriptScrollable.value) {
            preElementRaw.classList.add(PRE_ELEMENT_SCROLLABLE_CLASS);
            preElementRaw.classList.remove(PRE_ELEMENT_NOT_SCROLLABLE_CLASS);
        } else {
            preElementRaw.classList.remove(PRE_ELEMENT_SCROLLABLE_CLASS);
            preElementRaw.classList.add(PRE_ELEMENT_NOT_SCROLLABLE_CLASS);
        }
    }
}

/**
 * This function syncs the scroll between the pre element and the sticky scrollbar.
 * @param {0 | 1} triggerId "0" if the pre element scrolled, 1 if the sticky scrollbar scrolled.
 */
function syncScroll(triggerId = 0, cancelCurrentFrame = false) {
    if(checkPreElementNotRecorded() || !Boolean(scrollbarRef.value)) { return; }

    if(scrollRafId != null) {
        if(cancelCurrentFrame) {
            cancelAnimationFrame(scrollRafId);
        } else {
            return; // Returns to stop the scroll value from changing more than once a frame.
        }
    }

    scrollRafId = requestAnimationFrame(() => {
        if(triggerId == 0) {
            scrollbarRef.value.scrollLeft = codePreElement.value.scrollLeft;
            scrollRafId = null;
        } else if(triggerId == 1) {
            codePreElement.value.scrollLeft = scrollbarRef.value.scrollLeft;
            scrollRafId = null;
        }
    });
}

/**
 * This function runs when the user right clicks on the scrollbar.
 * @param {PointerEvent} event The event fired with the right click.
 */
function onScrollBarContextMenu(event) {
    if(event && !webData.checkActionCtrlOrMeta(event, false)) { event.preventDefault(); }
}
</script>

<style lang="scss" scoped>
#mohit-scriptPage-horizontal-scrollbar {
    position: fixed;
    bottom: 0px;
    width: inherit;
    overflow-x: auto;
    overflow-y: hidden;
    height: calc((18px * var(--mohit-css-to-window-height-ratio-safe)) / var(--recorded-dvr-safe));
    background: transparent;
    z-index: 14;
    scrollbar-width: auto !important;
    scrollbar-color: white #1c1d24 !important;
}
#mohit-scriptPage-horizontal-scrollbar .inner {
    height: 1px;
    width: 100%;
    background: linear-gradient(to right, white 0%, black 100%);
    background: transparent !important;
}

.mohit-scriptPage-main-scrollbar-indicator {
    width: 100%;
    height: 2px;
    background: transparent;
    scrollbar-width:  none !important;
    scrollbar-color: transparent transparent !important;
}
</style>