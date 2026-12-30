<template>
<Transition name="fs-scroll-transition" fade>
    <div v-if="scrollProgress.show" :class="autoscrollBarClasses">
        <div class="inner" :style="('width:' + scrollProgress.pct + '%')"></div>
    </div>
</Transition>
<Transition name="fs-scroll-transition" fade>
    <div v-if="(scrollProgress.show && onTouchScreen)" class="mohit-scroll-topRight-square"></div>
</Transition>

<div v-show="fsScrollable" :class="mainScrollbarClasses" ref="fs-scrollbar-container">
    <button ref="fs-scrollbar-top-button" :class="topArrowClasses" :[NO_SOUND_ATTRIBUTE]="''">
        <FontAwesomeIcon icon="fa-play" :rotation="'270'" />
    </button>
    <div ref="fs-scrollbar-main-body" class="mohit-scrollBar-body">
        <div ref="fs-scrollbar-thumb" class="mohit-scrollBar-thumb-wrapper" :style="scrollbarThumbStyle">
            <div :class="thumbClasses"></div>
        </div>
    </div>
    <button ref="fs-scrollbar-bottom-button" :class="bottomArrowClasses" :[NO_SOUND_ATTRIBUTE]="''">
        <FontAwesomeIcon icon="fa-play" :rotation="'90'" />
    </button>
</div>
</template>

<script setup>
const NO_OVERFLOW_CLASS = "fullscreen-noOverflow";

const styleStore = useStyleStore();
const scrollStore = useScrollStore();
const webData = useWebsiteDataStore();

const { scrollProgress, isScrolling } = storeToRefs(scrollStore);
const { mouseY, onTouchScreen } = storeToRefs(styleStore);
const { onScriptRoute } = storeToRefs(useScriptsStore());

const scrollbarContainerElement = useTemplateRef('fs-scrollbar-container');
const scrollbarBodyElement = useTemplateRef('fs-scrollbar-main-body');
const scrollbarThumbElement = useTemplateRef('fs-scrollbar-thumb');
const arrowDownElement = useTemplateRef('fs-scrollbar-bottom-button');
const arrowUpElement = useTemplateRef('fs-scrollbar-top-button');

/** @type {AbortController} The Abort controller for this component's events. */
var eventsAbortController = null;
var scrollAnimationFrame = null;
var pointerHoldTimeout = null;
var autoscrollClassTimeout = null;
var lastTime = -1;

const mounting = ref(false);
const mousePressedOnThumb = ref(false);
const mousePressedOnArrow = ref(0);

const startY = ref(0);
const startScrollTop = ref(0);
const isAutoscrollingClass = ref(false);

const fsScrollable = ref(false);
const fsAtTop = ref(false);
const fsAtBottom = ref(false);
const verticalScrollPercent = ref(0);
const fsClientInView = ref(0);

const props = defineProps({ fsElement: { type: HTMLElement, required: true } });
const wholeFileInView = useState("whole-hosted-file-in-view", () => { return false; });

/** This sets the style for the scrollbar's thumb based on how far the user scrolled down. */
const scrollbarThumbStyle = computed(() => {
    const inView = fsClientInView.value;
    const topNum = String(fsScrollable.value ? ((verticalScrollPercent.value / inView) * (100 - inView)) : 0);
    return { height: (inView + "%"), transform: ("translateY(" + topNum + "%)") }
});

const mainScrollbarClasses = computed(() => {
    const actualAutoscrollClass = (scrollProgress.value.show ? "is-actually-autoscrolling" : "");
    const autoscrollEffectClass = (isAutoscrollingClass.value ? 'is-autoscrolling' : '');
    return ['mohit-scrollBar', (onScriptRoute.value ? 'opaque' : ''), autoscrollEffectClass, actualAutoscrollClass];
});
const thumbClasses = computed(() => {
    const isScrollingClass = ((isScrolling.value || scrollProgress.value.show) ? 'is-scrolling' : '')
    return ['inner', (mousePressedOnThumb.value ? 'active' : ''), isScrollingClass];
});

const topArrowClasses = computed(() => {
    return ['top', ((mousePressedOnArrow.value == -1) ? 'active' : ''), (fsAtTop.value ? NO_ACTION_CLASS : '')];
});
const bottomArrowClasses = computed(() => {
    return ['bottom', ((mousePressedOnArrow.value == 1) ? 'active' : ''), (fsAtBottom.value ? NO_ACTION_CLASS : '')];
});
const autoscrollBarClasses = computed(() => {
    return ['mohit-fs-autoscroll-progressBar', (onScriptRoute.value ? 'opaque' : '')];
});

