<template>
<nav id="mohit-navBar">
    <Transition name="fade-exit-transition" fade>
        <div class="mohit-main-progressBar" v-if="scrollProgress.show">
            <div class="inner" :style="('width:' + scrollProgress.pct + '%')"></div>
        </div>
    </Transition>

    <div class="mohit-navBar-top">
        <div class="mohit-navBar-icons left">
            <RouterLink to="/" :class="['mohit-navBar-banner', (currentPathEquals('/') ? 'focused' : '')]" title="Home Page" v-pulse-loop>
                <img :src="mkj_text" draggable="false" />
            </RouterLink>
        </div>

        <div class="mohit-navBar-mainLinks">
            <RouterLink v-for="link in CENTER_LINKS" :to="link.path" :class="getNavBarCenterAnchorClasses(link.extraClass, link.path)" v-pulse-loop>
                <span> {{ link.title }} </span>
            </RouterLink>
        </div>

        <div class="mohit-navBar-icons right">
            <RouterLink to="/contact/" :class="['mohit-navBar-icon', (currentPathEquals('/contact/') ? 'focused' : '')]" title="Contact Me!" v-pulse-loop>
                <font-awesome-icon icon="fa-paper-plane" />
            </RouterLink>
            <button v-if="webData.compassMenuMounted"
                class="mohit-navBar-icon light"
                :title="(webData.compassMenuOpen ? 'Close Compass Menu' : 'Navigate This Page')"
                @click="webData.setMenuOpen(COMPASS_MENU, true)" v-pulse-loop>

                <font-awesome-icon icon="fa-compass" />
            </button>
            <button v-else-if="showScriptOptionsBtn"
                class="mohit-navBar-icon light"
                :title="(webData.scriptsMenuOpen ? 'Close Script Options' : 'See Script Options')"
                @click="webData.setMenuOpen(SCRIPTS_MENU, true)" v-pulse-loop>

                <font-awesome-icon icon="fa-file-export" />
            </button>
            <button v-else-if="showDocumentOptionsBtn"
                class="mohit-navBar-icon light"
                :title="(webData.documentMenuOpen ? 'Close Document Options' : 'See Document Options')"
                @click="webData.setMenuOpen(DOCUMENT_MENU, true)" v-pulse-loop>

                <font-awesome-icon icon="fa-file-pdf" />
            </button>
            <button class="mohit-navBar-icon light" :id="WEBSITE_MENU_TOGGLE_ID"
                :title="((navMenuOpen ? 'Close ' : '') + 'Navigation Menu')"
                @click="webData.setMenuOpen(NAVIGATION_MENU, true)"v-pulse-loop>

                <font-awesome-icon icon="fa-bars" />
            </button>
        </div>
    </div>
</nav>

<div class="mohit-navBar-loadingCenter" v-if="showCenterLoadingBar">
    <div class="mohit-navBar-loadingCenter-bracket-left" :inert="true"></div>
    <div class="mohit-navBar-loadingCenter-bar">
        <div class="inner" :style="{ 'width': (String(documentStore.docLoadedPct) + '%') }"></div>
    </div>
    <div class="mohit-navBar-loadingCenter-bracket-right" :inert="true"></div>
</div>
<div v-show="showNavLeftWidgets" class="mohit-navBar-status-icons left">
    <div class="mohit-navBar-status-icons-bracket-left" :inert="true"></div>
    <button v-if="showWakeLockWidget" :title="webData.wakeLockTitle" v-pulse-loop
        @click="(event) => { webData.onWakeLockButtonClick(event); }"
        class="mohit-navBar-statusIcon wakelock">

        <font-awesome-icon :flip="webData.wakeLockChangeFresh"
            :icon="(webData.wakeLock.isActive ? 'fa-lock' : 'fa-unlock')"
        />
    </button>
    <AnimatedIconButton v-if="resumeStore.showQueryReloadButton" :title="RESUME_QUERY_UNSYNC_TITLE"
        :handleClick="() => { reloadNuxtApp({ force: true }); }"
        :class="['mohit-navBar-statusIcon', 'resume-unsynced']"
        :faIcon="'fa-rotate-right'"
        :hoverAnimation="'spin'"
    />
