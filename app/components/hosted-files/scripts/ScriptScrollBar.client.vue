<template>
<Teleport v-if="Boolean(codePreElement)" :to="codePreElement">
    <div class="mohit-scriptPage-horizontal-scrollbar" ref="script-horizontal-scrollbar" :style="mainScrollbarStyles">
        <button ref="script-scrollbar-left-button" :class="[ARROW_BUTTON_CLASS, ...leftArrowClasses]" :[NO_SOUND_ATTRIBUTE]="''">
            <FontAwesomeIcon icon="fa-play" :rotation="'180'" />
        </button>
        <div ref="script-scrollbar-main-body" class="script-horizontal-scrollbar-body">
            <div ref="script-scrollbar-thumb" class="script-horizontal-scrollbar-thumb-wrapper" :style="scrollbarThumbStyle">
                <div :class="thumbClasses"></div>
            </div>
        </div>
        <button ref="script-scrollbar-right-button" :class="[ARROW_BUTTON_CLASS, ...rightArrowClasses]" :[NO_SOUND_ATTRIBUTE]="''">
            <FontAwesomeIcon icon="fa-play" />
        </button>
    </div>
</Teleport>
<Teleport to="[data-scrollbar-indicator-teleport-dest]">
    <div class="mohit-scriptPage-main-scrollbar-indicator" ref="script-main-scrollbar-indicator"></div>
</Teleport>
</template>

<script setup>
const PRE_ELEMENT_SCROLLABLE_CLASS = "is-scrollable";
const PRE_ELEMENT_NOT_SCROLLABLE_CLASS = "is-not-scrollable";
const ARROW_BUTTON_CLASS = "horizontal-scrollbar-side-button";

/** @type {AbortController} The Abort controller for this component's events. */
var eventsAbortController = null;
var scrollAnimationFrame = null;
var pointerHoldTimeout = null;
var scrollingTimeout = null;
var lastTime = -1;

const webData = useWebsiteDataStore();
const scrollStore = useScrollStore();
const styleStore = useStyleStore();
const { mouseX } = storeToRefs(styleStore);

const scrollbarRef = useTemplateRef('script-horizontal-scrollbar');
const scrollbarBodyRef = useTemplateRef('script-scrollbar-main-body');
const scrollbarThumbRef = useTemplateRef('script-scrollbar-thumb');
const leftArrowButton = useTemplateRef('script-scrollbar-left-button');
const rightArrowButton = useTemplateRef('script-scrollbar-right-button');
const mainScrollbarIndicator = useTemplateRef('script-main-scrollbar-indicator');
const mainScrollbarVisible = useElementVisibility(mainScrollbarIndicator);

/** @type {ShallowRef<HTMLElement>} This element is the scrollable element that displas the lines of code. */
const codePreElement = shallowRef(null);
const mounting = ref(false);

const mousePressedOnArrow = ref(0);
const mousePressedOnThumb = ref(false);

const startX = ref(0);
const startScrollLeft = ref(0);

const scriptScrollable = ref(true);
const scriptScrolling = ref(false);
const scriptAtLeft = ref(false);
const scriptAtRight = ref(false);

const scriptClientWidth = ref(0);
const scriptInView = ref(0);
const scriptScrollLeftPercent = ref(0);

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

/** This sets the style for the scrollbar's thumb based on how far the user scrolled down. */
const scrollbarThumbStyle = computed(() => {
    if(hideStickyScrollbar.value) { return { width: "100%", transform: "translateX(0%)" }}
    const inView = scriptInView.value;
    const topNum = String((scriptScrollLeftPercent.value / inView) * (100 - inView));
    return { width: (inView + "%"), transform: ("translateX(" + topNum + "%)") }
});

const thumbClasses = computed(() => {
    return ['inner', (mousePressedOnThumb.value ? 'active' : ''), (scriptScrolling.value ? 'is-scrolling' : '')];
});
const leftArrowClasses = computed(() => {
    return ['left', ((mousePressedOnArrow.value == -1) ? 'active' : ''), (scriptAtLeft.value ? NO_ACTION_CLASS : '')];
});
const rightArrowClasses = computed(() => {
    return ['right', ((mousePressedOnArrow.value == 1) ? 'active' : ''), (scriptAtRight.value ? NO_ACTION_CLASS : '')];
});