/** This manages a Raf Loop that sets certain elements in this component given the Full Screen Element's Properties. */
const fsElementDimensionsRaf = useRafFn(() => { onFsElementDimensionsChange(false); }, { immediate: false, fpsLimit: null });

// This watcher watches the mouse Y position so the Full Screen Element can be scrolled on a mouse move.
watch(mouseY, () => { scrollFsElementOnMouseMove(); });

// This watcher watches the scroll progress to set a specific class for the scrollbar.
watch(scrollProgress, (newValue, oldValue) => { onScrollProgressChange(newValue.show, oldValue.show); }, { deep: true })

// These hooks manage the event listeners that define the actions for this component.
onMounted(async () => { await mountFsScrollbar(); });
onBeforeUnmount(() => { unmountFsScrollbar(); });
watch(() => props.fsElement, () => { resetFsScrollbarActions(); });

/** This function mounts the full screen scroll bar and all its event listeners. */
async function mountFsScrollbar() {
    try {
        if(mounting.value) { return; }
        mounting.value = true;

        await webData.waitForFullyMounted();
        await nextTick();
        removeOverflowClass();

        if(checkFsElementNotRecorded()) { throw new Error("Full Screen Element Not Detected."); }
        props.fsElement.scrollTo({ top: 0, left: 0, behavior: "instant" });
        props.fsElement.tabIndex = -1;

        eventsAbortController = new AbortController();
        const signal = eventsAbortController.signal;

        // This starts a Raf Loop that sets certain elements in this component given the Full Screen Element's Properties.
        onFsElementDimensionsChange(true);
        fsElementDimensionsRaf.resume();

        signal.addEventListener("abort", () => { fsElementDimensionsRaf.pause(); }, { once: true });
        document.addEventListener("visibilitychange", () => { onFsElementDimensionsChange(true); }, { signal });

        // This section sets up the event listeners so that users can use the scroll bar like a normal website scroll bar.
        if(webData.pointerEventsSupported) {
            if(Boolean(scrollbarContainerElement.value)) {
                scrollbarContainerElement.value.addEventListener("contextmenu", (event) => { onScrollBarContextMenu(event); }, { signal });
                scrollbarContainerElement.value.addEventListener("wheel", (event) => { onScrollBarWheel(event); }, { signal });
            }
            if(Boolean(scrollbarBodyElement.value)) {
                scrollbarBodyElement.value.addEventListener("pointerdown", (event) => { onScrollbarBodyPointerDown(event); }, { signal });
            }
            if(Boolean(scrollbarThumbElement.value)) {
                scrollbarThumbElement.value.addEventListener("pointerdown", (event) => { onFsThumbDown(event); }, { signal });
            }
            if(Boolean(arrowDownElement.value)) {
                arrowDownElement.value.addEventListener("pointerdown", (event) => { onArrowButtonPointerDown(event, "down"); }, { signal });
            }
            if(Boolean(arrowUpElement.value)) {
                arrowUpElement.value.addEventListener("pointerdown", (event) => { onArrowButtonPointerDown(event, "up"); }, { signal });
            }

            window.addEventListener("pointerup", () => { cancelScrollbarAction(); }, { signal });
            window.addEventListener("pointercancel", () => { cancelScrollbarAction(); }, { signal });
            window.addEventListener("dragstart", () => { cancelScrollbarAction(); }, { signal });
            window.addEventListener("blur", () => { cancelScrollbarAction(); }, { signal });
            document.addEventListener("visibilitychange", () => { cancelScrollbarAction(); }, { signal });
        } else {
            window.addEventListener("pointerdown", () => { resetFsScrollbarActions(); }, { signal });
        }
    } catch(e) {
        if(import.meta.dev) { console.error(e); }
    } finally {
        mounting.value = false;
    }
}

/** This function unmounts the full screen scroll bar and all its actions. */
async function unmountFsScrollbar() {
    await waitForBoolean(() => { return !(mounting.value); }, 15, 7000);
    await sleep(5);

    cancelScrollbarAction();
    removeOverflowClass();
    if(eventsAbortController != null) { eventsAbortController.abort(); }
}

/** This function resets the scrollbar's actions and event listeners. */
async function resetFsScrollbarActions() {
    await unmountFsScrollbar();
    await mountFsScrollbar();
}

