<template>
<div class="mohit-print-cover" ref="print-cover"></div>
</template>

<script setup>
const mainElementRef = useTemplateRef('print-cover');
const props = defineProps({ closeFunc: { type: [Boolean, Function], default: false } });
var eventsAbortController = new AbortController();

onAfterMounted(() => { mountPrintCover(); });
onBeforeUnmount(() => { if(eventsAbortController != null) { eventsAbortController.abort(); }});

/** This function mounts the print cover by seeting its event listeners and styles. */
function mountPrintCover() {
    if(!Boolean(mainElementRef.value)) { return; }
    if(eventsAbortController != null) { eventsAbortController.abort(); }

    eventsAbortController = new AbortController();
    const signal = eventsAbortController.signal;
    const styleObj = mainElementRef.value.style;

    if(Boolean(props.closeFunc) && (typeof props.closeFunc === "function")) {
        mainElementRef.value.addEventListener("pointermove", () => { props.closeFunc(); }, { signal });
        mainElementRef.value.addEventListener("pointerdown", () => { props.closeFunc(); }, { signal });
        mainElementRef.value.addEventListener("touchstart", () => { props.closeFunc(); }, { signal });
        mainElementRef.value.addEventListener("keydown", () => { props.closeFunc(); }, { signal });
        window.addEventListener("focus", () => { props.closeFunc(); }, { signal });
    }

    styleObj.setProperty("cursor", "default", "important");
    styleObj.setProperty("position", "fixed", "important");
    styleObj.setProperty("height", "100%", "important");
    styleObj.setProperty("width", "100%", "important");
    styleObj.setProperty("margin", "0px", "important");
    styleObj.setProperty("padding", "0px", "important");
    styleObj.setProperty("top", "0px", "important");
    styleObj.setProperty("left", "0px", "important");
    styleObj.setProperty("min-width", "0px", "important");
    styleObj.setProperty("z-index", "15000", "important");
    styleObj.setProperty("overflow", "hidden", "important");
    styleObj.setProperty("background", "rgba(0, 0, 0, 0)", "important");
}
</script>