/** This manages a Raf Loop that sets certain elements in this component given the Pre Element's Properties. */
const preElementDimensionsRaf = useRafFn(() => { onPreElementDimensionsChange(false); }, { immediate: false, fpsLimit: null });

// This watcher watches the mouse X position so the Pre Element can be scrolled on a mouse move.
watch(mouseX, () => { scrollPreElementOnMouseMove(); });

// These hooks manage the event listeners that define the actions for this component.
onMounted(async () => { await mountScriptScrollbar(); });
onBeforeUnmount(() => { unmountScriptScrollbar(); });

/** This function mounts the script scroll bar and all its event listeners. */
async function mountScriptScrollbar() {
    try {
        if(mounting.value) { return; }
        mounting.value = true;
        await nextTick();

        codePreElement.value = document.getElementById(SCRIPT_HTML_ID);
        if(checkPreElementNotRecorded()) { throw new Error("Pre Element Not Detected."); }
        codePreElement.value.scrollTo({ top: 0, left: 0, behavior: "instant" });
        codePreElement.value.tabIndex = -1;

        await nextTick();
        if(eventsAbortController != null) { eventsAbortController.abort(); }
        eventsAbortController = new AbortController();
        const signal = eventsAbortController.signal;

        // This starts a Raf Loop that sets certain elements in this component given the Pre Element's Properties.
        onPreElementDimensionsChange(true);
        preElementDimensionsRaf.resume();
        signal.addEventListener("abort", () => { preElementDimensionsRaf.pause(); }, { once: true });

        codePreElement.value.addEventListener("scroll", () => { onScriptScroll(); }, { signal });
        document.addEventListener("visibilitychange", () => { onPreElementDimensionsChange(true); }, { signal });
        window.addEventListener("mohit-hosted-script-body-scrollLeft", () => { scrollToLeftEdge(); }, { signal });

        if(webData.pointerEventsSupported) {
            if(scrollbarRef.value) {
                scrollbarRef.value.addEventListener("contextmenu", (event) => { onScrollBarContextMenu(event); }, { signal });
                scrollbarRef.value.addEventListener("wheel", (event) => { onScriptScrollbarWheel(event); }, { signal });
            }
            if(Boolean(scrollbarBodyRef.value)) {
                scrollbarBodyRef.value.addEventListener("pointerdown", (event) => { onScrollbarBodyPointerDown(event); }, { signal });
            }
            if(Boolean(scrollbarThumbRef.value)) {
                scrollbarThumbRef.value.addEventListener("pointerdown", (event) => { onScriptScrollbarThumbDown(event); }, { signal });
            }
            if(Boolean(leftArrowButton.value)) {
                leftArrowButton.value.addEventListener("pointerdown", (event) => { onArrowButtonPointerDown(event, "left"); }, { signal });
            }
            if(Boolean(rightArrowButton.value)) {
                rightArrowButton.value.addEventListener("pointerdown", (event) => { onArrowButtonPointerDown(event, "right"); }, { signal });
            }

            window.addEventListener("pointerup", () => { cancelScrollbarAction(); }, { signal });
            window.addEventListener("pointercancel", () => { cancelScrollbarAction(); }, { signal });
            window.addEventListener("dragstart", () => { cancelScrollbarAction(); }, { signal });
            window.addEventListener("blur", () => { cancelScrollbarAction(); }, { signal });
            document.addEventListener("visibilitychange", () => { cancelScrollbarAction(); }, { signal });
        } else {
            window.addEventListener("pointerdown", () => { resetScriptScrollbar(); }, { signal });
        }
    } catch(e) {
        if(import.meta.dev) { console.error(e); }
    } finally {
        mounting.value = false;
    }
}

/** This function unmounts the script scrollbar and all its actions. */
async function unmountScriptScrollbar() {
    await waitForBoolean(() => { return !(mounting.value); }, 15, 7000);
    await sleep(5);

    cancelScrollbarAction();
    if(scrollingTimeout != null) { clearTimeout(scrollingTimeout); }
    if(eventsAbortController != null) { eventsAbortController.abort(); }

    scrollingTimeout = null;
    eventsAbortController = null;
}