/** This returns a boolean on whether the Full Screen Element is Present and Connected. */
function checkFsElementNotRecorded() { return !(Boolean(props.fsElement) && Boolean(props.fsElement.isConnected)); }

/**
 * This function returns a boolean on whether to stop a scrollbar action based on the pointerdown event and other actions.
 * @param {PointerEvent} event The event fired by the user's action.
 */
function stopScrollbarAction(event = null) {
    if(!event || (event.pointerType !== "mouse") || (event.button !== 0)) { return true; }
    if(checkFsElementNotRecorded() || mousePressedOnThumb.value || (mousePressedOnArrow.value != 0)) { return true; }
    return false;
}

/** This function scrolls the FS Element when the mouse moves. */
function scrollFsElementOnMouseMove() {
    if(checkFsElementNotRecorded() || !mousePressedOnThumb.value || scrollProgress.value.show) { return; }
    const element = props.fsElement;
    element.scrollTop = styleStore.calculateNewScrollTop(startY.value, element.scrollHeight, element.clientHeight, startScrollTop.value);
}

/**
 * This function enables and disables vistors from performing certain browser actions.
 * This prevents the actions of this component from "glitching" the website.
 * @param {Boolean} disable Whether to disable said actions or not.
 */
function setEventLocks(disable = true) {
    styleStore.setDisableUserSelectArray(DisableUserSelect.FS_SCROLL_BAR, disable);
    scrollStore.setScrollLockArray(LockScroll.FS_SCROLL_BAR, disable);
}

/**
 * This function runs when the Full Screen Element has a new size.
 * @param {Boolean} forceDiffStatus This marks the function to act as if the scrollable status changed even if it did not.
 */
function onFsElementDimensionsChange(forceDiffStatus = false) {
    if(checkFsElementNotRecorded() || !checkWebpageVisible()) { return; }

    const fsElementRaw = props.fsElement;
    const clientHeight = fsElementRaw.clientHeight;
    const scrollHeight = fsElementRaw.scrollHeight;
    const scrollTop = fsElementRaw.scrollTop;

    const oldScrollStatus = fsScrollable.value;
    fsScrollable.value = (scrollHeight > clientHeight);
    const diffStatus = ((fsScrollable.value != oldScrollStatus) || forceDiffStatus);

    if(fsScrollable.value) {
        if(diffStatus) {
            wholeFileInView.value = false;
            props.fsElement.classList.remove(NO_OVERFLOW_CLASS);
        }

        fsAtTop.value = (scrollTop <= 0);
        fsAtBottom.value = (scrollTop >= (scrollHeight - clientHeight));

        verticalScrollPercent.value = convertDecimalToPercent(scrollTop / (scrollHeight - clientHeight));
        fsClientInView.value = convertDecimalToPercent(clientHeight / scrollHeight);
    } else if(!fsScrollable.value && diffStatus) {
        wholeFileInView.value = true;
        fsElementRaw.classList.add(NO_OVERFLOW_CLASS);

        fsAtTop.value = true;
        fsAtBottom.value = true;

        verticalScrollPercent.value = 0;
        fsClientInView.value = 100;
    }
}

/** This function removes the overflow class for the full screen element. */
function removeOverflowClass() {
    wholeFileInView.value = false;
    if(!checkFsElementNotRecorded()) { props.fsElement.classList.remove(NO_OVERFLOW_CLASS); }
}

/** This function has the webpage scroll by an increment each frame while the user presses down an arrow. */
function scrollRepeatedly() {
    const currentTime = performance.now();
    const deltaTime = (currentTime - lastTime);
    lastTime = currentTime;

    scrollStore.scrollByIncrement(roundNumber((mousePressedOnArrow.value * deltaTime * 0.8), 0));
    scrollAnimationFrame = requestAnimationFrame(() => { scrollRepeatedly(); });
}

/**
 * This function runs when the holds their pointer down on the scrollbar body.
 * @param {PointerEvent} event The event fired by the user's action.
 */
function onScrollbarBodyPointerDown(event = null) {
    if(stopScrollbarAction(event)) { return; }
    focusOnFsElement(event);

    const yPoint = ((event.clientY || mouseY.value) * styleStore.cssToWindowHeightRatio);
    const scrollHeight = props.fsElement.scrollHeight;
    const clientHeight = props.fsElement.clientHeight;
    
    const scrollPositionPct = roundNumber(((yPoint / clientHeight) - (fsClientInView.value / 200)), 2);
    const finalScrollPosition = clampNumber((scrollPositionPct * scrollHeight), 0, (scrollHeight - clientHeight));
    props.fsElement.scrollTo({ top: finalScrollPosition, behavior: "smooth" });
}