</div>
<div v-show="showNavRightWidgets" class="mohit-navBar-status-icons right">
    <div class="mohit-navBar-status-icons-bracket-right" :inert="true"></div>
    <button v-if="showCopyLinkButton" @click="copyWebpageLink()"
        class="mohit-navBar-statusIcon share yellow"
        :title="(COPY_STATUS_TITLE[copyStatus] ?? 'Copy Webpage Link')"
        v-action-cursor="copyStatus" v-pulse-loop>

        <FontAwesomeActionIcon :baseIcon="'fa-link'" :status="copyStatus" />
    </button>
    <button :title="SHARE_PAGE_TITLE" @click="webData.openQRCodePopup()" class="mohit-navBar-statusIcon share" v-pulse-loop>
        <font-awesome-icon icon="fa-share-from-square" />
    </button>
</div>

<MenuWrapper :menuNumber="NAVIGATION_MENU" :menuId="WEBSITE_MENU_ID">
    <div v-for="btn in MAIN_BTNS" :style="getColorStyles(btn.color)" class="mohit-navMenu-opt">
        <RouterLink :class="getNavMenuAnchorClasses(btn.path)" :to="btn.path" v-pulse-loop>
            <font-awesome-icon :icon="btn.icon" />
            <span> {{ btn.title }} </span>
        </RouterLink>
    </div>
    <div class="mohit-navMenu-opt-break"></div>

    <div v-for="btn in NAV_MENU_EXTRAS" :style="getColorStyles(btn.color)" class="mohit-navMenu-opt">
        <RouterLink :class="getNavMenuAnchorClasses(btn.path)" :to="btn.path" v-pulse-loop>
            <font-awesome-icon :icon="btn.icon" />
            <span> {{ btn.title }} </span>
        </RouterLink>
    </div>
    <div v-if="webData.navFooterPresent" class="mohit-navMenu-opt">
        <RouterLink class="mohit-navMenu-mainOpt" :to="footerRoute" v-pulse-loop>
            <font-awesome-icon :icon="(webData.webFooterVisibility ? 'fa-turn-up' : 'fa-book-open')" />
            <span> {{ (webData.webFooterVisibility ? 'Scroll To The Top' : 'See Webpages') }} </span>
        </RouterLink>
    </div>
    <div class="mohit-navMenu-opt-break"></div>

    <div v-if="webData.compassMenuMounted" class="mohit-navMenu-opt" :style="getColorStyles('var(--website-light-text)')">
        <button class="mohit-navMenu-mainOpt" @click="webData.setMenuOpen(COMPASS_MENU)" v-pulse-loop>
            <font-awesome-icon icon="fa-compass" />
            <span> Navigate This Page </span>
        </button>
    </div>
    <div v-if="showScriptOptionsBtn" class="mohit-navMenu-opt" :style="getColorStyles('var(--website-light-text)')">
        <button class="mohit-navMenu-mainOpt" @click="webData.setMenuOpen(SCRIPTS_MENU)" v-pulse-loop>
            <font-awesome-icon icon="fa-file-export" />
            <span> See Script Options </span>
        </button>
    </div>
    <div v-if="showDocumentOptionsBtn" class="mohit-navMenu-opt" :style="getColorStyles('var(--website-light-text)')">
        <button class="mohit-navMenu-mainOpt" @click="webData.setMenuOpen(DOCUMENT_MENU)" v-pulse-loop>
            <font-awesome-icon icon="fa-file-pdf" />
            <span> See Document Options </span>
        </button>
    </div>

    <template v-if="isMounted">
        <div class="mohit-navMenu-opt" :style="getColorStyles('var(--website-light-text)')">
            <button class="mohit-navMenu-mainOpt" @click="() => { webData.openQRCodePopup(); }" v-pulse-loop>
                <font-awesome-icon icon="fa-share-from-square" />
                <span> Share Webpage Link </span>
            </button>
        </div>
        <div v-if="webData.wakeLock.isSupported" class="mohit-navMenu-opt" :style="getColorStyles('var(--vibrant-flame)')">
            <button class="mohit-navMenu-mainOpt"
                @click="(event) => { webData.onWakeLockButtonClick(event); }"
                :title="webData.wakeLockTitle" v-pulse-loop>

                <font-awesome-icon :icon="webData.wakeLockIcon" :flip="webData.wakeLockChangeFresh" />
                <span> {{ webData.wakeLockStatement }} </span>
            </button>
        </div>
        <div class="mohit-navMenu-opt-break"></div>
    </template>

    <div :id="VOLUME_SECTION_ID" class="mohit-navMenu-opt">
        <div class="mohit-navMenu-volume-meter">
            <button @click="audioStore.setAudioMuted('toggle')" :title="audioStore.volumeInputTitle" v-pulse-loop>
                <FontAwesomeIcon :icon="audioStore.volumeInputIcon" />
            </button>
            <input type="range" min="0" max="100" title="Volume Meter for the click sound."
                v-model="audioStore.volumeInput"
                @input="audioStore.changeAudioVolume()"
            />
            <span> {{ (audioStore.volumeInput + '%') }} </span>
        </div>
    </div>
