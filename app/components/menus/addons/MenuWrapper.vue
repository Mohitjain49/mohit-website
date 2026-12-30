<template>
<Transition :name="websiteMenuTransition">
    <div v-show="webMenuOpen" :inert="!webMenuOpen" :class="webMenuClasses" :id="menuId" ref="website-menu-element-ref">
        <div class="mohit-navMenu-closing-cover" v-show="!webMenuOpen"></div>

        <MenuEventActions v-if="(webMenuOpen && webData.fullyMounted)"
            :website-menu-element="websiteMenuElement"
            :website-menu-contents="websiteMenuContents"
            @scrollable-change="(status) => { setMenuScrollable(status); }"
        />

        <div class="mohit-navMenu-contents" ref="website-menu-contents-ref" data-lenis-prevent>
            <div class="mohit-navMenu-top">
                <div class="mohit-navBar-icons menu-top left">
                    <RouterLink to="/" :class="['mohit-navBar-banner', (onHomepage ? 'focused' : '')]" title="Home Page" v-pulse-loop>
                        <img :src="mkj_text" draggable="false" />
                    </RouterLink>
                </div>

                <div class="mohit-navBar-icons menu-top right">
                    <button class="mohit-navBar-icon light" @click="webData.openQRCodePopup()" :title="SHARE_PAGE_TITLE" v-pulse-loop>
                        <font-awesome-icon icon="fa-share-from-square" />
                    </button>
                    <button class="mohit-navBar-icon light" v-if="(parentMenuNumber == DOCUMENT_MENU)"
                        title="Back To Document Options"
                        @click="webData.setMenuOpen(DOCUMENT_MENU)" v-pulse-loop>

                        <font-awesome-icon icon="fa-file-pdf" />
                    </button>
                    <button class="mohit-navBar-icon red" @click="webData.closeNavMenu()" title="Close Menu" v-pulse-loop>
                        <font-awesome-icon icon="fa-square-xmark" />
                    </button>
                </div>
            </div>

            <!-- This below will store all the content that is unique for a website menu. -->
            <div class="mohit-navMenu-opt-break"></div>
            <slot></slot>
        </div>
    </div>
</Transition>
</template>

<script setup>
import mkj_text from "/static-icons/Personal_Icon_Expanded_Rounded.png";
const props = defineProps({
    menuNumber: { type: Number, default: NAVIGATION_MENU },
    menuId: { type: String, default: "mohit-navMenu" },
    extraMenuClass: { type: String, default: "" }
});

const router = useRouter();
const webData = useWebsiteDataStore();
const isMenuScrollable = ref(false);

const { onScriptRoute } = storeToRefs(useScriptsStore());
const websiteMenuElement = useTemplateRef('website-menu-element-ref');
const websiteMenuContents = useTemplateRef('website-menu-contents-ref');

const webMenuOpen = computed(() => { return (webData.menuOpen == props.menuNumber); });
const websiteMenuTransition = computed(() => { return ("navMenu-transition_" + webData.websiteMenuModeString); });
const onHomepage = computed(() => { return (router.currentRoute.value.path === "/"); });

/** This determines if a website menu has a parent website menu and what that menu is. */
const parentMenuNumber = computed(() => {
    const menuNumberFloored = Math.floor(props.menuNumber);
    return ((props.menuNumber === menuNumberFloored) ? -1 : menuNumberFloored);
});

/** These are all the HTML classes for the website menu. */
const webMenuClasses = computed(() => {
    const modeClass = ("navMenu-mode_" + webData.websiteMenuModeString);
    const menuClosedClass = (webMenuOpen.value ? '' : 'closed');
    const verticalOverflowClass = (isMenuScrollable.value ? 'webMenu-vertical-overflow' : '');
    const scriptClass = (onScriptRoute.value ? 'on-script-page' : '')
    const sharePopupClass = (webData.showSharePopupImmediate ? 'share-popup-open' : '');
    return ['mohit-navMenu', props.extraMenuClass, modeClass, menuClosedClass, verticalOverflowClass, scriptClass, sharePopupClass];
});

// This unfocuses or "blurs" the active element if the active element is in the website menu when the website menu closes.
watch(webMenuOpen, (newValue) => {
    if(newValue || !import.meta.client || !document || !document.activeElement) { return; }
    const activeElement = document.activeElement;
    if(Boolean(activeElement) && Boolean(activeElement.blur) && Boolean(activeElement.closest("#" + props.menuId))) { activeElement.blur(); }
});

/** This sets a reference boolean on if the webiste menu is scrollable or not only when the menu is open. */
function setMenuScrollable(status = false) { if(webMenuOpen.value) { isMenuScrollable.value = status; }}
</script>