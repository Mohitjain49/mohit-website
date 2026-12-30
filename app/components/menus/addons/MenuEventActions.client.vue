<template>
<div v-show="webMenuScrollable" class="mohit-webMenu-scrollBar" ref="web-menu-scrollbar-container">
    <div ref="web-menu-scrollbar-body" :class="menuScrollbarBodyClasses">
        <div ref="web-menu-scrollbar-thumb" class="webMenu-scrollbar-thumb-wrapper" :style="scrollbarThumbStyle">
            <div class="inner"></div>
        </div>
    </div>
</div>
</template>

<script setup>
const SWIPE_THRESHOLD = 75;
const SWIPE_THRESHOLD_THREE_EIGHTHS = Math.ceil(SWIPE_THRESHOLD * 0.375);
var transitionRafId = null;

/** These are the elements the actions read and change. */
const props = defineProps({
    websiteMenuElement: { type: HTMLDivElement, required: true },
    websiteMenuContents: { type: HTMLDivElement, required: true }
});

const emit = defineEmits({
    /** @param {Boolean} status The new status on whether the website menu is scrollable or not. */
    scrollableChange: (status) => { return (typeof status === "boolean"); }
});

const webData = useWebsiteDataStore();
const styleStore = useStyleStore();
const scrollStore = useScrollStore();
const fullScreenSet = getFullScreenSet();

const { websiteMenuMode, touchEndSupported, pointerEventsSupported } = storeToRefs(webData);
const { mouseY, cssToWindowHeightRatio } = storeToRefs(styleStore);

/** @type {ShallowRef<HTMLElement>} This is the website menu element this is clickable and focused on during the swipe action. */
const websiteMenuSwipeActionClickable = shallowRef(null);
const websiteMenuScrollbarContainer = useTemplateRef('web-menu-scrollbar-container');
const websiteMenuScrollbarBody = useTemplateRef('web-menu-scrollbar-body');
const websiteMenuScrollbarThumb = useTemplateRef('web-menu-scrollbar-thumb');

/**
 * @type {Ref<"any" | "up" | "down" | "any-restrict" | "up-restrict" | "down-restrict">}
 * The swipe direction that the menu is allowed to use.
 */
const swipeDirectionAllowed = ref("any");
const startY = ref(0);
const startX = ref(0);
const startScrollTop = ref(0);
const startSwipeTime = ref(0);

const closeSwipePercent = ref(0);
const largestCloseSwipePercent = ref(0);
const largestCloseSwipePercentTime = ref(0);

const mounting = ref(false);
const webMenuTouched = ref(false);
const scrollbarThumbPressed = ref(false);

const webMenuScrollable = ref(false);
const verticalScrollPercent = ref(0);
const menuClientInView = ref(0);

/** @type {AbortController} This abort controller manages aborting the event listeners for this component. */
var eventsAbortController = null;

/** This is the style for the website menu scrollbar thumb. */
const scrollbarThumbStyle = computed(() => {
    const inView = menuClientInView.value;
    const topNum = String(webMenuScrollable.value ? ((verticalScrollPercent.value / inView) * (100 - inView)) : 0);
    return { height: (String(inView) + "%"), transform: ("translateY(" + topNum + "%)") }
});

/** These are the classes for the website menu scrollbar. */
const menuScrollbarBodyClasses = computed(() => {
    return ['mohit-webMenu-scrollBar-body', (scrollbarThumbPressed.value ? 'active' : '')];
});

/** This manages a Raf Loop that sets certain elements in this component given the Website Menu's Properties. */
const menuDimensionsRaf = useRafFn(() => { changeElementsOnMenuDimensions(false); }, { immediate: false, fpsLimit: null });

// These watch global state variables so it can reset the styles when it changes.
watch(websiteMenuMode, () => { onWebsiteGlobalStateChange(); });
watch(fullScreenSet, () => { onWebsiteGlobalStateChange(); });

// This scrolls the website menu when the mouse moves and the user is holding the custom scrollbar.
watch(mouseY, () => { scrollWebMenuOnMouseMove(); });

// This manages the component's actions while mounting and unmounting the component.
onMounted(() => { mountWebsiteMenuEventActions(); });
onBeforeUnmount(() => { unmountWebsiteMenuEventActions(); });