</MenuWrapper>
</template>

<script setup>
import mkj_text from "/static-icons/Personal_Icon_Expanded_Rounded.png";
const { scrollProgress } = storeToRefs(useScrollStore());

/** @type {AbortController} This manages the keydown event listener that will be present on this page. */
var keydownAbortController = null;

const webData = useWebsiteDataStore();
const audioStore = useAudioStore();
const scriptsStore = useScriptsStore();
const documentStore = useDocumentStore();
const resumeStore = useResumeStore();

const router = useRouter();
const topPath = useRoutePathWithQuery();
const leftNavWidgetsVisible = useState('left-nav-widgets', () => { return false; });

const copyStatus = shallowRef(0);
const { fullyMounted: isMounted, navMenuOpen } = storeToRefs(webData);

const routePath = computed(() => { return router.currentRoute.value.path; });
const footerRoute = computed(() => { return (topPath.value + (webData.webFooterVisibility ? '' :'#footer')); });

/** This determines if the wake lock widget should be shown. It indicates if the wake lock is set on the website. */
const showWakeLockWidget = computed(() => {
    const isActive = webData.wakeLock.isActive;
    return (webData.wakeLock.isSupported && (isActive || (!isActive && webData.wakeLockChangeFresh)));
});

const showDocumentOptionsBtn = computed(() => { return (documentStore.onDocumentRoute && documentStore.showDocumentViewer); });
const showScriptOptionsBtn = computed(() => { return (scriptsStore.onScriptRoute && webData.fullyMounted); });
const showCopyLinkButton = computed(() => {
    return (webData.copyTextSupported && (webData.compassMenuMounted || showDocumentOptionsBtn.value || showScriptOptionsBtn.value));
});

const showCenterLoadingBar = computed(() => { return (documentStore.onDocumentRoute && (documentStore.docLoadedPct > 0) && webData.noMenuOpen); });
const showNavLeftWidgets = computed(() => { return (isMounted.value && (showWakeLockWidget.value || resumeStore.showQueryReloadButton)); });
const showNavRightWidgets = computed(() => { return (isMounted.value && (webData.noMenuOpen || webData.websiteMenuMode == 1)); });

/** This is a reactive function that can be used to check if a string equals the curent router path. */
const currentPathEquals = computed(() => { return (path = "") => {
    return (path === routePath.value || path.substring(0, (path.length - 1)) === routePath.value);
}});

// This sets a Nuxt State Variable that knows if the Navigation Bar Left Widgets Are Visible Or Not.
watch(showNavLeftWidgets, () => { leftNavWidgetsVisible.value = showNavLeftWidgets.value; });

// This sets certain event listeners for the navigation menu depending on if it is open or not.
watch(navMenuOpen, () => { setNavMenuEventListeners(); });

// This performs certain tasks once the component is mounted to assist the watchers used in this component.
onAfterMounted(() => {
    leftNavWidgetsVisible.value = showNavLeftWidgets.value;
    setNavMenuEventListeners();
});

/** This function lets users copy the webpage link  */
async function copyWebpageLink() {
    if(!webData.copyTextSupported || copyStatus.value != 0) { return; }
    copyStatus.value = 1;

    try {
        const url = new URL(router.currentRoute.value.fullPath.substring(1), PERSONAL_WEBSITE_LINK)
        await navigator.clipboard.writeText(PERSONAL_WEBSITE_LINK + url.pathname.substring(1) + url.search + url.hash);
        copyStatus.value = 2;
    } catch(e) {
        copyStatus.value = 3;
    } finally {
        setTimeout(() => { copyStatus.value = 0; }, 3000); 
    }
}

/**
 * This function gets the classes for a navigation menu anchor element.
 * @param {String} path The path for said anchor element.
 */
function getNavMenuAnchorClasses(path = "/") {
    return ['mohit-navMenu-mainOpt', (currentPathEquals.value(path) ? 'focused' : '')];
}

