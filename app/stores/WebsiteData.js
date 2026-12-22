import Bowser from "bowser";

/** A catalog of all the website menus that can be open. */
export const WEBSITE_MENUS = [
    { id: "mohit-navMenu", num: NAVIGATION_MENU },
    { id: "mohit-compassMenu", num: COMPASS_MENU },
    { id: "mohit-scriptsMenu", num: SCRIPTS_MENU },
    { id: "mohit-docMenu", num: DOCUMENT_MENU },
    { id: "mohit-resumeMenu", num: RESUME_MENU },
    { id: "mohit-metadata-docMenu", num: DOCUMENT_METADATA_MENU }
];

/** This flag determines whether the "Enter" key has an effect when repeated on buttons. */
const PREVENT_REPEATED_ENTER_CLICKS = true;

/** This class is used by buttons to inidcate that they have no action at the moment. */
export const NO_ACTION_CLASS = "no-action";

/** This is the general pinia store for the website that manages general components like the website menus. */
export const useWebsiteDataStore = defineStore("web-data", () => {
    const router = useRouter();

    /** @type {AbortController} This abort controller manages event listeners and unmounting functions called in this store. */
    var controller = null;
    var wakeLockTimeout = null;
    var webMenuTimeout = null;
    var sharePopupClosingTimeout = null;
    var sharePopupOpeningTimeout = null;

    const scriptsStore = useScriptsStore();
    const documentStore = useDocumentStore();
    const audioStore = useAudioStore();
    const fullScreenStore = useFullScreenStore();
    const scrollStore = useScrollStore();
    const styleStore = useStyleStore();

    /** @type {ShallowRef<HTMLElement>} This represents the website footer. */
    const webFooter = shallowRef(null);
    const webFooterVisibility = useElementVisibility(webFooter);
    const wakeLock = useWakeLock();

    const mounted = ref(0);
    const menuOpen = ref(-1);
    const previousMenuOpen = ref(-1);
    const menuChangeFresh = ref(false);
    const wakeLockChanging = ref(false);
    const wakeLockChangeFresh = ref(false);

    const navFooterPresent = ref(false);
    const compassMenuAvailable = ref(false);
    const showSharePopup = ref(false);
    const sharePopupClosing = ref(false);
    const sharePopupOpening = ref(false);
    const nullifyBodyClick = ref(false);
    const sharePopupToMenu = ref(false);

    /** @type {ShallowRef<Bowser.Parser.ParsedResult>} This is a parsed user agent that gives info on the browser and OS. */
    const parsedUserAgent = shallowRef(null);
    const onAppleOS = ref(false);
    const shareSupported = ref(false);
    const copyImageSupported = ref(false);
    const copySupported = ref(false);
    const copyTextSupported = ref(false);
    const copySvgSupported = ref(false);
    const saveAsSupported = ref(false);
    const touchEndSupported = ref(false);
    const pointerEventsSupported = ref(false);

    const noMenuOpen = computed(() => { return (menuOpen.value == NO_MENU); });
    const navMenuOpen = computed(() => { return (menuOpen.value == NAVIGATION_MENU); });
    const compassMenuOpen = computed(() => { return (menuOpen.value == COMPASS_MENU); });
    const scriptsMenuOpen = computed(() => { return (menuOpen.value == SCRIPTS_MENU); });
    const documentMenuOpen = computed(() => { return (menuOpen.value == DOCUMENT_MENU); });
    const resumeMenuOpen = computed(() => { return (menuOpen.value == RESUME_MENU); });
    const documentMetadataMenuOpen = computed(() => { return (menuOpen.value == DOCUMENT_METADATA_MENU); });

    /** This returns true when the website data store is shown to be fully mounted. */
    const fullyMounted = computed(() => { return (mounted.value >= 2); });
    const compassMenuMounted = computed(() => { return (compassMenuAvailable.value && fullyMounted.value); });
    const disableWebCoverEvents = computed(() => { return (sharePopupOpening.value || menuChangeFresh.value); });

    /** This returns an integer representing the "Mode" of the website menu, altering its transitions and behaviors. */
    const websiteMenuMode = computed(() => { return ((styleStore.cssViewportWidth > 600 && !fullScreenStore.fullScreenSet) ? 0 : 1); });
    const websiteMenuTransition = computed(() => { return ("navMenu-transition_" + String(websiteMenuMode.value + 1)); });
    const showWebpageCoverForMenu = computed(() => { return (!noMenuOpen.value && websiteMenuMode.value == 1); });

    const showSharePopupImmediate = computed(() => {
        const data = (router.currentRoute.value.query.qrdata ?? null);
        return (fullyMounted.value && data != null && typeof data === "string");
    });

    const wakeLockIcon = computed(() => {
        const active = wakeLock.isActive.value;
        const fresh = wakeLockChangeFresh.value;
        return (wakeLock.isSupported.value ? (((active && fresh) || (!active && !fresh)) ? 'fa-lock' : 'fa-unlock') : 'fa-ban');
    });
    const wakeLockTitle = computed(() => {
        if(!wakeLock.isSupported.value) {
            return "Feature Unavailable.";
        } else if(wakeLock.isActive.value) {
            return "Screen Wake Lock Set! Click Here To Release It.";
        } else {
            return "Screen Wake Lock Released. Click Here To Set It.";
        }
    });
    const wakeLockStatement = computed(() => {
        if(!wakeLock.isSupported.value) {
            return "Feature Unavailable.";
        } else if(wakeLock.isActive.value) {
            return (wakeLockChangeFresh.value ? "Wake Lock Set!" : "Release Screen Wake Lock");
        } else {
            return (wakeLockChangeFresh.value ? "Wake Lock Released!" : "Set Screen Wake Lock");
        }
    });

    // This hides the screen overflow if a website menu is open and it uses it's second mode.
    watch(showWebpageCoverForMenu, (newValue) => {
        styleStore.setHideOverflowArray(HideOverflow.WEBSITE_MENU, newValue);
    });

    // This is used to track if the wake lock was freshly changed or not.
    watch(wakeLock.isActive, () => {
        if(wakeLockTimeout != null) { clearTimeout(wakeLockTimeout); }
        wakeLockChangeFresh.value = true;
        wakeLockTimeout = setTimeout(() => { wakeLockChangeFresh.value = false; }, 3000);
    });

    // This sets certain variables for the website menu and share popup when their core values change.
    watch(showSharePopupImmediate, (newValue) => { onSharePopupImmediateChange(newValue); });
    watch(menuOpen, (newValue, oldValue) => { onMenuOpenChange(oldValue); });

    /**
     * -----------------------------------------------------------------------
     * These functions mount the website's stores and primary event listeners.
     * -----------------------------------------------------------------------
     */

    /** This function mounts the website data store. */
    async function mountStore() {
        if(mounted.value != 0) { return; }
        mounted.value = 1;
        await nextTick();

        window.history.scrollRestoration = "manual";
        saveAsSupported.value = (Boolean(window.isSecureContext) && typeof window.showSaveFilePicker === 'function');
        parsedUserAgent.value = (("userAgent" in navigator) ? Bowser.parse(navigator.userAgent) : null);

        const osName = (Boolean(parsedUserAgent.value) ? parsedUserAgent.value.os.name : undefined);
        onAppleOS.value = (osName === "macOS" || osName === "iOS");

        mounted.value = 1.25;
        shareSupported.value = (Boolean(navigator) && hasVariable(navigator, 'canShare') && hasVariable(navigator, 'share'));
        copySupported.value = (Boolean(navigator) && hasVariable(navigator, 'clipboard'));

        if(copySupported.value) {
            copyTextSupported.value = hasVariable(navigator, 'clipboard.writeText');
            const advancedCopySupported = (hasVariable(navigator, 'clipboard.write') && Boolean(ClipboardItem));

            if(advancedCopySupported) {
                copyImageSupported.value = ClipboardItem.supports("image/png");
                copySvgSupported.value = ClipboardItem.supports("image/svg+xml");
            }
        }

        await styleStore.mountStyleStore();
        mounted.value = 1.5;

        scrollStore.mountScrollStore();
        documentStore.mountDocumentStore();
        scriptsStore.mountScriptsStore();
        await audioStore.mountAudioStore();

        mounted.value = 1.75;
        setMainAbortController(true);
        const signal = controller.signal;

        touchEndSupported.value = (('ontouchend' in window) && Boolean(window.TouchEvent));
        pointerEventsSupported.value = (Boolean(window.PointerEvent) && ('onpointerdown' in window));

        onWebResize();
        window.addEventListener("animation-resize", () => { onWebResize(); }, { signal });
        window.addEventListener("unhandledrejection", (event) => { onUnhandledRejection(event); }, { signal });
        window.addEventListener("keydown", (event) => { onKeyDown(event); }, { signal, capture: true });
        window.addEventListener("keydown", (event) => { preventRepeatedEnterClick(event); }, { signal, capture: true });

        window.addEventListener("click", (event) => { onDocumentBodyClick(event); }, { signal });
        window.addEventListener("touchend", (event) => { onTouchEnd(event); }, { signal, capture: true });
        window.addEventListener("pointerdown", (event) => { onPointerDown(event); }, { signal, capture: true });
        document.addEventListener("fullscreenchange", () => { onFullScreenModeChange(); }, { signal });

        // This sets the website stores as mounted and ready for use.
        mounted.value = 2;
    }

    /** This function unmounts the website data store. */
    async function unmountStore() {
        try {
            if(mounted.value == 0) { return; }
            if(mounted.value >= 1) { await waitForBoolean(() => { return (mounted.value >= 2); }, 15, 7000); }
            await sleep(5);

            styleStore.unmountStyleStore();
            scrollStore.unmountScrollStore();
            audioStore.unmountAudioStore();
            documentStore.unmountDocumentStore();

            setMainAbortController(false);
            mounted.value = 0;
        } catch(e) {
            console.error(e);
        }
    }

    /**
     * This function sets the main abort controller used by the webpage.
     * @param {Boolean} status The new status of the abort controller.
     */
    function setMainAbortController(status) {
        if(!import.meta.client || !window) { return; }
        if(controller != null) { controller.abort(); }
        controller = (status ? new AbortController() : null);
    }

    /**
     * ------------------------------------------------------------------------
     * These are the functions called by the website's primary event listeners.
     * ------------------------------------------------------------------------
     */

    /** This sets the size of crucial components within the website. */
    function onWebResize() {
        scriptsStore.closeLineOptions();
        documentStore.setContextMenuPageNumber(0);
    }

    /** This function runs when the "fullscreenchange" event is fired. */
    function onFullScreenModeChange() {
        fullScreenStore.setFullScreenStatus();
        scrollStore.onScrollStoreFullScreenChange();
        documentStore.setCurrentObservedPage(1);

        // Closes the open website menu if the full screen status was changed by an unexpected event.
        if(!documentStore.fsStateChanging && !scriptsStore.fsStateChanging && !fullScreenStore.fsChanging) {
            sleep(25).then(() => { closeNavMenu(); });
        }
    }

    /**
     * This function handles closing the navigation menu and playing the click sound on a click.
     * @param {PointerEvent} event The click event.
     */
    function onDocumentBodyClick(event = null) {
        if(!event || !event.target) { return; }
        audioStore.confirmClickSound(event);

        if(websiteMenuMode.value == 0) {
            checkNavigationElement(event.target).then((result) => { if(!result) { closeNavMenu(); }});
        }
    }

    /**
     * This function returns whether an element is in any navigation menu or webpage cover within the website.
     * @param {HTMLElement} element The element.
     */
    async function checkNavigationElement(element = null) {
        try {
            await nextTick();
            if(nullifyBodyClick.value) {
                nullifyBodyClick.value = false;
                return true;
            }

            if(element == null) { return false; }
            if(element.classList.contains("webpage-cover")) { return true; }

            // A list of website menu elements where the menu should not close when normally clicked.
            const WEBSITE_MENU_ELEMENTS = [
                document.getElementById("mohit-navBar"),
                getWebsiteMenuElement("current"),
                getWebsiteMenuElement("previous"),
            ];

            for(let i = 0; i < WEBSITE_MENU_ELEMENTS.length; i++) {
                const webMenu = WEBSITE_MENU_ELEMENTS[i];
                if(webMenu && (webMenu === element || webMenu.contains(element))) { return true; }
            }
        } catch(e) {}

        // Returns false if element was not found in any menu.
        return false;
    }

    /** This function handles unhandled rejections. */
    function onUnhandledRejection(event) {
        if(event.reason?.name === "AbortException") { event.preventDefault(); }
    }

    /**
     * This function runs when a touch end event fires and confirms that touch end events exist.
     * @param {TouchEvent} event The event fired by the event listener.
     */
    function onTouchEnd(event = null) {
        if(!event || !event.isTrusted || !(event instanceof TouchEvent)) { return; }
        touchEndSupported.value = true;
    }

    /**
     * This function runs when a pointer event fires and confirms that pointer events exist.
     * @param {PointerEvent} event The event fired by the event listener.
     */
    function onPointerDown(event = null) {
        if(!event || !event.isTrusted || !(event instanceof PointerEvent)) { return; }
        pointerEventsSupported.value = true;
    }

    /**
     * -------------------------------------------------------------------------------------------
     * These functions help give functionality to many of the website's "keydown" event listeners.
     * -------------------------------------------------------------------------------------------
     */

    /**
     * This function takes in an event to check if an action presses the proper "ctrl" or "meta" key.
     * @param {KeyboardEvent | PointerEvent} event The event to read.
     * @param {Boolean} allowFalsePositives If true, this function returns true if either the meta key or ctrl key is pressed.
     */
    function checkActionCtrlOrMeta(event = null, allowFalsePositives = false) {
        try {
            if(!event || !(Boolean(event.ctrlKey) || Boolean(event.metaKey))) { return false; }
            if(allowFalsePositives) { return (Boolean(event.ctrlKey) || Boolean(event.metaKey)); }
            return (onAppleOS.value ? event.metaKey : event.ctrlKey);
        } catch(e) {
            if(import.meta.dev) { console.error(e); }
            return false;
        }
    }

    /**
     * This function checks if the menu keybind was triggered.
     * @param {KeyboardEvent} event The Keyboard event.
     */
    function checkMenuKeybind(event = null) {
        if(!event || !event.key || !Boolean(event.key.toLowerCase) || event.repeat) { return false; }
        return ((event.key.toLowerCase() === "m") && (checkActionCtrlOrMeta(event) || event.altKey));
    }

    /**
     * This function runs whenever the user hits a key.
     * @param {KeyboardEvent} event The event given by the listener.
     */
    function onKeyDown(event) {
        audioStore.onKeydownForAudio(event);
        if(!event || !event.key || event.repeat) { return; }
        const key = event.key.toLowerCase();

        // When the "M" Key is pressed with a special key, a website menu should open.
        if(checkMenuKeybind(event) && !showSharePopupImmediate.value) {
            const fullScreenSet = fullScreenStore.fullScreenSet;
            var menuToSet = NAVIGATION_MENU;

            if(fullScreenSet && documentStore.onDocumentRoute) {
                menuToSet = DOCUMENT_MENU;
            } else if(fullScreenSet && scriptsStore.onScriptRoute) {
                menuToSet = SCRIPTS_MENU;
            }

            setMenuOpen(menuToSet, true);
            triggerClickSound();
        }

        if(checkActionCtrlOrMeta(event) && event.altKey) {
            if(key === "w") {
                toggleWakeLock();
                triggerClickSound();
            } else if(key === "q") {
                setQRCodePopup("toggle");
                triggerClickSound();
            }
        } else if(event.altKey) {
            if(key === "q") {
                setQRCodePopup("toggle");
                triggerClickSound();
            } else if(key === "w") {
                toggleWakeLock();
                triggerClickSound();
            }
        } else if(key === "escape") {
            triggerClickSound();
            event.preventDefault();

            if(fullScreenStore.fullScreenSet) {
                fullScreenStore.exitFullScreen();
            } else if(showSharePopup.value) {
                if(!sharePopupClosing.value) { setQRCodePopup("quit"); }
            } else {
                setMenuOpen(NAVIGATION_MENU, true);
            }
        }
    }

    /**
     * This function runs whenever the user hits the enter key to prevent the default action of a held down enter key.
     * @param {KeyboardEvent} event The event given by the listener.
     */
    function preventRepeatedEnterClick(event = null) {
        if(!PREVENT_REPEATED_ENTER_CLICKS || !event || !event.key) { return; }
        if(event.key.toLowerCase() === "enter" && Boolean(event.repeat)) { event.preventDefault(); }
    }

    /**
     * ---------------------------------------------------------------------------------------------------------------------------
     * These functions are used to control many of the website's main components like its main menus, wake lock, share popup, etc.
     * ---------------------------------------------------------------------------------------------------------------------------
     */

    /**
     * This function lets another function wait for the website to mount its main functionality before performing its tasks.
     * @param {Number} timeout The amount of time in milliseconds to wait before throwing out a timeout error.
     */
    async function waitForFullyMounted(timeout = 7000) {
        await waitForBoolean(() => { return fullyMounted.value; }, 25, timeout);
    }

    /**
     * This function gets the HTML Element representing the current website menu open.
     * @param {"current" | "previous"} mode The website menu to obtain.
     */
    function getWebsiteMenuElement(mode = "current") {
        const menuIndex = ((mode === "current") ? menuOpen.value : ((mode === "previous") ? previousMenuOpen.value : NO_MENU));
        const websiteMenuCatalogIndex = WEBSITE_MENUS.findIndex((item) => { return (item.num === menuIndex); });
        return ((websiteMenuCatalogIndex == -1) ? null : document.getElementById(WEBSITE_MENUS[websiteMenuCatalogIndex].id));
    }

    /**
     * This function sets the status of whether a website menu is open or not.
     * @param {Number} index The index of what menu should be open.
     * @param {Boolean} toggle If true AND the menu to be opened is already open, this function wil then close the menu.
     */
    function setMenuOpen(index = NO_MENU, toggle = false) {
        const setMenuClosed = (!import.meta.client || scrollStore.isAutoScrolling || documentStore.checkDocNotLoaded() || showSharePopupImmediate.value);
        menuOpen.value = ((setMenuClosed || (toggle && menuOpen.value == index)) ? NO_MENU : index);
        if(menuOpen.value == NAVIGATION_MENU) { audioStore.setVolumeWidget(false); }
    }

    /**
     * This function runs when the "menuOpen" number changes.
     * @param {Number} oldValue The menu open before its new status.
     */
    function onMenuOpenChange(oldValue = NO_MENU) {
        if(webMenuTimeout != null) { clearTimeout(webMenuTimeout); }
        previousMenuOpen.value = oldValue;
        menuChangeFresh.value = true;

        webMenuTimeout = setTimeout(() => {
            menuChangeFresh.value = false;
            webMenuTimeout = null;
        }, 505);
    }

    /** This function closes any open Navigation Menu. */
    function closeNavMenu() { setMenuOpen(NO_MENU, false); }

    /** This function bypasses the "onDocumentBodyClick" function that closes any Navigation Menu if an element outside the menus are clicked. */
    function bypassBodyClick() { nullifyBodyClick.value = true; }

    /**
     * This function sets a new status for the QR Code Popup.
     * @param {String} qrdata The URL or mode to pass into the QR Code Popup.
     */
    function setQRCodePopup(qrdata = "") {
        if(qrdata === "quit" || qrdata === "") {
            const route = router.currentRoute.value;
            router.push({ path: route.path, hash: route.hash, query: { ...route.query, qrdata: undefined }});
        } else if(qrdata === "toggle") {
            setQRCodePopup(showSharePopupImmediate.value ? "quit" : "main");
        } else {
            const route = router.currentRoute.value;
            router.push({ path: route.path, hash: route.hash, query: { ...route.query, qrdata }});
        }
    }

    /** This function opens the QR Code popup. */
    function openQRCodePopup() { setQRCodePopup('main'); }

    /**
     * This function runs when the "showSharePopupImmediate" boolean changes.
     * @param {Boolean} newValue The new value of the reference boolean.
     */
    function onSharePopupImmediateChange(newValue = false) {
        if(sharePopupClosingTimeout != null) { clearTimeout(sharePopupClosingTimeout); }
        if(sharePopupOpeningTimeout != null) { clearTimeout(sharePopupOpeningTimeout); }

        if(newValue) {
            showSharePopup.value = true;
            sharePopupClosing.value = false;
            sharePopupOpening.value = true;

            sharePopupOpeningTimeout = setTimeout(() => {
                sharePopupOpening.value = false;
                sharePopupOpeningTimeout = null;
            }, 605);
        } else {
            sharePopupClosing.value = true;
            sharePopupOpening.value = false;

            sharePopupClosingTimeout = setTimeout(() => {
                showSharePopup.value = false;
                sharePopupClosing.value = false;
                sharePopupClosingTimeout = null;
            }, 505);
        }
    }

    /**
     * This function triggers the browser to share text To The User.
     * @param {String} link The text to share.
     */
    async function shareText(text = PERSONAL_WEBSITE_LINK) {
        if(!shareSupported.value) { return; }
        await navigator.share({ text: ("Sharing Link From " + PERSONAL_WEBSITE_LINK + "\n" + text), title: "Sharing Text..." });
    }

    /**
     * This function triggers the browser to share a link.
     * @param {String} link The link to share.
     */
    async function shareLink(link = PERSONAL_WEBSITE_LINK) {
        if(!shareSupported.value) { return; }
        await navigator.share({ url: link, text: ("Sharing Link From " + PERSONAL_WEBSITE_LINK), title: "Sharing Link..." });
    }

    /**
     * This function triggers the browser to share a file
     * @param {File} file The file to share.
     */
    async function shareFile(file) {
        if(!shareSupported.value) { return; }
        await navigator.share({ files: [file], text: ("Sharing File From " + PERSONAL_WEBSITE_LINK), title: "Sharing File..." });
    }

    /** This function toggles the wake lock for the website. */
    async function toggleWakeLock() {
        if(!wakeLock.isSupported.value || wakeLockChanging.value) { return; }
        wakeLockChanging.value = true;

        try {
            if(wakeLock.isActive.value) {
                await wakeLock.release();
            } else {
                await wakeLock.request("screen");
            } 
        } catch(e) {
            console.error(e);
        } finally {
            wakeLockChanging.value = false;
        }
    }

    /**
     * This function is ran when the user clicks on a button that can set the screen wake lock.
     * @param {PointerEvent} event The event from clicking the button.
     */
    async function onWakeLockButtonClick(event = null) {
        try {
            const routePath = router.currentRoute.value.path;
            const properEvent = (event && checkActionCtrlOrMeta(event, false) && event.type === "click");

            if(properEvent && routePath !== "/wakelock" && routePath !== "/wakelock/") {
                await router.push("/wakelock/");
            } else {
                await toggleWakeLock();
            }
        } catch(e) {
            if(import.meta.dev) { console.error(e); }
        }
    }

    return { mounted, fullyMounted, websiteMenuMode, websiteMenuTransition, showWebpageCoverForMenu, navFooterPresent,
        disableWebCoverEvents, parsedUserAgent, onAppleOS, copySupported, copyTextSupported, copyImageSupported,
        copySvgSupported, saveAsSupported, shareSupported, touchEndSupported, pointerEventsSupported, menuOpen, noMenuOpen,
        navMenuOpen, compassMenuOpen, documentMenuOpen, scriptsMenuOpen, resumeMenuOpen, documentMetadataMenuOpen, menuChangeFresh,
        sharePopupToMenu, showSharePopup, showSharePopupImmediate, sharePopupClosing, sharePopupOpening, webFooter, webFooterVisibility,
        wakeLock, wakeLockIcon, wakeLockStatement, wakeLockTitle, wakeLockChangeFresh, compassMenuMounted, compassMenuAvailable,
        setMenuOpen, closeNavMenu, toggleWakeLock, onWakeLockButtonClick, checkMenuKeybind, setQRCodePopup, openQRCodePopup,
        bypassBodyClick, checkActionCtrlOrMeta, shareText, shareLink, shareFile, mountStore, unmountStore, waitForFullyMounted
    }
});