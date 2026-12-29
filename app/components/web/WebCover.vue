<template>
<div ref="mohit-website-cover" class="webpage-cover" :style="webpageCoverStyle">
    <Transition name="fade-transition" appear>
        <div v-if="(mounted && (styleStore.onTouchScreen || coverPressed))" :style="closeMsgStyle" class="webpage-cover-closeMsg">
            {{ (webData.showSharePopupImmediate ? 'Swipe Down To Close The Share Popup' : 'Swipe Vertically To Close The Menu') }}
        </div>
    </Transition>
</div>

<div ref="mohit-close-popup-indicator" inert class="webpage-cover-close-indicator">
    <FontAwesomeIcon :icon="(closingPopup ? 'fa-hand-peace' : 'fa-xmark')"
        :style="{ color: (closingPopup ? 'var(--vibrant-flame)' : 'red') }"
    />
</div>
</template>

<script setup>
const MIN_CLOSE_SWIPE_DISTANCE = 180;

/** @type {AbortController} This manages the event listeners needed for this component. */
var eventsAbortController = null;
var closingStyleRafId = null;

const webData = useWebsiteDataStore();
const styleStore = useStyleStore();
const coverRef = useTemplateRef('mohit-website-cover');
const closeIndicatorRef = useTemplateRef('mohit-close-popup-indicator');

const props = defineProps({
    zIndex: { type: Number, default: 500 },
    closeWebCover: { type: [Object, Function], default: null }
});

const mounting = ref(false);
const mounted = ref(false);
const coverPressed = ref(false);
const closingPopup = ref(false);
const startY = ref(0);
const closeSwipePct = ref(0);

const webpageCoverStyle = computed(() => { return { zIndex: props.zIndex }});
const closeMsgStyle = computed(() => { return { opacity: clampNumber((1 - closeSwipePct.value), 0, 1) }});

// This sets and unsets the necessary event listeners for this component.
onMounted(async () => { await mountWebpageCover(); });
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

        window.addEventListener("touchstart", (event) => { onWebpageCoverTouchStart(event); }, { signal });
        window.addEventListener("touchmove", (event) => { onWebpageCoverTouchMove(event); }, { signal });
        window.addEventListener("touchend", () => { onWebpageCoverTouchEnd(); }, { signal });

        window.addEventListener("touchcancel", () => { cancelCloseAction(); }, { signal });
        window.addEventListener("mohit-multiple-touches", () => { cancelCloseAction(); }, { signal });

        window.addEventListener("dragstart", () => { cancelCloseAction(false); }, { signal });
        window.addEventListener("blur", () => { cancelCloseAction(false); }, { signal });
        document.addEventListener("visibilitychange", () => { cancelCloseAction(); }, { signal });

        // This indicates that the webpage cover is fully mounted.
        mounted.value = true;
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

        mounted.value = false;
        cancelCloseAction(false);
        if(eventsAbortController != null) { eventsAbortController.abort(); }
    } catch(e) {}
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

/**
 * This function runs whenever the user starts touching the website.
 * @param {TouchEvent} event The Touch Event itself.
 */
function onWebpageCoverTouchStart(event = null) {
    if(!event || coverPressed.value || closingPopup.value) { return; }
    const eventTouches = event?.touches;
    if(!Boolean(eventTouches) || (eventTouches.length != 1)) { return; }

    /** @type {Element} This is the exact element the user pressed down on for this event. */
    const elementPressed = event.target;
    if(!(elementPressed instanceof Element) || Boolean(elementPressed.closest("input"))) { return; }

    const firstTouch = eventTouches.item(0);
    setCloseIndicatorStyle(0, "0s");
    coverPressed.value = true;
    startY.value = (firstTouch.clientY || styleStore.mouseY);
}

/**
 * This function runs whenever the user moves their finger on the website.
 * @param {TouchEvent} event The Touch Event itself.
 */
function onWebpageCoverTouchMove(event = null) {
    if(!event || !coverPressed.value) { return; }
    const rawSwipePct = ((styleStore.mouseY - startY.value) * styleStore.cssToWindowHeightRatio / MIN_CLOSE_SWIPE_DISTANCE)
    closeSwipePct.value = clampNumber(rawSwipePct, 0, 1.15);

    if(closingStyleRafId != null) { cancelAnimationFrame(closingStyleRafId); }
    closingStyleRafId = requestAnimationFrame(() => {
        setCloseIndicatorStyle(roundNumber(closeSwipePct.value, 3), "0s");
        closingStyleRafId = null;
    })
}