/** This resets the script scrollbar's actions. */
async function resetScriptScrollbar() {
    await unmountScriptScrollbar();
    await mountScriptScrollbar();
}

/** This returns a boolean on whether the Pre Element is Present and Connected. */
function checkPreElementNotRecorded() { return !(Boolean(codePreElement.value) && Boolean(codePreElement.value.isConnected)); }

/**
 * This function returns a boolean on whether to stop a scrollbar action based on the pointerdown event and other actions.
 * @param {PointerEvent} event The event fired by the user's action.
 */
function stopScrollbarAction(event = null) {
    if(!event || (event.pointerType !== "mouse") || (event.button !== 0)) { return true; }
    if(checkPreElementNotRecorded() || mousePressedOnThumb.value || (mousePressedOnArrow.value != 0)) { return true; }
    return false;
}

/** This function scrolls the Pre Element when the mouse moves. */
function scrollPreElementOnMouseMove() {
    if(checkPreElementNotRecorded() || !mousePressedOnThumb.value) { return; }
    const element = codePreElement.value;
    element.scrollLeft = styleStore.calculateNewScrollLeft(startX.value, element.scrollWidth, element.clientWidth, startScrollLeft.value);
}

/**
 * This function enables and disables vistors from performing certain browser actions.
 * This prevents the actions of this component from "glitching" the website.
 * @param {Boolean} disable Whether to disable said actions or not.
 */
function setEventLocks(disable = true) {
    styleStore.setDisableUserSelectArray(DisableUserSelect.SCRIPT_SCROLL_BAR, disable);
    scrollStore.setScrollLockArray(LockScroll.SCRIPT_SCROLL_BAR, disable);
}

/**
 * This function runs every frame to get the pre element's dimensions.
 * @param {Boolean} forceDiffStatus This marks the function to act as if the scrollable status changed even if it did not.
 */
function onPreElementDimensionsChange(forceDiffStatus = false) {
    if(checkPreElementNotRecorded() || !checkWebpageVisible()) { return; }
    const preElementRaw = codePreElement.value;

    scriptClientWidth.value = preElementRaw.clientWidth;
    const scrollWidth = preElementRaw.scrollWidth;
    const scrollLeft = preElementRaw.scrollLeft;

    const oldScrollStatus = scriptScrollable.value;
    scriptScrollable.value = ((scriptClientWidth.value + 2) < scrollWidth);
    const diffStatus = ((oldScrollStatus != scriptScrollable.value) || forceDiffStatus);

    if(scriptScrollable.value) {
        if(diffStatus) {
            preElementRaw.classList.add(PRE_ELEMENT_SCROLLABLE_CLASS);
            preElementRaw.classList.remove(PRE_ELEMENT_NOT_SCROLLABLE_CLASS);
        }

        scriptAtLeft.value = (scrollLeft <= 1);
        scriptAtRight.value = (scrollLeft >= (scrollWidth - scriptClientWidth.value - 1));

        scriptScrollLeftPercent.value = convertDecimalToPercent(scrollLeft / (scrollWidth - scriptClientWidth.value));
        scriptInView.value = convertDecimalToPercent(scriptClientWidth.value / scrollWidth);
    } else if(!scriptScrollable.value && diffStatus) {
        preElementRaw.classList.remove(PRE_ELEMENT_SCROLLABLE_CLASS);
        preElementRaw.classList.add(PRE_ELEMENT_NOT_SCROLLABLE_CLASS);

        scriptAtLeft.value = true;
        scriptAtRight.value = true;

        scriptScrollLeftPercent.value = 0;
        scriptInView.value = 100;
    }
}

/** This function has the webpage scroll by an increment each frame while the user presses down an arrow. */
function scrollRepeatedly() {
    const currentTime = performance.now();
    const deltaTime = (currentTime - lastTime);
    lastTime = currentTime;

    codePreElement.value.scrollBy({ left: roundNumber((mousePressedOnArrow.value * deltaTime * 0.8), 0), behavior: "instant" });
    scrollAnimationFrame = requestAnimationFrame(() => { scrollRepeatedly(); });
}

