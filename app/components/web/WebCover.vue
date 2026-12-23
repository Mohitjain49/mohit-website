<template>
<div ref="mohit-website-cover" class="webpage-cover" :style="webpageCoverStyle">
    <Transition name="fade-transition" appear>
        <div v-if="showTopMessage" class="webpage-cover-closeMsg">
            <span :class="{ 'dormant': (webData.disableWebCoverEvents && coverPressed) }"> Hold Cover To Close </span>
        </div>
    </Transition>
    <Transition name="fade-exit-transition" appear>
        <div v-if="!showTopMessage" class="webpage-cover-progressBar">
            <div class="inner" :style="{ 'width': (((counter * 100) / FINAL_COUNT) + '%') }"></div>
        </div>
    </Transition>
</div>

<div v-if="coverPressed" class="webpage-cover-progressRing-container" :style="progressRingPosition">
    <svg class="webpage-cover-progressRing" :viewBox="('0 0 ' + PROGRESS_RING_EDGE_LENGTH + ' ' + PROGRESS_RING_EDGE_LENGTH)">
        <circle class="webpage-cover-progressRing-track" :r="CIRCLE_RADIUS"
            :cx="PROGRESS_RING_EGDE_HALF_LENGTH"
            :cy="PROGRESS_RING_EGDE_HALF_LENGTH"
        />
        <circle class="webpage-cover-progressRing-indicator":r="CIRCLE_RADIUS"
            :cx="PROGRESS_RING_EGDE_HALF_LENGTH"
            :cy="PROGRESS_RING_EGDE_HALF_LENGTH"
            :style="progressRingInnerFill"
        />
    </svg>
    <FontAwesomeIcon icon="fa-xmark" class="webpage-cover-progressRing-xmark"
        :spinSnap4="animateProgressRing"
        :fade="webData.disableWebCoverEvents"
        :style="{ 'opacity': (webData.disableWebCoverEvents ? '0.5' : '1') }"
    />
</div>
</template>

<script setup>
const CIRCLE_RADIUS = 14;
const PROGRESS_RING_EDGE_LENGTH = 32;
const FINAL_COUNT = 1250;

const PROGRESS_RING_EGDE_HALF_LENGTH = (PROGRESS_RING_EDGE_LENGTH / 2);
const CIRCUMFERENCE = roundNumber((2 * Math.PI * CIRCLE_RADIUS), 4);
const FINAL_COUNT_FOURTH = Math.ceil(FINAL_COUNT / 4);
const FINAL_COUNT_ONE_PERCENT = Math.ceil(FINAL_COUNT / 100);

const PROGRESS_RING_EDGE_LENGTH_PIXELS = (String(PROGRESS_RING_EDGE_LENGTH) + "px");
const PROGRESS_RING_EDGE_HALF_LENGTH_PIXELS = (String(PROGRESS_RING_EGDE_HALF_LENGTH) + "px");

/** @type {AbortController} This manages the event listeners needed for this component. */
var eventsAbortController = null;
var closingAnimationFrame = null;
var lastClosingTime = 0;

const webData = useWebsiteDataStore();
const styleStore = useStyleStore();
const coverRef = useTemplateRef('mohit-website-cover');

const props = defineProps({
    zIndex: { type: Number, default: 500 },
    closeWebCover: { type: [Object, Function], default: null }
});

const mounting = ref(false);
const coverPressed = ref(false);
const counter = ref(0);

const { touchEndSupported, pointerEventsSupported } = storeToRefs(webData);
const { mouseX: x, mouseY: y, cssToWindowHeightRatio, cssToWindowWidthRatio } = storeToRefs(styleStore);

const showTopMessage = computed(() => { return (!coverPressed.value || webData.disableWebCoverEvents); });
const webpageCoverStyle = computed(() => { return { zIndex: props.zIndex, touchAction: (touchEndSupported.value ? '' : 'none') }});
const animateProgressRing = computed(() => { return (counter.value > FINAL_COUNT_FOURTH); });