/** This function runs whenever the user stops the closing action. */
function onWebpageCoverTouchEnd() {
    if(!coverPressed.value) { return; }
    coverPressed.value = false;

    if(closeSwipePct.value < 0.95) {
        cancelCloseAction();
        return;
    }

    if(closingStyleRafId != null) { cancelAnimationFrame(closingStyleRafId); }
    closingStyleRafId = null;
    sleep(150).then(() => { closePopup(); });

    closingPopup.value = true;
    const stylesSet = setCloseIndicatorStyle(1, "0.1s");
    if(stylesSet) { closeIndicatorRef.value.style.boxShadow = "0px 0px 20px 4px var(--vibrant-flame)"; }
}

/**
 * This function cancels the closing action for this component.
 * @param addTransition If true, this function adds a transition to the close indicator as it disappears.
 */
function cancelCloseAction(addTransition = true) {
    coverPressed.value = false;
    closeSwipePct.value = 0;
    startY.value = 0;

    if(closingStyleRafId != null) { cancelAnimationFrame(closingStyleRafId); }
    closingStyleRafId = null;
    setCloseIndicatorStyle(0, (addTransition ? "0.15s" : "0s"));
}

/**
 * This function sets the style for the close indicator.
 * @param {Number} swipePct The swipe percent to set it to.
 * @param {"0s" | "0.15s" | "0.1s"} transition The time for the transition CSS Property.
 * @returns A boolean on whether it could successfully set the styles.
 */
function setCloseIndicatorStyle(swipePct = 0, transition = "0s") {
    try {
        const closeIndicatorStyle = closeIndicatorRef.value.style;
        const opacityNum = ((swipePct < 0.15) ? 0 : clampNumber(((swipePct - 0.25) * 1.2), 0, 1));

        closeIndicatorStyle.setProperty("--indicator-transition", `transform ${transition}, opacity ${transition}, box-shadow ${transition}`);
        closeIndicatorStyle.setProperty("--indicator-transform", `translateY(${(swipePct * 70) - 60}px)`);
        closeIndicatorStyle.setProperty("--indicator-icon-transform-rotate", `rotate(${clampNumber(((swipePct * 180) - 180), -180, 10)}deg)`);
        closeIndicatorStyle.setProperty("--indicator-icon-transform-scale", `scale(${0.7 + (swipePct * 0.45)})`);
        closeIndicatorStyle.setProperty("--indicator-icon-opacity", String(opacityNum));
        return true;
    } catch(e) {
        return false;
    }
}
</script>

<style scoped lang="scss">
.webpage-cover {
    margin: 0px;
    padding: 0px;
    position: fixed;
    height: 100%;
    width: 100%;
    min-width: 0px;
    top: 0px;
    left: 0px;
    z-index: 500;
    background: rgba(0, 0, 0, 0.95);
    overflow: hidden;
    user-select: none;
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
    font-size: 12px;
    background-color: rgba(255, 255, 255, 0.1);
    border-bottom-left-radius: 10px;
    border-bottom-right-radius: 10px;
}

.webpage-cover-close-indicator {
    --edge-length: 32px;
    --edge-length-half: calc(var(--edge-length) / 2);

    --indicator-transition: transform 0s;
    --indicator-transform: translateY(-60px);
    --indicator-icon-transform-rotate: rotate(-180deg);
    --indicator-icon-transform-scale: 0.75;
    --indicator-icon-opacity: 0;

    position: fixed;
    top: 8px;
    left: calc(50% - var(--edge-length-half));
    width: var(--edge-length);
    height: var(--edge-length);
    border: 0px solid white;
    border-radius: 50%;
    box-shadow: 0px 0px 5px 1px white;
    background-color: var(--dark-background);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 9999;
    pointer-events: none;
    touch-action: none;
    interactivity: inert;

    transform: var(--indicator-transform);
    opacity: var(--indicator-icon-opacity);
    transition: var(--indicator-transition);
}
.webpage-cover-close-indicator svg {
    height: var(--edge-length-half);
    width: var(--edge-length-half);
    transform: var(--indicator-icon-transform-rotate) var(--indicator-icon-transform-scale);
    transition: var(--indicator-transition);
    color: red;
}
</style>