/**
 * This function gets the classes for a navigation menu anchor element.
 * @param {String} extraClass an extra class for the element.
 * @param {String} path The path for said anchor element.
 */
function getNavBarCenterAnchorClasses(extraClass = "", path = "/") {
    return ['mohit-navBar-link', extraClass, (currentPathEquals.value(path) ? 'focused' : '')];
}

/** This function sets the navigation menu event listeners based on if the menu is open or not. */
function setNavMenuEventListeners() {
    if(keydownAbortController != null) { keydownAbortController.abort(); }
    const status = navMenuOpen.value;

    if(status) {
        keydownAbortController = new AbortController();
        window.addEventListener("keydown", (event) => { onNavMenuKeydown(event); }, { signal: keydownAbortController.signal });
    } else {
        keydownAbortController = null;
    }
}

/**
 * This function runs when the keydown event is triggered while the website navigation menu is open.
 * @param {KeyboardEvent} event The event to read.
 */
function onNavMenuKeydown(event = null) {
    if(!event || !event.key || event.repeat) { return; }
    var focusOnVolumeInputBar = false;

    const key = event.key.toLowerCase();
    const arrowLeftKey = (key === "arrowleft");

    if(webData.checkActionCtrlOrMeta(event, false) && event.shiftKey && (key === ">" || key === "<")) {
        focusOnVolumeInputBar = true;
    } else if(arrowLeftKey || key === "arrowright") {
        const activeElement = document.activeElement;
        if(!Boolean(activeElement)) { return; }
        focusOnVolumeInputBar = (Boolean(activeElement.closest("#" + WEBSITE_MENU_ID + ", #" + WEBSITE_MENU_TOGGLE_ID)));
    }

    // This focuses on and scrolls to the menu's volume input bar.
    if(focusOnVolumeInputBar) {
        const element = document.getElementById(VOLUME_SECTION_ID);
        if(!Boolean(element)) { return; }

        element.scrollIntoView({ behavior: "smooth", block: "start", inline: "start" });
        const activeElement = document.activeElement;

        if(!Boolean(activeElement) || !Boolean(activeElement.closest("#" + VOLUME_SECTION_ID))) {
            audioStore.addToVolume(arrowLeftKey ? -1 : 1);
            element.querySelector('input')?.focus({ preventScroll: true, focusVisible: false });
            event.preventDefault();
        }
    }
}

const MAIN_BTNS = [
    { path: "/", icon: "fa-house", color: "var(--website-light-text)", title: "Home Page" },
    { path: "/contact/", icon: "fa-paper-plane", color: "var(--website-text)", title: "Contact Me" },
    { path: "/skills/", icon: "fa-code", color: "var(--blue-three)", title: "My Skills" },
    { path: "/experience/", icon: "fa-file-code", color: "var(--website-text)", title: "My Experience" },
    { path: "/projects/", icon: "fa-cubes", color: "var(--globe-green-opaque)", title: "My Projects" },
    { path: "/resume/", icon: "fa-file-lines", color: "var(--website-text)", title: "My Resume" },
];

const CENTER_LINKS = [
    { path: "/skills/", icon: "fa-code", extraClass: "skills", title: "Skills" },
    { path: "/experience/", icon: "fa-file-code", extraClass: "", title: "Experience" },
    { path: "/projects/", icon: "fa-cubes", extraClass: "projects", title: "Projects" },
    { path: "/resume/", icon: "fa-file-lines", extraClass: "", title: "Resume" },
];

const NAV_MENU_EXTRAS = [
    { path: "/library/", icon: "fa-book-open-reader", color: "var(--website-light-text)", title: "My Library" },
    { path: "/features/", icon: "fa-bolt-lightning", color: "var(--lightning-yellow)", title: "Website Features" },
    { path: "/copyright/", icon: "fa-copyright", color: "var(--blue-four)", title: "Copyright Notice" },
];

const VOLUME_SECTION_ID = "mohit-navMenu-volume-section";
const WEBSITE_MENU_ID = "mohit-navMenu";
const WEBSITE_MENU_TOGGLE_ID = "mohit-navMenu-toggle-button";

const RESUME_QUERY_UNSYNC_TITLE = "Please reload this page here to apply your changes to customizing my resume.";
const COPY_STATUS_TITLE = ["Copy Webpage Link", "Copying Link...", "Link Copied!", "Error Copying Webpage Link."]
</script>