/** This function sets all the website menu event listeners for this component. */
async function mountWebsiteMenuEventActions() {
    try {
        if(mounting.value) { return; }
        mounting.value = true;
        await nextTick();

        if(checkMenuElementNotRecorded()) { throw new Error("Website Menu Element Not Found."); }
        if(checkContentsNotRecorded()) { throw new Error("Website Menu Contents Element Not Found."); }

        resetWebsiteMenuTransitionStyles(false);
        props.websiteMenuContents.tabIndex = -1;
        props.websiteMenuContents.scrollTo({ top: 0, left: 0, behavior: "instant" });

        if(eventsAbortController != null) { eventsAbortController.abort(); }
        eventsAbortController = new AbortController();
        const signal = eventsAbortController.signal;

        // This starts an Raf Loop that sets certain elements in this component given the Website Menu's Properties.
        changeElementsOnMenuDimensions(true);
        menuDimensionsRaf.resume();

        signal.addEventListener("abort", () => { menuDimensionsRaf.pause(); }, { once: true });
        document.addEventListener("visibilitychange", () => { changeElementsOnMenuDimensions(true); }, { signal });

        if(pointerEventsSupported.value) {
            // This sets a group of event listeners that can close the website menu on a swipe.
            props.websiteMenuElement.addEventListener("pointerdown", (event) => { onMenuPointerDown(event); }, { signal });
            window.addEventListener("pointerup", () => { onMenuPointerUp(); }, { signal });
            window.addEventListener("pointermove", (event) => { onMenuPointerMove(event); }, { signal, passive: false });

            if(touchEndSupported.value) {
                window.addEventListener("touchend", () => { onMenuPointerUp(); }, { signal });
                window.addEventListener("touchmove", (event) => { onMenuPointerMove(event); }, { signal, passive: false });
                window.addEventListener("touchcancel", () => { cancelSwipeActionOnEvent(); }, { signal });
            } else {
                window.addEventListener("pointercancel", () => { cancelSwipeActionOnEvent(); }, { signal });
                window.addEventListener("touchend", () => { resetWebsiteMenuEventActions(); }, { signal, capture: false });
            }

            window.addEventListener("mohit-multiple-touches", () => { cancelSwipeActionOnEvent(); }, { signal });
            window.addEventListener("dragstart", () => { cancelSwipeActionOnEvent(); }, { signal });
            window.addEventListener("blur", () => { cancelSwipeActionOnEvent(); }, { signal });
            document.addEventListener("visibilitychange", () => { cancelSwipeActionOnEvent(); }, { signal });

            // This sets a group of event listeners that can let the user interact with the menu's custom scrollbar.
            if(!Boolean(websiteMenuScrollbarContainer.value)) { throw new Error("Website Menu Scrollbar Element Not Found."); }
            websiteMenuScrollbarContainer.value.addEventListener("contextmenu", (event) => { onScrollBarContextMenu(event); }, { signal });
            websiteMenuScrollbarContainer.value.addEventListener("wheel", (event) => { onScrollBarWheel(event); }, { signal });

            if(!Boolean(websiteMenuScrollbarBody.value)) { throw new Error("Website Menu Scrollbar Body Element Not Found."); }
            websiteMenuScrollbarBody.value.addEventListener("pointerdown", (event) => { onScrollbarBodyPointerDown(event); }, { signal });

            if(!Boolean(websiteMenuScrollbarThumb.value)) { throw new Error("Website Menu Scrollbar Thumb Element Not Found."); }
            websiteMenuScrollbarThumb.value.addEventListener("pointerdown", (event) => { onScrollbarThumbPointerDown(event); }, { signal });

            window.addEventListener("pointerup", () => { cancelWebsiteMenuScrollbarActions(); }, { signal });
            window.addEventListener("pointercancel", () => { cancelWebsiteMenuScrollbarActions(); }, { signal });
            window.addEventListener("dragstart", () => { cancelWebsiteMenuScrollbarActions(); }, { signal });
            window.addEventListener("blur", () => { cancelWebsiteMenuScrollbarActions(); }, { signal });
            document.addEventListener("visibilitychange", () => { cancelWebsiteMenuScrollbarActions(); }, { signal });
        } else {
            // This sets one event listener to reset the component's event listeners if a pointer event is detected.
            window.addEventListener("pointerdown", () => { resetWebsiteMenuEventActions(); }, { signal, capture: false });
        }
    } catch(e) {
        if(import.meta.dev) { console.error(e); }
    } finally {
        mounting.value = false;
    }
}

