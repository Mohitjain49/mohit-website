const DYNAMIC_ZOOM_ON_ANY = false; // Default Value should be the boolean "false".
const ZOOM_FACTOR_HEIGHT = 450; // Default Value should be the boolean "450".
const SMALL_VIEWPORT_ZOOM_FACTOR = 0.70; // Default Value should be "0.70".
const LONG_DEV_TRANSITIONS = false; // Default Value should be the boolean "false".

/** This store manages everything related to dynamically changing the styles of the website with JavaScript. */
export const useStyleStore = defineStore("style-store", () => {
    const ZOOM_CSS_PROPERTY = "--webpage-zoom-factor";
    const TRUE_DEVICE_PIXEL_RATIO_CSS_PROPERTY = "--recorded-dvr";
    const TRUE_100VH_CSS_PROPERTY = "--true-100vh";
    const TRUE_100VW_CSS_PROPERTY = "--true-100vw";
    const CSS_TO_WINDOW_HEIGHT_RATIO_CSS_PROPERTY = "--mohit-css-to-window-height-ratio";
    const CSS_TO_WINDOW_WIDTH_RATIO_CSS_PROPERTY = "--mohit-css-to-window-width-ratio";

    const CSS_LAYOUT_ID = "invisible-css-layout";
    const TOUCH_SCREEN_CLASS = "mohit-touchScreen";
    const BREAKPOINTS_JS_CLASS = "js__breakpoints__active";

    const webData = useWebsiteDataStore();
    const fullScreenStore = useFullScreenStore();
    const { fullScreenSet } = storeToRefs(fullScreenStore);

    const viewportWidth = shallowRef(Number.MAX_SAFE_INTEGER);
    const viewportHeight = shallowRef(Number.MAX_SAFE_INTEGER);
    const scrollHeight = shallowRef(Number.MAX_SAFE_INTEGER);
    const scrollWidth = shallowRef(Number.MAX_SAFE_INTEGER);
    const recordedDevicePixelRatio = shallowRef(1);
    
    /** @type {import('vue').ShallowRef<OrientationType>} This is the recorded orientation type of the website. */
    const recordedOrientation = shallowRef("");

    /** @type {import('vue').ShallowRef<HTMLElement>} This is the recorded CSS Layout Element used for viewport calculations. */
    const layoutElement = shallowRef(null);

    const cssViewportWidth = shallowRef(Number.MAX_SAFE_INTEGER);
    const cssViewportHeight = shallowRef(Number.MAX_SAFE_INTEGER);
    const cssToWindowWidthRatio = shallowRef(1.0);
    const cssToWindowHeightRatio = shallowRef(1.0);

    /** @type {import('vue').ShallowRef<Element>} This is the element the user's mouse is ove at any given time. */
    const mouseElement = shallowRef(null);
    const mouseX = shallowRef(0);
    const mouseY = shallowRef(0);

    var windowSizeAnimationFrame = null;
    var breakpointsAnimationFrame = null;

    /** @type {MutationObserver} This observer is designed to read any changes that occur to the document element's CSS Variables. */
    var documentHeadObserver = null;

    /** @type {MutationObserver} This observer is designed to read any changes that occur to the element that records the website's true CSS viewport dimensions. */
    var cssLayoutElementObserver = null;

    /** @type {AbortController} This abort controller is designed to properly disable the touch screen media event listeners. */
    var touchScreenAbortController = null;

    /** @type {AbortController} This abort controller is designed to properly disable the dynamic zoom factor's event listeners. */
    var zoomFactorAbortController = null;
    var zoomFactorRafId = null

    /** @type {AbortController} This abort controller is designed to properly disable the dynamic breakpoints' event listeners. */
    var breakpointsAbortController = null;

    /** @type {AbortController} This abort controller is designed to properly disable the viewport variables' event listeners. */
    var trueViewportVariablesController = null;

    /** @type {AbortController} This abort controller is designed to properly disable the mouse position event listeners. */
    var mousePositionController = null;

    const mounted = ref(false);
    const mounting = ref(false);

    const onTouchScreen = ref(false);
    const zoomFactor = ref(1.0);
    const viewportRafRanOnce = ref(false);

    const zoomCssSupported = ref(false);
    const onMobileDevice = ref(false);

    const viewportRafEnabled = shallowRef(false);
    const touchScreenWatcherEnabled = shallowRef(false);
    const dynamicZoomFactorEnabled = shallowRef(false);
    const breakpointsEnabled = ref(false);
    const cssLayoutObserverEnabled = ref(false);
    const trueViewportVariablesEnabled = ref(false);
    const mousePositionRecorderEnabled = ref(false);

    const hideOverflowArray = ref(Array.from({ length: HideOverflow.LENGTH }, () => { return false; }));
    const hideCursorArray = ref(Array.from({ length: HideCursor.LENGTH }, () => { return false; }));
    const disableUserSelectArray = ref(Array.from({ length: DisableUserSelect.LENGTH }, () => { return false; }));

    const hideOverflow = computed(() => { return (-1 != hideOverflowArray.value.findIndex((item) => { return item; })); });
    const hideCursor = computed(() => { return (-1 != hideCursorArray.value.findIndex((item) => { return item; })); });
    const disableUserSelect = computed(() => { return (-1 != disableUserSelectArray.value.findIndex((item) => { return item; })); });

    // This watcher manages hiding or enabling the document overflow if a website component needs it.
    watch(hideOverflow, (newValue) => { setHideOverflowClass(newValue); });

    // This watcher manages hiding or showing the website cursor if a website component needs it.
    watch(hideCursor, (newValue) => { setHideCursorClass(newValue); });

    // This watcher manages disabling and enabling user select across the website if a component needs it.
    watch(disableUserSelect, (newValue) => { setDisableUserSelectClass(newValue); });
    watch(fullScreenSet, () => { setDisableUserSelectClass(disableUserSelect.value); });

    /**
     * ----------------------------------------------------------------------------------------------------------
     * These are the primary functions in this store used within the store and in external components and stores.
     * ----------------------------------------------------------------------------------------------------------
     */

    /** This function mounts the style store to ensure it is ready to use. */
    async function mountStyleStore() {
        await waitForStyleMounting(10000);
        if(mounted.value) { return; }

        mounting.value = true;
        await nextTick();
        zoomCssSupported.value = CSS.supports("zoom", "1");

        // This determines whether the user is using a phone to view this website or not.
        if(DYNAMIC_ZOOM_ON_ANY) {
            onMobileDevice.value = true;
        } else {
            const platformType = (Boolean(webData.parsedUserAgent) ? webData.parsedUserAgent.platform.type : undefined);
            onMobileDevice.value = (platformType === "mobile" || platformType === "tablet");
        }

        // This adds a class to the document element to enable long transitions in development if its flag is set.
        if(import.meta.dev && LONG_DEV_TRANSITIONS && validateClientMode()) {
            document.documentElement.classList.add("long-dev-transitions");
        }

        // This sets classes for the document element for hiding certain website behaviors.
        setHideOverflowClass(hideOverflow.value);
        setHideCursorClass(hideCursor.value);
        setDisableUserSelectClass(disableUserSelect.value);

        // This activates The touch screen watcher.
        setTouchScreenMediaWatcher(true);

        // This starts up the Viewport Raf, CSS Layout Element and its Observer, and Mouse Position Recorder.
        await enableCssLayoutObserver();
        await startViewportRaf();
        await enableMousePositionRecorder();

        // This starts up features that rely on the Viewport Raf.
        await Promise.all([
            ((zoomCssSupported.value && onMobileDevice.value) ? enableDynamicZoomFactor() : null),
            enableTrueViewportVariables(),
            enableBreakpoints()
        ]);

        // This sets the style store as mounted.
        mounting.value = false;
        mounted.value = true;
    }

    /** This function unmounts the style store. */
    async function unmountStyleStore() {
        await waitForStyleMounting(10000);
        if(!mounted.value) { return; }
        mounting.value = true;

        setTouchScreenMediaWatcher(false);
        stopViewportRaf();

        disableDynamicZoomFactor();
        disableCssLayoutObserver();
        disableTrueViewportVariables();
        disableBreakpoints();
        disableMousePositionRecorder();

        // Sets the store as unmounted.
        mounting.value = false;
        mounted.value = false;
    }

    /** This function returns whether the website is able to use client-only features like the DOM. */
    function validateClientMode() { return Boolean(import.meta.client && document && document.documentElement); }

    /**
     * This function lets another function wait for the store to complete a mounting or unmounting function before performing its tasks.
     * @param {Number} timeout The amount of time in milliseconds to wait before throwing out a timeout error.
     */
    async function waitForStyleMounting(timeout = 7000) {
        await waitForBoolean(() => { return !(mounting.value); }, 25, timeout);
    }

    /**
     * This function can be used by custom scrollbars to calculate a new "scrollTop" for their element when it moves their scrollbar thumb.
     * @param {Number} startY The starting Y value where the user held down their scrollbar.
     * @param {Number} scrollHeight The scroll height of the element that needs to be scrolled.
     * @param {Number} clientHeight The client height of the element that needs to be scrolled.
     * @param {Number} startScrollTop The starting "scrollTop" value of the element that needs to be scrolled.
     * @returns The value to set the element's "scrollTop" to.
     */
    function calculateNewScrollTop(startY = 0, scrollHeight = 0, clientHeight = 0, startScrollTop = 0) {
        const maxScroll = (scrollHeight - clientHeight);
        if(maxScroll <= 0) { return 0; }

        const thumbOffset = (mouseY.value - startY);
        const maxThumbTravel = ((clientHeight * maxScroll) / scrollHeight);

        const newValue = ((maxScroll * (thumbOffset / maxThumbTravel)) * cssToWindowHeightRatio.value);
        return roundNumber(clampNumber((newValue + startScrollTop), 0, maxScroll));
    }

    /**
     * This function can be used by custom scrollbars to calculate a new "scrollLeft" for their element when it moves their scrollbar thumb.
     * @param {Number} startX The starting Y value where the user held down their scrollbar.
     * @param {Number} scrollWidth The scroll width of the element that needs to be scrolled.
     * @param {Number} clientWidth The client width of the element that needs to be scrolled.
     * @param {Number} startScrollLeft The starting "scrollLeft" value of the element that needs to be scrolled.
     * @returns The value to set the element's "scrollLeft" to.
     */
    function calculateNewScrollLeft(startX = 0, scrollWidth = 0, clientWidth = 0, startScrollLeft = 0) {
        const maxScroll = (scrollWidth - clientWidth);
        if(maxScroll <= 0) { return 0; }

        const thumbOffset = (mouseX.value - startX);
        const maxThumbTravel = ((clientWidth * maxScroll) / scrollWidth);

        const newValue = ((maxScroll * (thumbOffset / maxThumbTravel)) * cssToWindowWidthRatio.value);
        return roundNumber(clampNumber((newValue + startScrollLeft), 0, maxScroll));
    }

    /**
     * -------------------------------------------------------------------------------------------------
     * These functions are responsible for setting certain styles that are universal across the website.
     * -------------------------------------------------------------------------------------------------
     */

    /**
     * This function sets whether or not a specific element needs the webpage overflow to be hidden.
     * @param {Number} index The specific field to set for the array.
     * @param {Boolean} status The status of whether or not to hide the webpage overflow.
     */
    function setHideOverflowArray(index = 0, status = false) {
        if(index < 0 || index >= hideOverflowArray.value.length) { return; }
        if(typeof status !== "boolean") { return; }
        hideOverflowArray.value[index] = status;
    }

    /**
     * This function sets whether or not a specific element needs the website cursor to be hidden.
     * @param {Number} index The specific field to set for the array.
     * @param {Boolean} status The status of whether or not to hide the website cursor.
     */
    function setHideCursorArray(index = 0, status = false) {
        if(index < 0 || index >= hideCursorArray.value.length) { return; }
        if(typeof status !== "boolean") { return; }
        hideCursorArray.value[index] = status;
    }

    /**
     * This function sets whether or not a specific element needs to disable user select.
     * @param {Number} index The specific field to set for the array.
     * @param {Boolean} status The status of whether or not to disable user select.
     */
    function setDisableUserSelectArray(index = 0, status = false) {
        if(index < 0 || index >= disableUserSelectArray.value.length) { return; }
        if(typeof status !== "boolean") { return; }
        disableUserSelectArray.value[index] = status;
    }

    /**
     * This function sets a class for the document element that hides the webpage overflow.
     * @param {Boolean} hide If true, it hides the overflow, else it enables it.
     */
    function setHideOverflowClass(hide = false) {
        if(!validateClientMode()) { return; }
        if(hide) {
            document.documentElement.classList.add('hide-overflow');
            document.body.classList.add('hide-overflow');
        } else {
            document.documentElement.classList.remove('hide-overflow');
            document.body.classList.remove('hide-overflow');
        }
    }

    /**
     * This function sets a class for the document element that hides the webpage cursor.
     * @param {Boolean} hide If true, it hides the cursor, else it enables it.
     */
    function setHideCursorClass(hide = false) {
        if(!validateClientMode()) { return; }
        if(hide) {
            document.documentElement.classList.add('hide-cursor');
        } else {
            document.documentElement.classList.remove('hide-cursor');
        }
    }

    /**
     * This function sets a class for the document body that disables the user from selecting text, images, etc.
     * @param {Boolean} hide If true, it disables user select, else it enables it.
     */
    function setDisableUserSelectClass(hide = false) {
        if(!validateClientMode()) { return; }
        if(hide) {
            window.getSelection()?.removeAllRanges();
            document.body.classList.add('disable-user-select');
            if(fullScreenSet.value) { fullScreenStore.element.classList.add('disable-user-select'); }
        } else {
            document.body.classList.remove('disable-user-select');
            if(fullScreenSet.value) { fullScreenStore.element.classList.remove('disable-user-select'); }
        }

        if(!fullScreenSet.value && fullScreenStore.oldElement != null) {
            fullScreenStore.oldElement.classList.remove('disable-user-select');
        }
    }

    /**
     * -------------------------------------------------------------------------------------
     * These functions listen and record on whether the user is using a touch screen or not.
     * -------------------------------------------------------------------------------------
     */

    /**
     * This function sets the touch screen media watcher to see if the user is on a touch screen or not.
     * @param {Boolean} status The new status for the touch screen watcher.
     */
    function setTouchScreenMediaWatcher(status = false) {
        if(!window || !validateClientMode()) { return; }
        if(touchScreenAbortController != null) { touchScreenAbortController.abort(); }

        if(status) {
            touchScreenAbortController = new AbortController();
            const signal = touchScreenAbortController.signal;
            const touchDeviceMedia = window.matchMedia('(pointer: coarse)');

            onTouchScreen.value = touchDeviceMedia.matches;
            onTouchScreenChange({ matches: onTouchScreen.value });

            touchDeviceMedia.addEventListener("change", (event) => { onTouchScreenChange(event); }, { signal });
            touchScreenWatcherEnabled.value = true;
        } else {
            touchScreenAbortController = null;
            onTouchScreenChange({ matches: false });
            touchScreenWatcherEnabled.value = false;
        }
    }

    /**
     * This function runs whenever the touch screen watcher detects a change.
     * @param {MediaQueryListEvent} event The event fired by the Touch Screen Change.
     */
    function onTouchScreenChange(event = null) {
        if(!event || !validateClientMode()) { return; }
        const newStatus = Boolean(event.matches);
        onTouchScreen.value = newStatus;
        
        if(newStatus) {
            document.documentElement.classList.add(TOUCH_SCREEN_CLASS);
        } else {
            document.documentElement.classList.remove(TOUCH_SCREEN_CLASS);
        }
    }

    /**
     * ------------------------------------------------------------------------------------------------------------------------
     * These functions manage a mutation observer that regenerates a specific element that records the CSS viewport dimensions.
     * ------------------------------------------------------------------------------------------------------------------------
     */

    /**
     * This function regenerates the CSS Layout Element should it be removed externally.
     * @param {Boolean} resetObserver If true, this function resets the observer after regenrating the CSS Layout Element.
     * @returns The actual generated element.
     */
    async function regenerateCssLayoutElement(resetObserver = true) {
        if(!validateClientMode()) { return null; }
        const cssLayoutElement = layoutElement.value;
        if(cssLayoutElement != null) { cssLayoutElement.remove(); }

        const newCssLayoutElement = document.createElement("div");
        newCssLayoutElement.id = CSS_LAYOUT_ID;

        newCssLayoutElement.style.setProperty("position", "fixed", "important");
        newCssLayoutElement.style.setProperty("top", "0px", "important");
        newCssLayoutElement.style.setProperty("left", "0px", "important");
        newCssLayoutElement.style.setProperty("width", "100%", "important");
        newCssLayoutElement.style.setProperty("height", "100%", "important");
        newCssLayoutElement.style.setProperty("background", "transparent", "important");
        newCssLayoutElement.style.setProperty("padding", "0px", "important");
        newCssLayoutElement.style.setProperty("margin", "0px", "important");
        newCssLayoutElement.style.setProperty("z-index", "-1", "important");

        document.body.appendChild(newCssLayoutElement);
        layoutElement.value = newCssLayoutElement;
        recordViewportDimensions();

        if(resetObserver) { await resetCssLayoutObserver(); }
        return newCssLayoutElement;
    }

    /** This function enables the mutation observer that observes changes to the CSS Layout Element. */
    async function enableCssLayoutObserver() {
        await nextTick();
        await sleep(10);

        if(cssLayoutObserverEnabled.value || !validateClientMode()) { return; }
        var cssLayoutElement = await regenerateCssLayoutElement(false);
        if(cssLayoutElement == null) { throw new Error("CSS Layout Element Does Not Exist."); }

        if(cssLayoutElementObserver != null) { cssLayoutElementObserver.disconnect(); }
        cssLayoutElementObserver = new MutationObserver(() => { regenerateCssLayoutElement(true); });

        const cssLayoutParentElement = cssLayoutElement.parentElement;
        cssLayoutElementObserver.observe(cssLayoutElement, { attributes: true, attributeOldValue: true, characterData: true, characterDataOldValue: true });
        cssLayoutElementObserver.observe(cssLayoutParentElement, { childList: true });
        cssLayoutObserverEnabled.value = true;
    }

    /** This function disables the mutation observer that observes changes to the CSS Layout Element. */
    function disableCssLayoutObserver() {
        if(!cssLayoutObserverEnabled.value) { return; }
        if(cssLayoutElementObserver != null) { cssLayoutElementObserver.disconnect(); }

        cssLayoutElementObserver = null;
        cssLayoutObserverEnabled.value = false;
    }

    /** This function runs the disable and then the enable function for the CSS Layout Observer element. */
    async function resetCssLayoutObserver() {
        disableCssLayoutObserver();
        await enableCssLayoutObserver();
    }

    /**
     * -----------------------------------------------------------------------------------------------------------
     * These functions manage an animation frame loop that records the JS and CSS viewport inner width and height.
     * -----------------------------------------------------------------------------------------------------------
     */

    /** This function records the viewports' inner width and inner height (its dimensions). */
    function recordViewportDimensions() {
        if(!window || !validateClientMode()) { return; }

        // This section calculates present parameters for the website.
        // This includes its viewport size, scroll size, device pixel ratio, and orientation type.
        const oldViewportWidth = viewportWidth.value;
        const oldViewportHeight = viewportHeight.value;
        const oldScrollHeight = scrollHeight.value;
        const oldScrollWidth = scrollWidth.value;
        const oldDevicePixelRatio = recordedDevicePixelRatio.value;
        const oldOrientationType = recordedOrientation.value

        viewportWidth.value = window.innerWidth;
        viewportHeight.value = window.innerHeight;
        recordedDevicePixelRatio.value = (window.devicePixelRatio || 1);
        recordedOrientation.value = (window.screen.orientation.type || "");

        if(fullScreenSet.value) {
            scrollHeight.value = (document.fullscreenElement?.scrollHeight ?? Number.MAX_SAFE_INTEGER);
            scrollWidth.value = (document.fullscreenElement?.scrollWidth ?? Number.MAX_SAFE_INTEGER);
        } else {
            scrollHeight.value = (document.documentElement.scrollHeight ?? Number.MAX_SAFE_INTEGER);
            scrollWidth.value = (document.documentElement.scrollWidth ?? Number.MAX_SAFE_INTEGER);
        }

        if((viewportWidth.value !== oldViewportWidth) || (viewportHeight.value !== oldViewportHeight)) {
            window.dispatchEvent(new CustomEvent("animation-resize", { cancelable: false, detail: { type: "resize" }}));
        }
        if(recordedDevicePixelRatio.value !== oldDevicePixelRatio) {
            window.dispatchEvent(new CustomEvent("animation-resize", { cancelable: false, detail: { type: "pixel-ratio" }}));
        }
        if(recordedOrientation.value !== oldOrientationType) {
            window.dispatchEvent(new CustomEvent("animation-resize", { cancelable: false, detail: { type: "orientation" }}));
        }
        if((scrollWidth.value !== oldScrollWidth) || (scrollHeight.value !== oldScrollHeight)) {
            window.dispatchEvent(new CustomEvent("scroll-animation-resize", { cancelable: false }));
        }

        // This section gets the CSS Layout Element so its dimensions can be recorded.
        var cssLayoutElement = layoutElement.value;
        var getNewCssViewport = (Boolean(cssLayoutElement) && Boolean(cssLayoutElement.isConnected));

        // This section calculates and records the CSS Viewport Dimensions for the website.
        const oldCssViewportWidth = cssViewportWidth.value;
        const oldCssViewportHeight = cssViewportHeight.value;

        if(getNewCssViewport) {
            cssViewportWidth.value = (cssLayoutElement.clientWidth + (viewportWidth.value - document.documentElement.clientWidth));
            cssViewportHeight.value = (cssLayoutElement.clientHeight + (viewportHeight.value - document.documentElement.clientHeight));
        } else {
            cssViewportWidth.value = viewportWidth.value;
            cssViewportHeight.value = viewportHeight.value;
        }

        cssToWindowWidthRatio.value = roundNumber((cssViewportWidth.value / viewportWidth.value), 4);
        cssToWindowHeightRatio.value = roundNumber((cssViewportHeight.value / viewportHeight.value), 4);
        if((cssViewportWidth.value !== oldCssViewportWidth) || (cssViewportHeight.value !== oldCssViewportHeight)) {
            window.dispatchEvent(new CustomEvent("animation-resize", { cancelable: false, detail: { type: "css-resize" }}));
        }

        // This fires the animation resize event the first time the dimensions are calculated.
        if(!viewportRafRanOnce.value) {
            viewportRafRanOnce.value = true;
            window.dispatchEvent(new CustomEvent("animation-resize", { cancelable: false, detail: { type: "init-resize" }}));
        }
    }

    /** This function records the viewport's dimensions and sets the animation frame loop. */
    function recordViewportDimensionsWithRaf() {
        recordViewportDimensions();
        windowSizeAnimationFrame = requestAnimationFrame(() => { recordViewportDimensionsWithRaf(); });
    }

    /** This function starts the animation frame loop that records the viewport's dimensions. */
    async function startViewportRaf() {
        if(viewportRafEnabled.value) { return; }
        if(windowSizeAnimationFrame != null) { cancelAnimationFrame(windowSizeAnimationFrame); }

        viewportRafEnabled.value = true;
        recordViewportDimensionsWithRaf();
        await waitForFirstViewportCalculation();
    }

    /** This function stops the animation frame loop that records the viewport's dimensions. */
    function stopViewportRaf() {
        if(!viewportRafEnabled.value) { return; }
        if(windowSizeAnimationFrame != null) { cancelAnimationFrame(windowSizeAnimationFrame); }

        windowSizeAnimationFrame = null;
        viewportRafEnabled.value = false;
        viewportRafRanOnce.value = false;
    }

    /** This function can be used to let the viewport run its first calculations before before doing other tasks. */
    async function waitForFirstViewportCalculation() {
        await waitForBoolean(() => { return viewportRafRanOnce.value; }, 25, 10000);
    }

    /**
     * ---------------------------------------------------------------------------
     * These functions manage setting a dyanmic Website Zoom Factor automatically.
     * ---------------------------------------------------------------------------
     */

    /** Based on the current viewport, this function sets a new zoom factor for the website. */
    function setDynamicZoomFactor() {
        if(!validateClientMode()) { return; }
        const properOrientationType = recordedOrientation.value.startsWith("landscape");
        const baseViewportHeight = (viewportHeight.value <= ZOOM_FACTOR_HEIGHT);
        const mobileDevice = (onMobileDevice.value || DYNAMIC_ZOOM_ON_ANY);

        const newZoomFactor = ((properOrientationType && baseViewportHeight && mobileDevice) ? SMALL_VIEWPORT_ZOOM_FACTOR : 1.0);
        if(newZoomFactor == zoomFactor.value) { return; }

        document.documentElement.style.setProperty(ZOOM_CSS_PROPERTY, newZoomFactor);
        zoomFactor.value = newZoomFactor;
    }

    /** This function sets the dynamic zoom factor specifically on an "animation-resize" event call. */
    function setDynamicZoomFactorOnResize() {
        if(zoomFactorRafId != null) { return; }
        zoomFactorRafId = requestAnimationFrame(() => {
            setDynamicZoomFactor();
            zoomFactorRafId = null;
        });
    }

    /** This function enables the event listeners for automatically setting the website's Dynamic Zoom Factor. */
    async function enableDynamicZoomFactor() {
        if(dynamicZoomFactorEnabled.value) { return; }
        if(zoomFactorAbortController != null) { zoomFactorAbortController.abort(); }
        zoomFactorAbortController = new AbortController();

        await nextTick();
        await sleep(10);
        if(!validateClientMode()) { return; }

        const signal = zoomFactorAbortController.signal;
        window.addEventListener("router-before-change", () => { setDynamicZoomFactor(); }, { signal });
        window.addEventListener("router-after-change", () => { setDynamicZoomFactor(); }, { signal });
        window.addEventListener("animation-resize", () => { setDynamicZoomFactorOnResize(); }, { signal });

        await sleep(50);
        setDynamicZoomFactor();
        dynamicZoomFactorEnabled.value = true;
    }

    /** This function disables the event listeners for automatically setting the website's Dynamic Zoom Factor. */
    function disableDynamicZoomFactor() {
        if(dynamicZoomFactorEnabled.value) { return; }
        if(zoomFactorAbortController != null) { zoomFactorAbortController.abort(); }
        if(zoomFactorRafId != null) { cancelAnimationFrame(zoomFactorRafId); }

        zoomFactorAbortController = null;
        zoomFactorRafId = null;

        if(validateClientMode()) { document.documentElement.style.setProperty(ZOOM_CSS_PROPERTY, 1.0); }
        zoomFactor.value = 1.0
        dynamicZoomFactorEnabled.value = false;
    }

    /** This function runs both the disable and enable function for the dynamic zoom factor. */
    async function resetDynamicZoomFactor() {
        disableDynamicZoomFactor();
        await enableDynamicZoomFactor();
    }

    /**
     * ----------------------------------------------------------------------------------
     * These functions are specifically made for setting the true viewport CSS variables.
     * ----------------------------------------------------------------------------------
     */

    /** This function enables the "true viewport" variables for the CSS to use. */
    async function enableTrueViewportVariables() {
        if(trueViewportVariablesEnabled.value) { return; }
        await setTrueViewportVariablesEventListener();
        trueViewportVariablesEnabled.value = true;
    }

    /** This function disables the website's dynamic breakpoints. */
    function disableTrueViewportVariables() {
        if(!trueViewportVariablesEnabled.value) { return; }
        if(trueViewportVariablesController != null) { trueViewportVariablesController.abort(); }

        trueViewportVariablesController = null;
        unsetTrueViewportVariables();
        trueViewportVariablesEnabled.value = false;
    }

    /** This function runs the disableTrueViewportVariables and then the enableTrueViewportVariables function. */
    async function resetTrueViewportVariables() {
        disableTrueViewportVariables();
        await enableTrueViewportVariables();
    }

    /** This function sets all the event listeners for the true viewport CSS variables so that they are set as the window changes. */
    async function setTrueViewportVariablesEventListener() {
        if(trueViewportVariablesController != null) { trueViewportVariablesController.abort(); }
        trueViewportVariablesController = new AbortController();

        await nextTick();
        await sleep(10);
        if(!validateClientMode()) { return; }

        const signal = trueViewportVariablesController.signal;
        window.addEventListener("animation-resize", () => { setTrueViewportVariables(); }, { signal });
        window.addEventListener("router-before-change", () => { setTrueViewportVariables(); }, { signal });
        window.addEventListener("router-after-change", () => { setTrueViewportVariables(); }, { signal });

        await sleep(50);
        setTrueViewportVariables();
    }

    /** This function sets the true viewport CSS variables. */
    function setTrueViewportVariables() {
        if(!validateClientMode()) { return; }
        const documentElementStyle = document.documentElement.style;

        const vhNum = roundNumber(cssViewportHeight.value, 2);
        const vwNum = roundNumber(cssViewportWidth.value, 2);
        const dvrNum = roundNumber(recordedDevicePixelRatio.value, 2);

        documentElementStyle.setProperty(TRUE_100VH_CSS_PROPERTY, (String(vhNum) + "px"));
        documentElementStyle.setProperty(TRUE_100VW_CSS_PROPERTY, (String(vwNum) + "px"));
        documentElementStyle.setProperty(TRUE_DEVICE_PIXEL_RATIO_CSS_PROPERTY, String(dvrNum));
        documentElementStyle.setProperty(CSS_TO_WINDOW_HEIGHT_RATIO_CSS_PROPERTY, String(cssToWindowHeightRatio.value));
        documentElementStyle.setProperty(CSS_TO_WINDOW_WIDTH_RATIO_CSS_PROPERTY, String(cssToWindowWidthRatio.value));
    }

    /** This function unsets the true viewport CSS variables and reverts them back to the css viewport values. */
    function unsetTrueViewportVariables() {
        if(!validateClientMode()) { return; }
        const documentElementStyle = document.documentElement.style;

        documentElementStyle.setProperty(TRUE_100VH_CSS_PROPERTY, "100vh");
        documentElementStyle.setProperty(TRUE_100VW_CSS_PROPERTY, "100vw");
        documentElementStyle.setProperty(TRUE_DEVICE_PIXEL_RATIO_CSS_PROPERTY, "1");
        documentElementStyle.setProperty(CSS_TO_WINDOW_HEIGHT_RATIO_CSS_PROPERTY, "1");
        documentElementStyle.setProperty(CSS_TO_WINDOW_WIDTH_RATIO_CSS_PROPERTY, "1");
    }

    /**
     * ---------------------------------------------------------------------------------------
     * These functions are specifically made for properly recording the user's mouse position.
     * ---------------------------------------------------------------------------------------
     */

    /** This function enables the mouse position's recorder. */
    async function enableMousePositionRecorder() {
        if(mousePositionRecorderEnabled.value) { return; }
        if(mousePositionController != null) { mousePositionController.abort(); }
        mousePositionController = new AbortController();

        await nextTick();
        await sleep(10);
        if(!validateClientMode()) { return; }

        /** @type {AddEventListenerOptions} These are the options for each event listener in this group. */
        const eventListenerOptions = { signal: mousePositionController.signal, capture: true }

        window.addEventListener('click', (event) => { recordMousePosition(event); }, eventListenerOptions);
        window.addEventListener('contextmenu', (event) => { recordMousePosition(event); }, eventListenerOptions);
        window.addEventListener('pointermove', (event) => { recordMousePosition(event); }, eventListenerOptions);
        window.addEventListener('pointerdown', (event) => { recordMousePosition(event); }, eventListenerOptions);
        window.addEventListener('pointerup', (event) => { recordMousePosition(event); }, eventListenerOptions);
        window.addEventListener('dragover', (event) => { recordMousePosition(event); }, eventListenerOptions);
        window.addEventListener('dragstart', (event) => { recordMousePosition(event); }, eventListenerOptions);
        window.addEventListener('dragend', (event) => { recordMousePosition(event); }, eventListenerOptions);
        window.addEventListener('mousemove', (event) => { recordMousePosition(event); }, eventListenerOptions);
        window.addEventListener('mousedown', (event) => { recordMousePosition(event); }, eventListenerOptions);
        window.addEventListener('mouseup', (event) => { recordMousePosition(event); }, eventListenerOptions);
        window.addEventListener('touchmove', (event) => { recordMousePositionWithTouch(event); }, eventListenerOptions);
        window.addEventListener('touchstart', (event) => { recordMousePositionWithTouch(event); }, eventListenerOptions);
        window.addEventListener('touchend', (event) => { recordMousePositionWithTouch(event); }, eventListenerOptions);

        // This sets the mouse position recorder as enabled.
        mousePositionRecorderEnabled.value = true;
    }

    /** This function disables the mouse position's event listeners. */
    function disableMousePositionRecorder() {
        if(!mousePositionRecorderEnabled.value) { return; }
        if(mousePositionController != null) { mousePositionController.abort(); }
        mousePositionController = null;

        mouseElement.value = null;
        mouseX.value = 0;
        mouseY.value = 0;
        mousePositionRecorderEnabled.value = false;
    }

    /** This function runs the disableMousePositionRecorder and then the enableMousePositionRecorder function. */
    async function resetMousePositionRecorder() {
        disableMousePositionRecorder();
        await enableMousePositionRecorder();
    }

    /**
     * This function records the mouse's current position.
     * @param {PointerEvent} event The new position of the mouse.
     */
    function recordMousePosition(event) {
        if(!event || typeof event.clientX !== 'number' || typeof event.clientY !== 'number') { return; }
        const newX = event.clientX;
        const newY = event.clientY;

        mouseX.value = newX;
        mouseY.value = newY;
        
        // Dispatches an event when the user's mouse has left the webpage.
        if(newX < 0 || newX > viewportWidth.value || newY < 0 || newY > viewportHeight.value) {
            window.dispatchEvent(new CustomEvent("mohit-mouse-leave", { cancelable: false }));
        }

        const newElement = event.target;
        mouseElement.value = ((newElement && newElement instanceof Element) ? newElement : null);
    }

    /**
     * This function records the mouse's current position with a touch event.
     * @param {TouchEvent} event The new position of the mouse.
     */
    function recordMousePositionWithTouch(event = null) {
        if(!event || !event.touches) { return; }
        const firstTouch = event.touches.item(0);
        recordMousePosition(firstTouch); // Calls the main record function as there are no apparent differences.

        // This event fires if there is more than one finger touching the screen.
        if(event.touches.length > 1) { window.dispatchEvent(new CustomEvent("mohit-multiple-touches", { cancelable: false })); }
    }

    /**
     * -----------------------------------------------------------------------------------------
     * These functions are specifically made for setting the dynamic breakpoints on the website.
     * -----------------------------------------------------------------------------------------
     */

    /** This function enables the website's dynamic breakpoints. */
    async function enableBreakpoints() {
        if(breakpointsEnabled.value) { return; }
        if(breakpointsAbortController != null) { breakpointsAbortController.abort(); }
        if(documentHeadObserver != null) { documentHeadObserver.disconnect(); }

        breakpointsAbortController = new AbortController();
        cancelCurrentBreakpointsAnimationFrame();

        await nextTick();
        await sleep(10);
        if(!validateClientMode()) { return; }

        const signal = breakpointsAbortController.signal;
        window.addEventListener("animation-resize", () => { setDynamicBreakpointsOneFrameMax(); }, { signal });
        window.addEventListener("router-before-change", () => { setDynamicBreakpointsOneFrameMax(); }, { signal });
        window.addEventListener("router-after-change", () => { setDynamicBreakpointsOneFrameMax(); }, { signal });

        documentHeadObserver = new MutationObserver(() => { setDynamicBreakpointsOneFrameMax(); });
        documentHeadObserver.observe(document.documentElement, { childList: true });

        await sleep(50);
        setDynamicBreakpointsOneFrameMax();
        document.documentElement.classList.add(BREAKPOINTS_JS_CLASS);
        breakpointsEnabled.value = true;
    }

    /** This function disables the website's dynamic breakpoints. */
    function disableBreakpoints() {
        if(!breakpointsEnabled.value) { return; }
        if(breakpointsAbortController != null) { breakpointsAbortController.abort(); }
        if(documentHeadObserver != null) { documentHeadObserver.disconnect(); }

        breakpointsAbortController = null;
        documentHeadObserver = null;

        cancelCurrentBreakpointsAnimationFrame();
        unsetDynamicBreakpoints();
        breakpointsEnabled.value = false;
    }

    /** This function runs the disableBreakpoints and then the enableBreakpoints function. */
    async function resetBreakpoints() {
        disableBreakpoints();
        await enableBreakpoints();
    }

    /** This function sets the website's dynamic breakpoints at most once every frame. */
    function setDynamicBreakpointsOneFrameMax() {
        if(breakpointsAnimationFrame != null) { return; }
        breakpointsAnimationFrame = requestAnimationFrame(() => {
            try { setDynamicBreakpoints(); } catch(e) {}
            breakpointsAnimationFrame = null;
        });
    }

    /** This function properly cancels the ongoing animation frame to set the dynamic breakpoints. */
    function cancelCurrentBreakpointsAnimationFrame() {
        if(breakpointsAnimationFrame != null) { cancelAnimationFrame(breakpointsAnimationFrame); }
        breakpointsAnimationFrame = null;
    }

    /** This function sets breakpoints on the website as attributes for the website's document element based on the window's dimensions. */
    function setDynamicBreakpoints() {
        if(!validateClientMode()) { return; }
        const htmlDocumentElement = document.documentElement;
        const htmlStyles = getComputedStyle(htmlDocumentElement);

        const lessEqualWidthVars = [-1];
        const greaterEqualWidthVars = [-1];
        const lessEqualHeightVars = [-1];
        const greaterEqualHeightVars = [-1];

        const breakpointViewportWidth = cssViewportWidth.value;
        const breakpointViewportHeight = cssViewportHeight.value;
        
        for(let i = 0; i < htmlStyles.length; i++) {
            const property = htmlStyles.item(i);
            if(property.startsWith("--less-equal-width-bp")) {
                lessEqualWidthVars.push(htmlStyles.getPropertyValue(property));
            } else if(property.startsWith("--greater-equal-width-bp")) {
                greaterEqualWidthVars.push(htmlStyles.getPropertyValue(property));
            } else if(property.startsWith("--less-equal-height-bp")) {
                lessEqualHeightVars.push(htmlStyles.getPropertyValue(property));
            } else if(property.startsWith("--greater-equal-height-bp")) {
                greaterEqualHeightVars.push(htmlStyles.getPropertyValue(property));
            }
        }

        // This sets the attributes to mimic the "max-width" media rule.
        for(let j = 1; j < lessEqualWidthVars.length; j++) {
            const dimensionNum = lessEqualWidthVars[j];
            const dimensionAttribute = ("less-equal-width-bp-" + String(dimensionNum));

            if(dimensionNum >= breakpointViewportWidth) {
                htmlDocumentElement.setAttribute(dimensionAttribute, "");
            } else {
                htmlDocumentElement.removeAttribute(dimensionAttribute);
            }
        }

        // This sets the attributes to mimic the "min-width" media rule.
        for(let j = 1; j < greaterEqualWidthVars.length; j++) {
            const dimensionNum = greaterEqualWidthVars[j];
            const dimensionAttribute = ("greater-equal-width-bp-" + String(dimensionNum));

            if(dimensionNum <= breakpointViewportWidth) {
                htmlDocumentElement.setAttribute(dimensionAttribute, "");
            } else {
                htmlDocumentElement.removeAttribute(dimensionAttribute);
            }
        }

        // This sets the attributes to mimic the "max-height" media rule.
        for(let j = 1; j < lessEqualHeightVars.length; j++) {
            const dimensionNum = lessEqualHeightVars[j];
            const dimensionAttribute = ("less-equal-height-bp-" + String(dimensionNum));

            if(dimensionNum >= breakpointViewportHeight) {
                htmlDocumentElement.setAttribute(dimensionAttribute, "");
            } else {
                htmlDocumentElement.removeAttribute(dimensionAttribute);
            }
        }

        // This sets the attributes to mimic the "min-height" media rule.
        for(let j = 1; j < greaterEqualHeightVars.length; j++) {
            const dimensionNum = greaterEqualHeightVars[j];
            const dimensionAttribute = ("greater-equal-height-bp-" + String(dimensionNum));

            if(dimensionNum <= breakpointViewportHeight) {
                htmlDocumentElement.setAttribute(dimensionAttribute, "");
            } else {
                htmlDocumentElement.removeAttribute(dimensionAttribute);
            }
        }
    }

    /** This function unsets any dynamic breakpoints as attributes on the website. */
    function unsetDynamicBreakpoints() {
        if(!validateClientMode()) { return; }
        cancelCurrentBreakpointsAnimationFrame();
        document.documentElement.classList.remove(BREAKPOINTS_JS_CLASS);

        const allDocumentElementAttrs = document.documentElement.attributes;
        const documentElementBpAttrs = [""];
        const BpAttrsPrefixes = ["less-equal-width-bp-", "greater-equal-width-bp-", "less-equal-height-bp-", "greater-equal-height-bp-"];

        for(let i = 0; i < allDocumentElementAttrs.length; i++) {
            const unparsedAttr = allDocumentElementAttrs.item(i).value;
            if(-1 == BpAttrsPrefixes.findIndex((item) => { return unparsedAttr.startsWith(item); })) { continue; }
            documentElementBpAttrs.push(documentElementBpAttrs);
        }
        for(let j = 1; j < documentElementBpAttrs.length; j++) {
            document.documentElement.removeAttribute(documentElementBpAttrs[j]);
        }
    }

    return { mounted, hideOverflow, hideCursor, disableUserSelect, zoomFactor, mouseX, mouseY, mouseElement, onTouchScreen,
        viewportRafRanOnce, breakpointsEnabled, trueViewportVariablesEnabled, touchScreenWatcherEnabled,
        mousePositionRecorderEnabled, viewportRafEnabled, cssLayoutObserverEnabled, viewportWidth, viewportHeight,
        recordedDevicePixelRatio, recordedOrientation, cssViewportWidth, cssViewportHeight, cssToWindowWidthRatio, cssToWindowHeightRatio, 
        mountStyleStore, unmountStyleStore, setHideOverflowArray, setHideCursorArray, setDisableUserSelectArray,
        enableTrueViewportVariables, disableTrueViewportVariables, resetTrueViewportVariables,
        enableDynamicZoomFactor, disableDynamicZoomFactor, resetDynamicZoomFactor,
        enableMousePositionRecorder, disableMousePositionRecorder, resetMousePositionRecorder, calculateNewScrollTop,
        enableCssLayoutObserver, disableCssLayoutObserver, resetCssLayoutObserver, calculateNewScrollLeft,
        enableBreakpoints, disableBreakpoints, resetBreakpoints, startViewportRaf, stopViewportRaf, waitForFirstViewportCalculation
    }
});