/**
 * This function is triggered when the user holds down the FS scrollbar thumb.
 * @param {PointerEvent} event The event on holding the button down.
 */
function onFsThumbDown(event) {
    if(stopScrollbarAction(event)) { return; }
    mousePressedOnThumb.value = true;
    startY.value = (event.clientY || mouseY.value);
    startScrollTop.value = props.fsElement.scrollTop;

    setEventLocks(true);
    focusOnFsElement(event);
}

/**
 * This function is triggered whenever the user holds down on a arrow key on the pointer event.
 * @param {PointerEvent} event The event by holding down on the arrow button.
 * @param {"up" | "down"} type The direction of the arrow being held.
 */
function onArrowButtonPointerDown(event, type = "up") {
    if(stopScrollbarAction(event)) { return; }
    mousePressedOnArrow.value = ((type === "up") ? -1 : ((type === "down") ? 1 : 0));
    if(!scrollStore.scrollKeyPressed) { scrollStore.scrollByIncrement((mousePressedOnArrow.value * 40), true); }

    setEventLocks(true);
    focusOnFsElement(event);

    pointerHoldTimeout = setTimeout(() => {
        pointerHoldTimeout = null;
        if(scrollAnimationFrame != null) { cancelAnimationFrame(scrollAnimationFrame); }
        lastTime = performance.now();
        scrollRepeatedly();
    }, 500);
}

/** This function is triggered when an event happens that should stop the curent scrollbar action. */
function cancelScrollbarAction() {
    mousePressedOnThumb.value = false;
    mousePressedOnArrow.value = 0;
    startY.value = 0;
    startScrollTop.value = 0;

    if(scrollAnimationFrame != null) { cancelAnimationFrame(scrollAnimationFrame); }
    if(pointerHoldTimeout != null) { clearTimeout(pointerHoldTimeout); }

    scrollAnimationFrame = null;
    pointerHoldTimeout = null;
    setEventLocks(false);
}

/**
 * On a Pointer Down event, this function lets the user focus on the full screen element so keydown events still work.
 * @param {PointerEvent} event The Pointer Down event.
 */
function focusOnFsElement(event = null) {
    if(!Boolean(event) || checkFsElementNotRecorded()) { return; }
    props.fsElement.focus();
    event.preventDefault();
    event.stopPropagation();
}

/**
 * This function runs on a wheel event for the main scrollbar to scroll the document.
 * @param {WheelEvent} event The event fired by the user action.
 */
function onScrollBarWheel(event = null) {
    if(!event || webData.checkActionCtrlOrMeta(event, true) || scrollStore.lockScroll || onTouchScreen.value) { return; }
    if(checkFsElementNotRecorded() || mousePressedOnThumb.value || (mousePressedOnArrow.value != 0)) { return; }

    const deltaY = event?.deltaY;
    if((deltaY == 0) || (typeof deltaY !== "number")) { return; }

    event.preventDefault();
    scrollStore.scrollByIncrement(deltaY, false);
}

/**
 * This function runs when the user right clicks on the scrollbar.
 * @param {PointerEvent} event The event fired with the right click.
 */
function onScrollBarContextMenu(event) {
    if(event && !webData.checkActionCtrlOrMeta(event, false)) { event.preventDefault(); }
}

/**
 * This function runs when the autoscroll progress value changes.
 * @param {Boolean} newValue The new status of the autoscroll progress bar.
 * @param {Boolean} oldValue The old status of the autoscroll progress bar.
 */
function onScrollProgressChange(newValue, oldValue) {
    // if(newValue == oldValue) { return; }
    if(autoscrollClassTimeout != null) { clearTimeout(autoscrollClassTimeout); }

    if(newValue) {
        isAutoscrollingClass.value = true;
        autoscrollClassTimeout = null;
    } else {
        autoscrollClassTimeout = setTimeout(() => {
            isAutoscrollingClass.value = false;
            autoscrollClassTimeout = null;
        }, 575);
    }
}
</script>