/** This function unmounts this component's event listeners. */
async function unmountWebsiteMenuEventActions() {
    try {
        await waitForBoolean(() => { return !(mounting.value); }, 25, 7000);
        await sleep(5);

        cancelWebsiteMenuScrollbarActions();
        cancelMenuTransitionStyleUpdate();

        if(eventsAbortController != null) { eventsAbortController.abort(); }
        eventsAbortController = null;
    } catch(e) {}
}

/** This function resets this component's event listeners. */
async function resetWebsiteMenuEventActions() {
    await unmountWebsiteMenuEventActions();
    await mountWebsiteMenuEventActions();
}

/** This function runs when a major pinia store variable changes. */
function onWebsiteGlobalStateChange() {
    undoMenuSwipe(false);
    cancelWebsiteMenuScrollbarActions();
}

/** This function returns true if the main website menu element is not recorded. */
function checkMenuElementNotRecorded() { return !(Boolean(props.websiteMenuElement) && Boolean(props.websiteMenuElement.isConnected)); }

/** This function returns true if the website menu contents element is not recorded. */
function checkContentsNotRecorded() { return !(Boolean(props.websiteMenuContents) && Boolean(props.websiteMenuContents.isConnected)); }

/**
 * This function changes elements in this component based on menu dimensions.
 * @param {Boolean} forceDiffStatus This marks the function to act as if the scrollable status changed even if it did not.
 */
function changeElementsOnMenuDimensions(forceDiffStatus = false) {
    if(checkMenuElementNotRecorded() || checkContentsNotRecorded() || !checkWebpageVisible()) { return; }
    const webMenuContents = props.websiteMenuContents;

    const scrollHeight = webMenuContents.scrollHeight;
    const clientHeight = webMenuContents.clientHeight;

    // This obtains the new scroll status of the website menu and sees if it has changed or not.
    const oldScrollStatus = webMenuScrollable.value;
    webMenuScrollable.value = (scrollHeight > clientHeight);
    const diffStatus = ((webMenuScrollable.value != oldScrollStatus) || forceDiffStatus);

    // This calculates certain numbers and sets a class for the website menu based on its scroll status.
    if(webMenuScrollable.value) {
        if(diffStatus) { emit("scrollableChange", true); }
        verticalScrollPercent.value = convertDecimalToPercent(webMenuContents.scrollTop / (scrollHeight - clientHeight));
        menuClientInView.value = convertDecimalToPercent(clientHeight / scrollHeight);
    } else if(!webMenuScrollable.value && diffStatus) {
        emit("scrollableChange", false);
        verticalScrollPercent.value = 0;
        menuClientInView.value = 100;
    }
}

/**
 * This function is triggered when the user enacts a "pointerdown" event on a website menu.
 * @param {PointerEvent} event The Pointer Event. 
 */