const progressRingPosition = computed(() => {
    const leftVal = String((x.value - 15) * cssToWindowWidthRatio.value);
    const topVal = String((y.value - 15) * cssToWindowHeightRatio.value);
    const boxShadow = ((counter.value > FINAL_COUNT_ONE_PERCENT) ? "0px 0px 10px 5px #000000" : "");
    return { left: (leftVal + 'px'), top: (topVal + 'px'), boxShadow }
});
const progressRingInnerFill = computed(() => {
    return { strokeDashoffset: (CIRCUMFERENCE - ((counter.value / FINAL_COUNT) * CIRCUMFERENCE)) }
});

// This sets the necessary event listeners for this component.
onMounted(async () => { await mountWebpageCover(); });

// This aborts all the event listeners before the component is unmounted.
onBeforeUnmount(() => { unmountWebpageCover(); });

/** This function mounts the webpage cover. */
async function mountWebpageCover() {
    try {
        if(mounting.value) { return; }
        mounting.value = true;

        await webData.waitForFullyMounted();
        await nextTick();
        if(!Boolean(coverRef.value)) { throw new Error("Webpage Cover Element Not Found."); }

        if(eventsAbortController != null) { eventsAbortController.abort(); }
        eventsAbortController = new AbortController();
        const signal = eventsAbortController.signal;

        if(pointerEventsSupported.value) {
            document.addEventListener("visibilitychange", () => { resetCounter(); }, { signal, passive: true });
            window.addEventListener("mohit-mouse-leave", () => { resetCounter(); }, { signal, passive: true });
            window.addEventListener("pointerup", () => { resetCounter(); }, { signal, passive: true });
            window.addEventListener("dragstart", () => { resetCounter(); }, { signal, passive: true });
            window.addEventListener("blur", () => { resetCounter(); }, { signal, passive: true });

            if(touchEndSupported.value) {
                window.addEventListener("touchend", () => { resetCounter(); }, { signal, passive: true });
                window.addEventListener("touchcancel", () => { resetCounter(); }, { signal, passive: true });
            } else {
                window.addEventListener("pointercancel", () => { resetCounter(); }, { signal, passive: true });
                window.addEventListener("touchend", () => { resetWebpageCover(); }, { signal, capture: false });
            }

            // This adds the event listener used to start the counter to close the popup.
            coverRef.value.addEventListener("pointerdown", (event) => { onWebpageCoverPointerDown(event); }, { signal, passive: true });
        } else {
            // This sets one event listener to reset the component's event listeners on a pointer down event.
            window.addEventListener("pointerdown", () => { resetWebpageCover(); }, { signal, capture: false });
        }
    } catch(e) {
        if(import.meta.dev) { console.error(e); }
    } finally {
        mounting.value = false;
    }
}

/** This function unmounts the webpage cover. */
async function unmountWebpageCover() {
    try {
        await waitForBoolean(() => { return !(mounting.value); }, 25, 7000);
        await sleep(5);

        setStyles(false);
        resetCounter();
        if(eventsAbortController != null) { eventsAbortController.abort(); }
    } catch(e) {}
}

/** This function resets the component's event listeners. */
async function resetWebpageCover() {
    await unmountWebpageCover();
    await mountWebpageCover();
}

/** This closes any active popup that is on the screen at the moment. */
function closePopup() {
    if(typeof props.closeWebCover === "function") {
        props.closeWebCover();
    } else if(!webData.noMenuOpen) {
        webData.closeNavMenu();
        triggerClickSound();
    } else if(webData.showSharePopupImmediate) {
        webData.setQRCodePopup('quit');
        triggerClickSound();
    }
}

/** This function resets the interval and its counter. */
function resetCounter() {
    coverPressed.value = false;
    counter.value = 0;
    setStyles(false);

    if(closingAnimationFrame != null) {
        cancelAnimationFrame(closingAnimationFrame);
        closingAnimationFrame = null;
    }
}

/**
 * This function runs whenever the user holds down their pointer on the Webpage Cover.
 * @param {PointerEvent} event The Pointer Event itself.
 */
function onWebpageCoverPointerDown(event = null) {
    if(!event || (event.button !== 0) || coverPressed.value) { return; }
    coverPressed.value = true;
    counter.value = 0;

    if(closingAnimationFrame != null) { cancelAnimationFrame(closingAnimationFrame); }
    lastClosingTime = performance.now();
    closingAnimationFrame = requestAnimationFrame(() => { onAnimationFrameCallback(); });
    setStyles(true);
}