/**
 * This function runs when the holds their pointer down on the scrollbar body.
 * @param {PointerEvent} event The event fired by the user's action.
 */
function onScrollbarBodyPointerDown(event = null) {
    if(stopScrollbarAction(event)) { return; }
    focusOnScriptBody(event);

    const preClientLeft = codePreElement.value.getBoundingClientRect().left;
    const xPoint = (((event.clientX || mouseX.value) - preClientLeft) * styleStore.cssToWindowWidthRatio);

    const scrollWidth = codePreElement.value.scrollWidth;
    const clientWidth = codePreElement.value.clientWidth;
    
    const scrollPositionPct = roundNumber(((xPoint / clientWidth) - (scriptInView.value / 200)), 2);
    const finalScrollPosition = clampNumber((scrollPositionPct * scrollWidth), 0, (scrollWidth - clientWidth));
    codePreElement.value.scrollTo({ left: finalScrollPosition, behavior: "smooth" });
}

/**
 * This function is triggered when the user holds down the Script scrollbar thumb.
 * @param {PointerEvent} event The event on holding the button down.
 */
function onScriptScrollbarThumbDown(event) {
    if(stopScrollbarAction(event)) { return; }
    mousePressedOnThumb.value = true;
    startX.value = (event.clientX || mouseX.value);
    startScrollLeft.value = codePreElement.value.scrollLeft;

    setEventLocks(true);
    focusOnScriptBody(event);
}

/**
 * This function is triggered whenever the user holds down on a arrow key on the pointer event.
 * @param {PointerEvent} event The event by holding down on the arrow button.
 * @param {"left" | "right"} type The direction of the arrow being held.
 */
function onArrowButtonPointerDown(event, type = "up") {
    if(stopScrollbarAction(event)) { return; }
    mousePressedOnArrow.value = ((type === "left") ? -1 : ((type === "right") ? 1 : 0));
    if(!scrollStore.scrollKeyPressed) { codePreElement.value.scrollBy({ left: (40 * mousePressedOnArrow.value), behavior: "smooth" }); }

    setEventLocks(true);
    focusOnScriptBody(event);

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
    startX.value = 0;
    startScrollLeft.value = 0;

    if(scrollAnimationFrame != null) { cancelAnimationFrame(scrollAnimationFrame); }
    if(pointerHoldTimeout != null) { clearTimeout(pointerHoldTimeout); }

    scrollAnimationFrame = null;
    pointerHoldTimeout = null;
    setEventLocks(false);
}

/**
 * On a Pointer Down event, this function lets the user focus on the pre element so keydown events still work.
 * @param {PointerEvent} event The Pointer Down event.
 */
function focusOnScriptBody(event = null) {
    if(!Boolean(event) || checkPreElementNotRecorded()) { return; }
    codePreElement.value.focus({ preventScroll: true, focusVisible: false });
    event.preventDefault();
    event.stopPropagation();
}

/**
 * This function runs on a wheel event for the main scrollbar to scroll the document.
 * @param {WheelEvent} event The event fired by the user action.
 */
function onScriptScrollbarWheel(event = null) {
    if(!event || webData.checkActionCtrlOrMeta(event, true) || scrollStore.lockScroll || styleStore.onTouchScreen) { return; }
    if(checkPreElementNotRecorded() || mousePressedOnThumb.value || (mousePressedOnArrow.value != 0)) { return; }

    const deltaY = event?.deltaY;
    const deltaX = event?.deltaX;

    if((typeof deltaX !== "number") && (typeof deltaY !== "number")) { return; }
    if((deltaX == 0) && (deltaY == 0)) { return; }

    event.preventDefault();
    const deltaYGreater = (Math.abs(deltaY) > Math.abs(deltaX));
    codePreElement.value.scrollBy({ left: (deltaYGreater ? deltaY : deltaX), behavior: "instant" });
}

/** This function runs on a scroll event for the hosted script body. */
function onScriptScroll() {
    if(scrollingTimeout != null) { clearTimeout(scrollingTimeout); }
    if(!scriptScrolling.value) { scriptScrolling.value = true; }

    scrollingTimeout = setTimeout(() => {
        scriptScrolling.value = false;
        scrollingTimeout = null;
    }, 250);
}