<style scoped lang="scss">
.mohit-scrollBar {
    position: fixed;
    z-index: 15;
    width: var(--custom-fs-scrollbar-width);
    height: 100%;
    right: 0px;
    top: 0px;
    background-color: #1C1C1C;
    border-radius: 0px;
    overflow: hidden;
    transition: background-color 0.1s;

    &.is-actually-autoscrolling { background-color: rgba(0, 0, 0, 1); }
    &:not(.is-actually-autoscrolling) { transition: background-color 0.5s; }
}
.mohit-touchScreen .mohit-scrollBar {
    background-color: rgba(0, 0, 0, 0);
    width: 4px;
    height: 100%;
    top: 0px;

    &.is-autoscrolling {
        height: calc(100% - 4px);
        top: 4px;
    }

    &.is-actually-autoscrolling { background-color: rgba(0, 0, 0, 0.75); }
    &.opaque.is-actually-autoscrolling { background-color: rgba(0, 0, 0, 1); }
}

.mohit-scrollBar-body {
    height: calc(100% - (var(--custom-fs-scrollbar-width) * 2.67));
    width: 100%;
    padding: calc(var(--custom-fs-scrollbar-width) * 0.33) 0px;
    position: relative;
    overflow: hidden;
}
.mohit-touchScreen .mohit-scrollBar-body {
    height: 100%;
    padding: 0px;
}

.mohit-scrollBar-thumb-wrapper {
    width: 100% !important;
    height: fit-content;
    background-color: transparent;
    position: relative;
    border-radius: 0px; 
}
.mohit-scrollBar-thumb-wrapper:hover .inner {
    background-color: var(--website-light-text);
}

.mohit-scrollBar-body .inner {
    width: 60% !important;
    height: 100% !important;
    background-color: var(--website-text);
    transition: var(--default-transition), scale 0.15s;
    position: relative;
    left: 20% !important;
    border-radius: 30px;

    &.active {
        background-color: var(--website-light-text);
        scale: 0.8 1.0;
    }
}
.mohit-touchScreen .mohit-scrollBar-body .inner {
    border-radius: 0px;
    width: 100% !important;
    left: 0px !important;
    opacity: 0;
    transition: opacity 0.1s;
}

.mohit-touchScreen .mohit-scrollBar-body .inner.is-scrolling { opacity: 1; }
.mohit-touchScreen .mohit-scrollBar-body .inner:not(.is-scrolling) { transition: opacity 0.5s; }

.mohit-scrollBar button {
    cursor: default;
    display: flex;
    justify-content: center;
    align-items: center;
    width: 100%;
    height: var(--custom-fs-scrollbar-width);
    color: var(--website-text);
    transition: var(--default-transition);
    overflow: hidden;
    .mohit-touchScreen & { display: none !important; }
}
.mohit-scrollBar button svg {
    position: relative;
    width: calc(var(--custom-fs-scrollbar-width) * 0.75);
    height: calc(var(--custom-fs-scrollbar-width) * 0.7);
    display: flex;
    justify-content: center;
    align-items: center;
    transition: scale 0.15s;
    color: inherit;
}

.mohit-scrollBar button.no-action { color: var(--website-text) !important; }
.mohit-scrollBar button:hover, .mohit-scrollBar button.active { color: var(--website-light-text); }

.mohit-scrollBar button.top svg { top: 1px; }
.mohit-scrollBar button.bottom svg { bottom: 1px; }
.mohit-scrollBar button.active svg { scale: 0.8; }

.mohit-scroll-topRight-square {
    position: fixed;
    top: 0px;
    right: 0px;
    background-color: rgba(128, 128, 128, 1);
    width: 4px;
    height: 4px;
    z-index: 15;
}

.mohit-fs-autoscroll-progressBar {
    position: fixed;
    top: 0px;
    left: 0px;
    width: calc(100% - var(--custom-fs-scrollbar-width));
    height: 4px;
    background: black;
    display: flex;
    justify-content: flex-start;
    align-items: center;
    flex-direction: row;
    border-radius: 0px;
    overflow: hidden;
    z-index: 3000;
    --fs-autoscroll-opacity: 0.75;
    opacity: var(--fs-autoscroll-opacity);

    &.opaque { --fs-autoscroll-opacity: 1; }
    .mohit-touchScreen & { width: calc(100% - 4px); }
}
.mohit-fs-autoscroll-progressBar > .inner {
    height: 100%;
    width: 100%;
    border-radius: 0px;
    background: linear-gradient(to right, white 0%, var(--vibrant-flame) 100%);
}

.fs-scroll-transition-leave-active { transition: opacity 0.5s; }
.fs-scroll-transition-leave-to { opacity: 0; }
.fs-scroll-transition-leave-from { opacity: var(--fs-autoscroll-opacity); }
</style>