function onMenuPointerDown(event = null) {
    if(!event || (event.type !== "pointerdown") || webMenuTouched.value) { return; }
    if(checkMenuElementNotRecorded() || checkContentsNotRecorded()) { return; }
    webData.bypassBodyClick();

    if(fullScreenSet.value && webData.websiteMenuMode == 0) { return; }
    const webMenuSwipeWithTouch = (event.pointerType !== "mouse");
    if(!event.target || (webMenuSwipeWithTouch && !touchEndSupported.value)) { return; }

    /** @type {Element} This is the exact element the user pressed down on for this event. */
    const elementPressed = event.target;
    if(!(elementPressed instanceof Element)) { return; }

    if(Boolean(elementPressed.closest("input"))) {
        undoMenuSwipe(false);
        return;
    } else if(webMenuScrollable.value) {
        if(webMenuSwipeWithTouch) {
            const contentsScrollTop = props.websiteMenuContents.scrollTop;
            const contentsScrollMax = (props.websiteMenuContents.scrollHeight - props.websiteMenuContents.clientHeight - 2);

            if(contentsScrollTop <= 2) {
                swipeDirectionAllowed.value = "down";
            } else if(contentsScrollTop >= contentsScrollMax) {
                swipeDirectionAllowed.value = "up";
            } else {
                undoMenuSwipe(false);
                return;
            }
        } else if(!Boolean(elementPressed.closest(".mohit-navMenu-top"))) {
            undoMenuSwipe(false);
            return;
        } else {
            swipeDirectionAllowed.value = "any";
        }
    } else {
        swipeDirectionAllowed.value = "any";
    }

    // Restricts the swipe action if the user holds down on a button or anchor element.
    websiteMenuSwipeActionClickable.value = elementPressed.closest("a, button");
    const restrictSwipeOnButtonHold = (Boolean(websiteMenuSwipeActionClickable.value) && !webMenuSwipeWithTouch);

    if(restrictSwipeOnButtonHold || webData.menuChangeFresh) {
        if(restrictSwipeOnButtonHold) {
            websiteMenuSwipeActionClickable.value.classList.add("override-default-cursor");
            if(Boolean(document.activeElement) && Boolean(document.activeElement.blur)) { document.activeElement.blur(); }

            if(Boolean(websiteMenuSwipeActionClickable.value.focus)) {
                websiteMenuSwipeActionClickable.value.focus({ preventScroll: true });
            }
        }

        // Adds the restrict suffix to the allowed swipe direction.
        swipeDirectionAllowed.value = (swipeDirectionAllowed.value + "-restrict");
    }

    if(!webMenuSwipeWithTouch) { setEventLocks(true); }
    resetWebsiteMenuTransitionStyles(webData.menuChangeFresh, true);

    startY.value = (event.clientY || mouseY.value);
    startX.value = (event.clientX || styleStore.mouseX);
    startSwipeTime.value = performance.now();
    webMenuTouched.value = true;
}

/**
 * This function runs on a "pointermove" or "touchmove" event for the website menu swipe functionality. 
 * @param {PointerEvent} event The event fired with the pointer or finger move.
 */
function onMenuPointerMove(event = null) {
    if(!event || !webMenuTouched.value) { return; }

    // Stops the swipe action if move events cannot be canceled.
    if(!event.cancelable) {
        undoMenuSwipe(false);
        return;
    }

    const allowedDirection = swipeDirectionAllowed.value;
    if(allowedDirection.includes("down") && mouseY.value < startY.value) { return; }
    if(allowedDirection.includes("up") && mouseY.value > startY.value) { return; }

    const restrictSwipe = allowedDirection.includes("restrict");
    const firstWebsiteMode = (websiteMenuMode.value == 0);
    const mouseDifference = (startY.value - mouseY.value);
    var newCloseSwipePct = 0;

    if(firstWebsiteMode) {
        newCloseSwipePct = roundNumber((mouseDifference / (SWIPE_THRESHOLD / cssToWindowHeightRatio.value)), 2);
    } else {
        const mouseDifferenceDivisor = ((styleStore.viewportHeight + (props.websiteMenuContents.clientHeight / cssToWindowHeightRatio.value)) * 0.25);
        newCloseSwipePct = roundNumber((mouseDifference / mouseDifferenceDivisor), 2);
    }

    if(restrictSwipe) { newCloseSwipePct = clampNumber(newCloseSwipePct, -0.5, 0.5); }
    closeSwipePercent.value = newCloseSwipePct;

    if(newCloseSwipePct > largestCloseSwipePercent.value) {
        largestCloseSwipePercent.value = newCloseSwipePct;
        largestCloseSwipePercentTime.value = performance.now();
    }

    event.preventDefault();
    if(transitionRafId != null) { return; }

    var opacityNum = 1;
    var transformNum = 0;

    if(firstWebsiteMode) {
        const newValue = Math.min(0.5, (newCloseSwipePct / 2));
        opacityNum = Math.min(1, (1 - newValue));
        transformNum = Math.min(0, (newValue * -10));
    } else {
        opacityNum = clampNumber((1 - Math.abs(Math.max(-0.375, (newCloseSwipePct * 0.75)))), 0.25, 1);
        transformNum = Math.min(SWIPE_THRESHOLD_THREE_EIGHTHS, ((mouseY.value - startY.value) * cssToWindowHeightRatio.value));
        if(restrictSwipe) { transformNum = Math.max((SWIPE_THRESHOLD_THREE_EIGHTHS * -1), transformNum); }
    }

    // This sets the transition styles. It is wrapped in a Raf Loop to ensure it does not lag the website.
    transitionRafId = requestAnimationFrame(() => { setWebsiteMenuTransitionStyles(opacityNum, transformNum); });
}

