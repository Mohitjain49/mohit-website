import Lenis from "lenis";
import dayjs from "dayjs";

/**
 * This store manages general scrolling events on my website.
 * @see {@link https://www.npmjs.com/package/lenis | Lenis Documentation}
 * @see {@link https://easings.net/en | Easing Functions}
 */
export const useScrollStore = defineStore("scroll-store", () => {
    const AUTOSCROLL_DURATION_MINIMUM = 0.75;
    const AUTOSCROLL_DURATION_MAXIMUM = 3.00;
    const SLEEP_MS_BEFORE_SCROLL_CALL = 20;
    const LENIS_RESIZE_ONE_FRAME_MAX = true;

    const webData = useWebsiteDataStore();
    const scriptsStore = useScriptsStore();
    const documentStore = useDocumentStore();
    const styleStore = useStyleStore();

    const fullScreenSet = getFullScreenSet();
    const mounted = ref(false);
    const isScrolling = ref(false);

    const scrollProgress = ref({ show: false, pct: 0, duration: 0 });
    const lockScrollArray = ref(Array.from({ length: LockScroll.LENGTH }, () => { return false; }));

    /** This tracks keys that can trigger a scroll and sees if they are pressed down or not. */
    const scrollKeys = ref([
        { name: "ArrowUp", pressed: false },
        { name: "ArrowDown", pressed: false },
        { name: "ArrowLeft", pressed: false },
        { name: "ArrowRight", pressed: false },
        { name: "PageUp", pressed: false },
        { name: "PageDown", pressed: false },
        { name: "Home", pressed: false },
        { name: "End", pressed: false },
        { name: " ", pressed: false },
    ]);

    const lockScroll = computed(() => { return (-1 != lockScrollArray.value.findIndex((item) => { return item; })); });
    const isAutoScrolling = computed(() => { return scrollProgress.value.show; });
    const scrollKeyPressed = computed(() => { return (-1 != scrollKeys.value.findIndex((item) => { return item.pressed; })); });

    /** @type {Lenis} This contains the Lenis object for autoscrolling. */
    var lenis = null;
    var resizeLenisRafId = null;
    var fullScreenChangeTimeout = null;

    /** @type {AbortController} This manages aborting the event listeners for this store. */
    var eventsAbortController = null;

    /** @type {AbortController} This manages aborting the special scroll event listeners for this store. */
    var scrollEventAbortController = null;
    var isScrollingTimeout = null;

    /** @type {dayjs.Dayjs} This represents the start time when the scrollTo function was successfully called. */
    var scrollStartTime = null;
    var calculateScrollInterval = null;
    var cancelScrollTimeout = null;
    var hideScrollProgressTimeout = null;

    /** This function mounts the scroll store. */
    function mountScrollStore() {
        if(mounted.value) { return; }
        setEventsAbortController(true);
        setLenisInstance();

        const signal = eventsAbortController.signal;
        window.addEventListener("animation-resize", () => { resizeLenisInstance(); }, { signal });
        window.addEventListener("scroll-animation-resize", () => { resizeLenisInstance(); }, { signal });

        /** @type {AddEventListenerOptions} These are the options for each event listener in the scroll store. */
        const scrollEventListenerOptions = { signal, capture: true, passive: false }

        window.addEventListener("keydown", (event) => { trackScrollKey(event); }, scrollEventListenerOptions);
        window.addEventListener("keyup", (event) => { trackScrollKey(event); }, scrollEventListenerOptions);
        window.addEventListener("wheel", (event) => { preventScrollOnEvent(event); }, scrollEventListenerOptions);
        window.addEventListener("touchmove", (event) => { preventScrollOnEvent(event); }, scrollEventListenerOptions);

        // Marks the scroll store as mounted.
        mounted.value = true;
    }

    /** This function unmounts the scroll store. */
    function unmountScrollStore() {
        if(!mounted.value) { return; }
        cancelCurrentLenisResizeRaf();
        setEventsAbortController(false);

        cancelAutoscroll();
        if(fullScreenChangeTimeout != null) { clearTimeout(fullScreenChangeTimeout); }
        if(lenis != null) { lenis.destroy(); }

        lenis = null;
        mounted.value = false;
    }

    /** This function sets the lenis instance based on the full screen status. */
    function setLenisInstance() {
        fullScreenChangeTimeout = null;
        if(!import.meta.client) { return; }
        if(scrollEventAbortController != null) { scrollEventAbortController.abort(); }

        scrollEventAbortController = new AbortController();
        const newWrapper = (fullScreenSet.value ? document.fullscreenElement : window);
        if(!Boolean(newWrapper)) { return; }

        cancelCurrentLenisResizeRaf();
        cancelAutoscroll();
        if(lenis != null) { lenis.destroy(); }

        lenis = new Lenis({ wrapper: newWrapper, autoRaf: true,
            smoothWheel: false, smoothKeyboard: false, allowNestedScroll: true, autoResize: false,
            easing: (x) => { return easeOutQuart(x); }
        });

        lenis.resize();
        lenis.on("scroll", () => { setScrollingStatus(lenis.isScrolling); });
        newWrapper.addEventListener("scroll", () => { onLenisScroll("default"); }, { signal: scrollEventAbortController.signal });
    }

    /** This function cancels the current Lenis Resize Raf. */
    function cancelCurrentLenisResizeRaf() {
        if(resizeLenisRafId != null) { cancelAnimationFrame(resizeLenisRafId); }
        resizeLenisRafId = null;
    }

    /**
     * This function sets the new status of the events abort controller.
     * @param {Boolean} status The new status.
     */
    function setEventsAbortController(status = true) {
        if(eventsAbortController != null) { eventsAbortController.abort(); }
        if(scrollEventAbortController != null) { scrollEventAbortController.abort(); }

        if(status) {
            eventsAbortController = new AbortController();
            scrollEventAbortController = new AbortController();
        } else {
            eventsAbortController = null;
            scrollEventAbortController = null;
        }
    }

    /**
     * This function lets another function wait for the Scroll Store to mount before performing its tasks.
     * @param {Number} timeout The amount of time in milliseconds to wait before throwing out a timeout error.
     */
    async function waitForMounted(timeout = 10000) {
        await waitForBoolean(() => { return (lenis && mounted.value); }, 50, timeout);
    }

    /**
     * This function sets whether or not a specific element needs to lock scroll actions.
     * @param {Number} index The specific field to set for the array.
     * @param {Boolean} status The status of whether or not to lock scroll actions.
     */
    function setScrollLockArray(index = 0, status = false) {
        if(index < 0 || index >= lockScrollArray.value.length) { return; }
        if(typeof status !== "boolean") { return; }
        lockScrollArray.value[index] = status;
    }

    /**
     * ----------------------------------------------------------------------------------------------
     * These functions are ran when certain event listeners manage by the scroll store are triggered.
     * ----------------------------------------------------------------------------------------------
     */

    /**
     * This function runs everytime a lenis instance detects a scroll.
     * @param {"default" | "no-scroll"} customEventType The event type
     */
    function onLenisScroll(customEventType = "default") {
        if(webData.websiteMenuMode == 0 || customEventType === "no-scroll") { webData.closeNavMenu(); }
        scriptsStore.closeLineOptions();
        documentStore.setContextMenuPageNumber(0);
        setScrollingStatus(lenis.isScrolling);
    }

    /** This function runs for the scroll store when the full screen status is changed for the website. */
    function onScrollStoreFullScreenChange() {
        if(fullScreenChangeTimeout != null) { clearTimeout(fullScreenChangeTimeout); }
        fullScreenChangeTimeout = setTimeout(() => { setLenisInstance(); }, 25);
    }

    /** This function resizes lenis on a window resize. */
    async function resizeLenisInstance() {
        await new Promise((resolve, reject) => {
            try {
                if(LENIS_RESIZE_ONE_FRAME_MAX && (resizeLenisRafId == null)) {
                    resizeLenisRafId = requestAnimationFrame(() => {
                        callLenisDimensionsResize();
                        resizeLenisRafId = null;
                        resolve("Resize Finished!");
                    });
                } else if(LENIS_RESIZE_ONE_FRAME_MAX) {
                    requestAnimationFrame(() => { resolve("Resize Finished!"); });
                } else {
                    callLenisDimensionsResize();
                    resolve("Resize Finished!");
                }
            } catch(e) {
                console.error(e);
                resolve("Resize Error.");
            }
        });
    }

    /**
     * This function tracks scroll keys and whether they are pressed or not.
     * @param {KeyboardEvent} event The keyboard event to use.
     */
    function trackScrollKey(event = null) {
        if(!event || !event.type || !event.key) { return; }
        const isKeydownEvent = (event.type.toLowerCase() === "keydown");
        if(!isKeydownEvent && event.repeat) { return; }

        const key = event.key.toLowerCase();
        const keyIndexInArray = scrollKeys.value.findIndex((item) => { return (key === item.name.toLowerCase()); });

        if(keyIndexInArray == -1) { return; }
        if(!event.repeat) { scrollKeys.value[keyIndexInArray].pressed = isKeydownEvent; }
        if(isKeydownEvent) { preventScrollOnEvent(event); }
    }

    /**
     * This function prevents a scroll on an event that triggers one if the scroll should be locked.
     * @param {Event} event The event to disable a scroll with.
     */
    function preventScrollOnEvent(event = null) {
        if(!lockScroll.value || !event || (typeof event.preventDefault !== "function")) { return; }
        event.preventDefault();
    }

    /** This function calls the Lenis Dimensions Resize function and confirms that it exists. */
    function callLenisDimensionsResize() {
        if(mounted.value && lenis != null && hasVariable(lenis, 'dimensions.resize')) { lenis.dimensions.resize(); }
    }

    /**
     * This function sets the new status on if the website is scrolling or not.
     * @param {Boolean} status The new scrolling status.
     */
    function setScrollingStatus(status = true) {
        if(isScrollingTimeout != null) { clearTimeout(isScrollingTimeout); }
        isScrolling.value = status;
        if(!status) { return; }

        isScrollingTimeout = setTimeout(() => {
            isScrolling.value = false;
            isScrollingTimeout = null;
        }, 1000);
    }

    /**
     * ------------------------------------------------------------------
     * These functions manage the autoscroll capabilities of the website.
     * ------------------------------------------------------------------
     */

    /**
     * This function scrolls to the section the visitor requested using Lenis.
     * @param {String} id The element ID of the section. Make sure it doesn't start with a "#" character.
     */
    async function scrollToId(id = "start") {
        return new Promise(async (resolve, reject) => {
            if(!verifyAutoscroll()) { reject("Autoscroll Unavailable."); }
            const target = document.getElementById(id);
            if(target == null) { reject("Element with id \"" + id + "\" does not exist."); }

            /** This is the target Y that the website will scroll to. */
            const targetY = Math.abs(target.getBoundingClientRect().top);

            if(targetY < 1) {
                onLenisScroll("no-scroll");
                resolve("Scroll Complete!");
                return;
            }

            var offset = 0;
            const duration = clampAndSetScrollDuration((targetY / 4000) * styleStore.cssToWindowHeightRatio);
            const addedScrollMargin = parseFloat(window.getComputedStyle(target).getPropertyValue('scroll-margin-top'));

            if(!isNaN(addedScrollMargin) && addedScrollMargin != 0) {
                offset = Math.ceil(addedScrollMargin - (addedScrollMargin / styleStore.cssToWindowHeightRatio));
            }

            setAutoscrollTimeoutBackup(duration, resolve);
            await resizeLenisInstance();
            await sleep(SLEEP_MS_BEFORE_SCROLL_CALL);

            lenis.scrollTo(target, {
                offset, duration, lock: true,
                onStart: () => { setScrollInterval(0); },
                onComplete: () => { setScrollInterval(1, resolve); },
            });
        });
    }

    /**
     * This function scrolls to the top of the webpage using Lenis.
     * @param {Boolean} instant If true, this function skips the animation and instantly takes the user to the top.
     */
    async function scrollToTop(instant = false) {
        return new Promise(async (resolve, reject) => {
            if(!verifyAutoscroll()) { reject("Autoscroll Unavailable"); }
            const scrollY = getScrollY();

            if(scrollY < 1) {
                onLenisScroll("no-scroll");
                resolve("Scroll Complete!");
                return;
            }

            /** This is how long the autoscroll will take to finish. */
            const duration = clampAndSetScrollDuration((scrollY / 4000) * styleStore.cssToWindowHeightRatio);

            setAutoscrollTimeoutBackup(duration, resolve);
            await resizeLenisInstance();
            await sleep(SLEEP_MS_BEFORE_SCROLL_CALL);

            lenis.scrollTo("top", {
                duration, lock: true, immediate: instant,
                onStart: () => { setScrollInterval(0); },
                onComplete: () => { setScrollInterval(1, resolve); }
            });
        });
    }

    /**
     * This function lets the user autoscroll to a defined target passed in by the user.
     * @param {Number} targetY The distance from the top the user should scroll from.
     */
    async function scrollToTarget(targetY = 0) {
        return new Promise(async (resolve, reject) => {
            if(!verifyAutoscroll()) { reject("Autoscroll Unavailable."); }
            const scrollY = getScrollY();

            if(Math.abs(scrollY - targetY) < 1) {
                onLenisScroll("no-scroll");
                resolve("Scroll Complete!");
                return;
            }

            /** This is how long the autoscroll will take to finish. */
            const duration = clampAndSetScrollDuration(Math.abs(targetY - scrollY) / 4000);

            setAutoscrollTimeoutBackup(duration, resolve);
            await resizeLenisInstance();
            await sleep(SLEEP_MS_BEFORE_SCROLL_CALL);

            lenis.scrollTo(targetY, { duration, lock: true,
                onStart: () => { setScrollInterval(0); },
                onComplete: () => { setScrollInterval(1, resolve); }
            });
        });
    }

    /**
     * This function scrolls by adding an increment to the current scroll.
     * @param {Number} increment The increment scroll.
     * @param {Boolean} smooth If true, the increment scroll will be very smooth.
     */
    function scrollByIncrement(increment = 0, smooth = false) {
        if(!verifyAutoscroll() || styleStore.hideOverflow) { return; }
        const yValue = Number(lenis.scroll + increment);
        lenis.scrollTo(yValue, { immediate: !smooth, force: true, easing: (time) => { return time; }, duration: 0.15 });
        webData.closeNavMenu();
    }

    /**
     * This function scrolls with a raw Y value as a parameter.
     * @param {Number} yValue The value to scroll to.
     * @param {Boolean} smooth If true, the scroll will be very smooth.
     */
    function triggerRawLenisScroll(yValue = 0, smooth = false) {
        if(!verifyAutoscroll() || styleStore.hideOverflow) { return; }
        lenis.scrollTo(yValue, { immediate: !smooth, force: true, easing: (time) => { return time; }, duration: 0.15 });
        webData.closeNavMenu();
    }

    /** This function returns a Boolean that if true confirms that the website is ready for an autoscroll. */
    function verifyAutoscroll() { return (mounted.value && !isAutoScrolling.value && Boolean(lenis)); }

    /** This function cancels any ongoing autoscroll. */
    function cancelAutoscroll() {
        if(calculateScrollInterval != null) { clearInterval(calculateScrollInterval); }
        if(hideScrollProgressTimeout != null) { clearTimeout(hideScrollProgressTimeout); }
        if(cancelScrollTimeout != null) { clearTimeout(cancelScrollTimeout); }
        
        setScrollLockArray(LockScroll.AUTOSCROLL_IN_PROGRESS, false);
        scrollProgress.value = { show: false, pct: 0, duration: 0 };

        calculateScrollInterval = null;
        hideScrollProgressTimeout = null;
        cancelScrollTimeout = null;

        if(lenis == null) { return; }
        lenis.stop();
        lenis.start();
    }

    /** This function returns a promise that resolves when the auto scroll is finished. */
    async function waitForAutoScroll() { await waitForBoolean(() => { return !(isAutoScrolling.value); }, 50, 6000); }

    /**
     * This function sets the scroll calculation interval.
     * @param {0 | 1} start If 1, this function should start the interval, else if 0, it should stop it.
     * @param {Function} resolveFunc The function to resolve the promise for the scroll call once it is been completed.
     */
    function setScrollInterval(start = 0, resolveFunc = (msg = "") => {}) {
        if(start == 1 && calculateScrollInterval != null) {
            clearInterval(calculateScrollInterval);
            if(hideScrollProgressTimeout != null) { clearTimeout(hideScrollProgressTimeout); }
            if(cancelScrollTimeout != null) { clearTimeout(cancelScrollTimeout); }

            cancelScrollTimeout = null;
            calculateScrollInterval = null;
            scrollProgress.value.pct = 150;

            resolveFunc("Scroll Complete!");
            hideScrollProgressTimeout = setTimeout(() => {
                setScrollLockArray(LockScroll.AUTOSCROLL_IN_PROGRESS, false);
                scrollProgress.value = { show: false, pct: 0, duration: 0 };
                hideScrollProgressTimeout = null;
            }, 250);
        } else if(start == 0 && calculateScrollInterval == null) {
            scrollStartTime = dayjs(new Date());
            calculateScrollInterval = setInterval(() => { calculateScrollProgress(); }, 10);

            scrollProgress.value.show = true;
            setScrollLockArray(LockScroll.AUTOSCROLL_IN_PROGRESS, true);

            // This cancels the scroll well past its duration in case an unexpected error occurs to prevent errors.
            if(cancelScrollTimeout != null) { clearTimeout(cancelScrollTimeout); }
            cancelScrollTimeout = setTimeout(() => {
                cancelScrollTimeout = null;
                cancelAutoscroll();
            }, 5500);
        }
    }

    /** This function calculates the progress of the "scrollToId" function. */
    function calculateScrollProgress() {
        if(scrollStartTime == null) { return; }
        const currentTime = dayjs(new Date());
        const msDiff = currentTime.diff(scrollStartTime, 'ms');
        scrollProgress.value.pct = roundNumber((Math.min(1000, (msDiff / scrollProgress.value.duration)) / 10), 2);
    }

    /**
     * This function clamps, sets, and returns the new autoscroll duration for a new autoscroll call.
     * @param {Number} initDuration The new, raw autoscroll duration.
     */
    function clampAndSetScrollDuration(initDuration = AUTOSCROLL_DURATION_MINIMUM) {
        const finalDuration = roundNumber(clampNumber(initDuration, AUTOSCROLL_DURATION_MINIMUM, AUTOSCROLL_DURATION_MAXIMUM), 2);
        scrollProgress.value.duration = finalDuration;
        return finalDuration;
    }

    /**
     * This function gets the time to wait before resolving a scroll by timing it out.
     * @param {Number} scrollDuration The amount of time (in seconds) the autoscroll itself will take.
     * @param {() => void} resolve The promise's resolve function.
     */
    function setAutoscrollTimeoutBackup(scrollDuration = AUTOSCROLL_DURATION_MAXIMUM, resolve = () => {}) {
        sleep((scrollDuration * 1000) + 1050 + SLEEP_MS_BEFORE_SCROLL_CALL).then(() => { resolve("timed out"); });
    }

    /** This easing function is used by Lenis to make cool animations. */
    function easeOutQuart(x = 0) { return (1 - Math.pow(1 - x, 4)); }

    return { mounted, scrollProgress, isAutoScrolling, isScrolling, scrollKeyPressed, lockScroll,
        mountScrollStore, unmountScrollStore, cancelAutoscroll, setScrollLockArray,
        waitForAutoScroll, waitForMounted, onScrollStoreFullScreenChange, resizeLenisInstance,
        scrollToId, scrollToTop, scrollToTarget, scrollByIncrement, triggerRawLenisScroll
    }
});