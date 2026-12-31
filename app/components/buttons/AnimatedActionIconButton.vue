<template>
<button ref="animate-icon-on-hover-button" v-action-cursor="status">
    <img v-if="useBrowserPrintIcon" :src="standard_print_icon" :style="iconSize" draggable="false"
        :class="((isHovering && hoverEnabled) ? 'fa-jello' : '')"
    />

    <FontAwesomeIcon v-else-if="useTimeoutIcon" :style="iconSize"
        :icon="(TIMEOUT_STATUS_ICONS[timeoutIconNum] ?? 'fa-hourglass-end')"
    />

    <FontAwesomeIcon v-else :icon="iconToDisplay" :spin-pulse="(status == 1)"
        :style="{ ...iconSize, color: ((status == 5) ? 'red' : '') }"
        :[hoverAnimation]="(isHovering && hoverEnabled)"
    />
</button>
</template>

<script setup>
import standard_print_icon from "~/assets/Standard_Print_Icon.svg";
const STATUS_ICONS = ["fa-circle-question", "fa-spinner", "fa-check", "fa-ban", "fa-hourglass-end", "fa-octagon"];
const TIMEOUT_STATUS_ICONS = ["fa-hourglass-start", "fa-hourglass-half", "fa-hourglass-end"];

const props = defineProps({
    disableHover: { type: Boolean, default: false },
    handleClick: { type: Function, default: (event) => {} },
    baseIcon: { type: String, default: "fa-question" },
    fallbackIcon: { type: String, default: "fa-circle-question" },
    hoverAnimation: { type: String, default: "jello" },
    hoverIcon: { type: String, default: "" },
    size: { type: Number, default: -1 },
    status: { type: Number, default: 0 },
    browserPrint: { type: Boolean, default: false }
});

/** @type {AbortController} This is the abort controller that manages stopping the abort controller. */
var eventsAbortController = null;
var checkHoverInterval = null;

/** This is the reference variable that represents the icon button. */
const buttonRef = useTemplateRef('animate-icon-on-hover-button');
const { mouseElement } = storeToRefs(useStyleStore());
const { status, baseIcon, fallbackIcon, browserPrint } = toRefs(props);

const timeoutIconNum = ref(0);
const eventListenersSet = ref(0);
const isHovering = ref(false);

const timeoutIconSetter = useIntervalFn(() => { incrementTimeoutIconNum(); }, 333, { immediate: false });
const hoverEnabled = computed(() => { return (!Boolean(props.disableHover) && status.value == 0); });
const useBrowserPrintIcon = computed(() => { return (browserPrint.value && status.value == 0); });
const useTimeoutIcon = computed(() => { return (status.value == 4); });

/** This sets styles for the icon's size. */
const iconSize = computed(() => {
    if(props.size < 0) { return {}; }
    const sizePx = (String(props.size) + "px");
    return { width: sizePx, height: sizePx }
});

/** This determines what icon to display. */
const iconToDisplay = computed(() => {
    if(isHovering.value && hoverEnabled.value && Boolean(props.hoverIcon) && (props.hoverIcon !== "")) {
        return props.hoverIcon;
    } else {
        return (((status.value == 0) ? baseIcon.value : STATUS_ICONS[status.value]) ?? fallbackIcon.value);
    }
});

onMounted(async() => { await setIconButtonEventListeners(true); });
onBeforeUnmount(() => { stopIconButtonEventListeners(true); });

watch(buttonRef, () => { resetIconButtonEventListeners(); });
watch(useTimeoutIcon, (newValue) => { manageTimeoutIconInterval(newValue); });

/**
 * This function sets the Icon Button's event listeners.
 * @param {Boolean} isMounting If true, then the component is mounting.
 */
async function setIconButtonEventListeners(isMounting = false) {
    if(isMounting) { manageTimeoutIconInterval(useTimeoutIcon.value); }
    if(eventListenersSet.value != 0) { return; }
    eventListenersSet.value = 1;

    if(checkButtonNonexistent()) {
        await nextTick();
        if(checkButtonNonexistent()) { return; }
    }

    eventsAbortController = new AbortController();
    const signal = eventsAbortController.signal;
    const mainButton = buttonRef.value;
    
    mainButton.addEventListener("click", (event) => { props.handleClick(event); }, { signal });
    mainButton.addEventListener("pointerenter", (event) => { onButtonHover(event); }, { signal, passive: true });
    mainButton.addEventListener("pointerleave", (event) => { onButtonHover(event); }, { signal, passive: true });

    // This sets an interval that uses the recorded mouse element to stop the animation if necessary.
    setHoverInterval(true);
    signal.addEventListener("abort", () => { setHoverInterval(false); }, { once: true });
    eventListenersSet.value = 2;
}

/**
 * This function stops all the icon button's event listeners.
 * @param {Boolean} force If true, this will stop the event listeners even if they are not set yet.
 */
function stopIconButtonEventListeners(force = false) {
    if(!force && eventListenersSet.value != 0) { return; }
    isHovering.value = false;

    setHoverInterval(false);
    if(eventsAbortController != null) { eventsAbortController.abort(); }
    eventListenersSet.value = 0;
}

/** This function resets the icon button's event listeners. */
async function resetIconButtonEventListeners() {
    stopIconButtonEventListeners();
    await setIconButtonEventListeners(false);
}

/** This function returns true if the main button here DOES NOT exist, false otherwise. */
function checkButtonNonexistent() { return (!Boolean(buttonRef.value)); }

/**
 * This function runs when the user either hovers over the button or stops hovering over the button.
 * @param {PointerEvent} event The event to listen to.
 */
function onButtonHover(event) {
    if(!event || event.pointerType !== "mouse") { return; }
    isHovering.value = (event.type === "pointerenter");
}

/**
 * This function sets an interval that uses the recorded mouse element to stop the animation if necessary.
 * @param {Boolean} status The new status of the Hover Interval.
 */
function setHoverInterval(status = false) {
    if(checkHoverInterval != null) { clearInterval(checkHoverInterval); }
    if(status) {
        checkHoverInterval = setInterval(() => {
            const mouseNotOnElement = (checkButtonNonexistent() || !buttonRef.value.contains(mouseElement.value));
            if(mouseNotOnElement) { isHovering.value = false; }
        }, 500);
    } else {
        checkHoverInterval = null;
        isHovering.value = false;
    }
}

/**
 * This function manages the status of the Timeout Icon Interval.
 * @param {Boolean} status The new status for said interval.
 */
function manageTimeoutIconInterval(status = true) {
    if(timeoutIconSetter.isActive.value) { timeoutIconSetter.pause(); }
    if(status) { timeoutIconSetter.resume(); }
    timeoutIconNum.value = 0;
}

/** This function increments the timeout number by one and loops it back to zero once it reaches two. */
function incrementTimeoutIconNum() {
    timeoutIconNum.value = ((timeoutIconNum.value >= 2) ? 0 : timeoutIconNum.value + 1);
}
</script>