/** This function is triggered when the user enacts a "pointerup" or "touchend" event on a website menu. */
function onMenuPointerUp() {
    if(!webMenuTouched.value) { return; }
    webMenuTouched.value = false;

    if(swipeDirectionAllowed.value.includes("restrict")) {
        undoMenuSwipe(true);
    } else {
        const timeNow = performance.now();
        const verticalSwipe = (Math.abs(mouseY.value - startY.value) >= Math.abs(styleStore.mouseX - startX.value));

        const largeSwipeUp = (closeSwipePercent.value >= 0.9);
        const fastSwipeUp = ((closeSwipePercent.value >= 0.05) && ((timeNow - startSwipeTime.value) < 500) && verticalSwipe);

        const reverseSwipeDistanceMet = ((largestCloseSwipePercent.value - closeSwipePercent.value) >= 0.05);
        const reverseSwipeTimeMet = ((timeNow - largestCloseSwipePercentTime.value) < 400);

        if((largeSwipeUp || fastSwipeUp) && (!reverseSwipeDistanceMet || !reverseSwipeTimeMet)) {
            webData.closeNavMenu();
            triggerClickSound();
        } else {
            undoMenuSwipe(true);
        }
    }
}

/** This function cancels a swipe action on a specific event. */
function cancelSwipeActionOnEvent() { if(webMenuTouched.value) { undoMenuSwipe(true); }}

/** This cancels the current animation frame request to set the transition styles if one exists. */
function cancelMenuTransitionStyleUpdate() {
    if(transitionRafId != null) { cancelAnimationFrame(transitionRafId); }
    transitionRafId = null;
}

/**
 * This function sets the transition styles for any website menu. Passing in no parameters resets it to their default places.
 * @param {Number} opacity The opacity of the website menu.
 * @param {Number} transform The translate Y value for the transform attribute.
 */
function setWebsiteMenuTransitionStyles(opacity = 1, transform = 0) {
    if(checkMenuElementNotRecorded()) { return; }
    props.websiteMenuElement.style.setProperty("--nav-menu-opacity", String(opacity));
    props.websiteMenuElement.style.setProperty("--nav-menu-transform-translateY", "translateY(" + String(transform) + "px)");
    transitionRafId = null;
}

/**
 * This resets the website menu's transition styles.
 * @param {Boolean} addTransitionToReset If true, this adds a transition to the reset.
 */
function resetWebsiteMenuTransitionStyles(addTransitionToReset = false) {
    if(checkMenuElementNotRecorded()) { return; }
    props.websiteMenuElement.style.setProperty("--nav-menu-transition-seconds", (addTransitionToReset ? "0.15s" : "0s"));
    cancelMenuTransitionStyleUpdate();
    setWebsiteMenuTransitionStyles();
}

/**
 * This undoes any effect of a website menu swipe.
 * @param {Boolean} addTransitionToReset If true, this adds a transition to the reset.
 */
function undoMenuSwipe(addTransitionToReset = false) {
    swipeDirectionAllowed.value = "any";
    closeSwipePercent.value = 0;
    largestCloseSwipePercent.value = 0;
    largestCloseSwipePercentTime.value = 0;

    startY.value = 0;
    startSwipeTime.value = 0;
    webMenuTouched.value = false;

    setEventLocks(false);
    websiteMenuSwipeActionClickable.value?.classList?.remove("override-default-cursor");
    resetWebsiteMenuTransitionStyles(addTransitionToReset);
}

/**
 * This function enables and disables certain window event actions for other actions here to work.
 * @param {Boolean} disable Whether to disable the window actions or not.
 */