/**
 * This function sets universal styles that the progress ring needs to be set when active.
 * @param {Boolean} ringActive If true, the ring is active and the styles should be set.
 */
function setStyles(ringActive = true) {
    styleStore.setHideCursorArray(HideCursor.WEBSITE_COVER, ringActive);
    styleStore.setDisableUserSelectArray(DisableUserSelect.WEBSITE_COVER, ringActive);
}

/** This function is ran on an animation frame callback. */
function onAnimationFrameCallback() {
    incrementCount();
    closingAnimationFrame = requestAnimationFrame(() => { onAnimationFrameCallback(); });
}

/** This function runs to increase the count for closing the open popup. */
function incrementCount() {
    if(webData.disableWebCoverEvents) {
        lastClosingTime = performance.now();
    } else if(counter.value < FINAL_COUNT) {
        const currentClosingTime = performance.now();
        counter.value = (counter.value + (currentClosingTime - lastClosingTime));
        lastClosingTime = currentClosingTime;
    } else {
        resetCounter();
        closePopup();
    }
}
</script>

<style scoped lang="scss">
.webpage-cover-progressBar {
    position: absolute;
    top: 0px;
    left: 0px;
    width: 100%;
    height: 3px;
    background-color: black;
    display: flex;
    justify-content: flex-start;
    align-items: center;
    flex-direction: row;
}
.webpage-cover-progressBar > .inner {
    height: 100%;
    width: 100%;
    background-color: red;
}

.webpage-cover-closeMsg {
    cursor: default;
    position: absolute;
    user-select: none;
    top: 0px;
    left: 0px;
    width: 100%;
    height: fit-content;
    display: flex;
    justify-content: center;
    align-items: center;
    flex-direction: row;
    color: white;
    padding: 5px 0px;
    font-family: 'Lexend', sans-serif;
    font-weight: bold;
    font-size: 14px;
    background-color: rgba(255, 255, 255, 0.1);
    border-bottom-left-radius: 10px;
    border-bottom-right-radius: 10px;
}
.webpage-cover-closeMsg > span {
    opacity: 1;
    transition: opacity 0.5s;
    &.dormant { opacity: 0.25; }
}

.webpage-cover-progressRing-container {
    position: fixed;
    top: 0px;
    left: 0px;
    width: v-bind(PROGRESS_RING_EDGE_LENGTH_PIXELS);
    height: v-bind(PROGRESS_RING_EDGE_LENGTH_PIXELS);
    transform: rotate(-90deg);
    display: flex;
    justify-content: center;
    align-items: center;
    cursor: none !important;
    z-index: 10000;
    transition: box-shadow 0.25s;
    border-radius: v-bind(PROGRESS_RING_EDGE_HALF_LENGTH_PIXELS);
}

.webpage-cover-progressRing {
    position: absolute;
    top: 0px;
    left: 0px;
    width: v-bind(PROGRESS_RING_EDGE_LENGTH_PIXELS);
    height: v-bind(PROGRESS_RING_EDGE_LENGTH_PIXELS);
    display: flex;
    justify-content: center;
    align-items: center;
    background-color: black;
    border-radius: v-bind(PROGRESS_RING_EDGE_HALF_LENGTH_PIXELS);
    overflow: visible;
}
.webpage-cover-progressRing-xmark {
    position: relative;
    top: 0px;
    left: 0px;
    color: red;
    width: 12px;
    height: 12px;
    display: flex;
    justify-content: center;
    align-items: center;
    --fa-animation-duration: 1.30s;
}

.webpage-cover-progressRing-track {
    fill: none;
    stroke: white;
    stroke-width: 5;
    stroke-linecap: round;
}
.webpage-cover-progressRing-indicator {
    fill: none;
    stroke: red;
    stroke-width: 5;
    stroke-linecap: round;
    stroke-dasharray: v-bind(CIRCUMFERENCE);
    stroke-dashoffset: v-bind(CIRCUMFERENCE);
}
</style>