/**
 * This function runs when the user right clicks on the scrollbar.
 * @param {PointerEvent} event The event fired with the right click.
 */
function onScrollBarContextMenu(event) {
    if(event && !webData.checkActionCtrlOrMeta(event, false)) { event.preventDefault(); }
}

/** This scrolls the hosted script webpage bodyto its left edge. */
function scrollToLeftEdge() {
    if(checkPreElementNotRecorded()) { return; }
    codePreElement.value.scrollTo({ left: 0, behavior: "smooth" });
}
</script>

<style lang="scss" scoped>
.mohit-scriptPage-horizontal-scrollbar {
    --main-bar-height: calc((16px * var(--mohit-css-to-window-height-ratio-safe)) / var(--recorded-dvr-safe));
    --primary-color: #FFFFFF;
    --active-color: #B3B3B3;
    position: fixed;
    bottom: 0px;
    width: inherit;
    overflow-x: auto;
    overflow-y: hidden;
    height: var(--main-bar-height);
    background: transparent;
    z-index: 14;
    scroll-behavior: auto;
    background-color: #1c1d24;
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-direction: row;
}
.mohit-touchScreen .mohit-scriptPage-horizontal-scrollbar {
    background-color: rgba(0, 0, 0, 0);
    height: 4px;
    bottom: 0px;
    z-index: 4000;
    transition: background-color 0.1s;
}

.script-horizontal-scrollbar-body {
    width: calc(100% - (var(--main-bar-height) * 2.67));
    height: 100%;
    padding: 0px calc(var(--main-bar-height) * 0.33);
    position: relative;
    overflow: hidden;
}
.mohit-touchScreen .script-horizontal-scrollbar-body {
    width: 100%;
    padding: 0px;
}

.script-horizontal-scrollbar-thumb-wrapper {
    height: 100% !important;
    width: fit-content;
    background-color: transparent;
    position: relative;
    border-radius: 0px; 
}
.script-horizontal-scrollbar-thumb-wrapper:hover .inner {
    background-color: var(--active-color);
}

.script-horizontal-scrollbar-body .inner {
    height: 50% !important;
    width: 100% !important;
    background-color: var(--primary-color);
    transition: var(--default-transition), scale 0.15s;
    position: relative;
    top: 25% !important;
    border-radius: 30px;

    &.active {
        background-color: var(--active-color);
        scale: 1.0 0.8;
    }
}
.mohit-touchScreen .script-horizontal-scrollbar-body .inner {
    border-radius: 0px;
    height: 100% !important;
    top: 0px !important;
    opacity: 0;
    transition: opacity 0.1s;
}

.mohit-touchScreen .script-horizontal-scrollbar-body .inner.is-scrolling { opacity: 1; }
.mohit-touchScreen .script-horizontal-scrollbar-body .inner:not(.is-scrolling) { transition: opacity 0.5s; }

.horizontal-scrollbar-side-button {
    cursor: default;
    height: 100%;
    width: auto;
    aspect-ratio: 1 / 1;
    display: flex;
    justify-content: center;
    align-items: center;
    color: var(--primary-color);
    .mohit-touchScreen & { display: none !important; }
}
.horizontal-scrollbar-side-button svg {
    position: relative;
    width: calc(var(--main-bar-height) * 0.63);
    height: calc(var(--main-bar-height) * 0.7);
    display: flex;
    justify-content: center;
    align-items: center;
    transition: scale 0.15s;
    color: inherit;
}

.horizontal-scrollbar-side-button.no-action { color: var(--primary-color) !important; }
.horizontal-scrollbar-side-button:hover, .horizontal-scrollbar-side-button.active { color: var(--active-color); }

.horizontal-scrollbar-side-button.left svg { left: 1px; }
.horizontal-scrollbar-side-button.right svg { right: 1px; }
.horizontal-scrollbar-side-button.active svg { scale: 0.8; }

.mohit-scriptPage-main-scrollbar-indicator {
    width: 100%;
    height: 2px;
    background: transparent;
    scrollbar-width:  none !important;
    scrollbar-color: transparent transparent !important;
}
</style>