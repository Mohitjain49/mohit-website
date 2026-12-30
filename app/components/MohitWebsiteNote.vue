<template>
<component :is="elementWrapper.tag" v-bind="elementWrapper.attrs" :class="noteClasses" v-pulse-loop="!noActionNote">
    <div class="mohit-note-image">
        <img v-if="!faIcon" :src="id" :width="size" draggable="false" />
        <font-awesome-icon v-else :icon="id" :style="getFAIconStyle()" />
    </div>
    <div class="mohit-note-body" :style="{ color: color }">
        <div class="mohit-note-header"> {{ name }} </div>
        <div class="mohit-note-desc"> {{ desc }} </div>
    </div>
</component>
</template>

<script setup>
const webData = useWebsiteDataStore();
const RouterLink = resolveComponent("RouterLink");

const props = defineProps({
    link: { type: String, default: "#" },
    faIcon: { type: Boolean, default: true },
    color: { type: String, default: "var(--website-text)" },
    name: { type: String, default: "JavaScript" },
    desc: { type: String, default: "" },
    size: { type: String, default: "105" },
    id: { type: String, default: "fa-circle-info" }
});

/** This determines the note's attributes and what component it is. */
const elementWrapper = computed(() => {
    const link = props.link;
    if(link === "#") {
        return { tag: "div", attrs: {}};
    } else if(link === "mohit-qrcode-button") {
        return { tag: "button", attrs: { type: "button", title: SHARE_PAGE_TITLE, onClick: () => { webData.openQRCodePopup(); }}}
    } else if(isStringUrl(link, { protocols: ['https', 'http'] })) {
        return { tag: "a", attrs: { href: link, target: "_blank" }}
    } else {
        return { tag: RouterLink, attrs: { to: link }}
    }
});

const noActionNote = computed(() => { return (elementWrapper.value.tag === "div"); });
const noteClasses = computed(() => { return ['mohit-note', (noActionNote.value ? 'no-link' : '')]; });

/** This function returns a style object for an Font Awesome icon on here. */
function getFAIconStyle() { return { color: props.color, fontSize: (props.size + "px") }}
</script>

<style lang="scss">
.mohit-note {
    height: 400px;
    width: get-bounded-fluid-width(360px, 315px, 450px);
    border: 3px solid var(--website-light-text);
    border-radius: 20px;
    overflow: hidden;
    transition: var(--default-transition);
    background-color: white;
    box-shadow: 0px 0px 3px 3px rgba(255, 255, 255, 0.25);
    --animate-duration: 0.7s;
    &.no-link { cursor: default; }
}
.mohit-note:hover {
    border-color: var(--website-text);
    box-shadow: 0px 0px 10px 10px rgba(255, 255, 255, 0.25);
}

.mohit-note-image {
    height: 147px;
    width: 100%;
    border-bottom: 3px solid var(--website-light-text);
    background-color: var(--silver-light);
    transition: var(--default-transition);
    display: flex;
    justify-content: center;
    align-items: center;
    .mohit-note:hover & { border-color: var(--website-text); } 
}
.mohit-note-image svg, .mohit-note-image img {
    user-select: none;
}

.mohit-note-body {
    height: calc(100% - 160px);
    width: calc(100% - 20px);
    padding: 10px 10px 0px;
    text-align: left;
    font-family: 'Roboto', sans-serif;
}

.mohit-note-header {
    font-size: get-bounded-fluid-width(35px, 32px, 450px);
    color: inherit;
    margin-bottom: 12px;
    font-weight: bold;
    font-family: 'Lexend', sans-serif;
    text-wrap: nowrap;
    width: 100%;
    height: fit-content;
    text-align: left;
}
.mohit-note-desc {
    font-size: 16px;
    color: inherit;
}
</style>