function setEventLocks(disable = true) {
    styleStore.setDisableUserSelectArray(DisableUserSelect.WEBSITE_MENU_EVENT_ACTIONS, disable);
    scrollStore.setScrollLockArray(LockScroll.WEBSITE_MENU_EVENT_ACTIONS, disable);
}

/**
 * This function runs on a pointer down event and lets a user focus on the website menu contents.
 * @param {PointerEvent} event The pointer event.
 */
function focusOnMenuContents(event = null) {
    if(!event || checkContentsNotRecorded()) { return; }
    props.websiteMenuContents.focus();
    event.preventDefault();
    event.stopPropagation();
}

/**
 * This function returns a boolean on whether to stop a scrollbar action based on the pointerdown event and other actions.
 * @param {PointerEvent} event The event fired by the user's action.
 */
function stopScrollbarAction(event = null) {
    if(!event || (event.pointerType !== "mouse") || (event.button !== 0)) { return true; }
    if(checkContentsNotRecorded() || scrollbarThumbPressed.value) { return true; }
    return false;
}

/**
 * This function runs when a pointer dwon event is fired with the scrollbar body.
 * @param {PointerEvent} event The pointer event.
 */
function onScrollbarBodyPointerDown(event = null) {
    if(stopScrollbarAction(event)) { return; }
    focusOnMenuContents(event);

    const yPoint = (event.offsetY * styleStore.cssToWindowHeightRatio);
    const scrollHeight = props.websiteMenuContents.scrollHeight;
    const clientHeight = props.websiteMenuContents.clientHeight;
    
    const scrollPositionPct = roundNumber(((yPoint / clientHeight) - (menuClientInView.value / 200)), 2);
    const finalScrollPosition = clampNumber((scrollPositionPct * scrollHeight), 0, (scrollHeight - clientHeight));
    props.websiteMenuContents.scrollTo({ top: finalScrollPosition, left: 0, behavior: "smooth" });
}

/**
 * This function runs when a pointer down event is fired with the scrollbar thumb.
 * @param {PointerEvent} event The pointer event.
 */
function onScrollbarThumbPointerDown(event = null) {
    if(stopScrollbarAction(event)) { return; }
    scrollbarThumbPressed.value = true;
    startY.value = (event.clientY || mouseY.value);
    startScrollTop.value = props.websiteMenuContents.scrollTop;

    setEventLocks(true);
    webData.bypassBodyClick();
    focusOnMenuContents(event);
}

/** This cancels the website menu's scrollbar actions. */
function cancelWebsiteMenuScrollbarActions() {
    scrollbarThumbPressed.value = false;
    startY.value = 0;
    startScrollTop.value = 0;
    setEventLocks(false);
}

/** This function scrolls the Website Menu when the mouse moves. */
function scrollWebMenuOnMouseMove() {
    if(!scrollbarThumbPressed.value || checkContentsNotRecorded()) { return; }
    const webMenuContents = props.websiteMenuContents;

    webMenuContents.scrollTop = styleStore.calculateNewScrollTop(
        startY.value,
        webMenuContents.scrollHeight,
        webMenuContents.clientHeight,
        startScrollTop.value
    );
}

/**
 * This function runs when a wheel event is fired with the scrollbar.
 * @param {WheelEvent} event The wheel event.
 */
function onScrollBarWheel(event = null) {
    if(!event || webData.checkActionCtrlOrMeta(event, true) || scrollStore.lockScroll) { return; }
    if(checkContentsNotRecorded() || scrollbarThumbPressed.value) { return; }

    const deltaY = event?.deltaY;
    if((deltaY == 0) || (typeof deltaY !== "number")) { return; }
    event.preventDefault();

    const webMenuContents = props.websiteMenuContents;
    const maxScroll = (webMenuContents.scrollHeight - webMenuContents.clientHeight);
    webMenuContents.scrollTop = clampNumber((webMenuContents.scrollTop + deltaY), 0, maxScroll);
}

/**
 * This function runs when the user right clicks on the scrollbar.
 * @param {PointerEvent} event The event fired with the right click.
 */
function onScrollBarContextMenu(event) {
    if(event && !webData.checkActionCtrlOrMeta(event, false)) { event.preventDefault(); }
}
</script>