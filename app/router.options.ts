import type { RouterConfig } from "nuxt/schema";
import type { RouteLocationNormalizedGeneric } from "vue-router";

const QUERY_NO_SCROLL_PARAMS = ["qrdata", "qrcodeAdded", "linksRemoved"];
const QUERY_DOCUMENT_SCROLL_PARAMS = ["page", "y"];
const TASKS_PENDING_WAIT_MILLISECONDS = 1500;

/** These are paths where the website should immediately scroll to the top. */
const INSTANT_SCROLL_PATHS = [
    { route: "/google-mockup", footerPresent: false },
    { route: "/402d-sweg", footerPresent: true }
];

/** If true, a call to the scroll behavior function is waiting for the page:finish hook to be resolved. */
const pageFinishHookRunning = ref(false);

/** If true, the scroll behavior function is running for the first time. */
const firstScrollCall = ref(true);

/** This function checks if a path should immediately have the page scroll to the top and finish the call to autoscroll. */
function finishWithInstantScroll(to: RouteLocationNormalizedGeneric) {
    const lowercasePath = to.path.toLowerCase();
    const hash = to.hash.substring(1);

    const foundInstantPath = INSTANT_SCROLL_PATHS.findIndex((item) => {
        const pathMatches = ((lowercasePath === item.route) || (lowercasePath === (item.route + "/")));
        if(!pathMatches) { return false; }
        return (!item.footerPresent || ((hash !== "footer") && (hash !== "webpages")));
    });

    const performInstantAutoscroll = (foundInstantPath != -1);
    if(performInstantAutoscroll) { firstScrollCall.value = false; }
    return performInstantAutoscroll;
}

/** This function determines if a scroll should be disabled based off a query change. */
function disableScrollOnQueryChange(to: RouteLocationNormalizedGeneric, from: RouteLocationNormalizedGeneric) {
    const queryChanged = (-1 != QUERY_NO_SCROLL_PARAMS.findIndex((item) => { return (to.query[item] !== from.query[item]); }));
    const differentPage = (to.path !== from.path);
    const differentHash = (to.hash !== from.hash);
    return (queryChanged && !(differentPage || differentHash));
}

/** This function determines if the next autoscroll should be based off of certain scroll params on a hosted document page. */
function checkDocumentScrollParams(to: RouteLocationNormalizedGeneric, from: RouteLocationNormalizedGeneric, documentStore: any) {
    if(!documentStore.onDocumentRoute || !documentStore.docLoaded || !documentStore.documentScrollEventListenerEnabled) { return false; }
    const documentQueryChanged = (-1 != QUERY_DOCUMENT_SCROLL_PARAMS.findIndex((item) => { return (to.query[item] !== undefined); }));
    return (documentQueryChanged && (to.path === from.path));
}

// This accounts for the majority of all auto-scrolling functionality across the website.
// Anytime the route changes, this function runs and has the app maually scroll to the next section.
export default {
    async scrollBehavior(to, from, savedPosition) {
        try {
            // console.log({ to, from, savedPosition });
            if(!import.meta.client) { return { top: 0, left: 0, behavior: "instant" }; }
            if(firstScrollCall.value) { window.history.scrollRestoration = "manual"; }
            if(finishWithInstantScroll(to)) { return { top: 0, left: 0, behavior: "instant" }; }

            // Initialize Stores, Variables, and Conditions.
            const hash = to.hash.substring(1);
            const hashExists = (hash.length > 0);
            const differentPage = (to.path !== from.path);

            // These are modules required from the nuxt app itself.
            const { $pinia, hooks } = useNuxtApp();

            // This waits for the new webpage to load before instantly scrolling to the top of that webpage.
            if(differentPage || firstScrollCall.value) {
                pageFinishHookRunning.value = true;
                firstScrollCall.value = false;

                await new Promise<String>((resolve, reject) => {
                    hooks.hookOnce('page:finish', () => { resolve("finished"); });
                    sleep(TASKS_PENDING_WAIT_MILLISECONDS - 250).then(() => { resolve("timeout"); });
                });

                pageFinishHookRunning.value = false;
                window.scrollTo({ top: 0, left: 0, behavior: "instant" });
            } else {
                var msPassed = 0;
                while(pageFinishHookRunning.value && msPassed < TASKS_PENDING_WAIT_MILLISECONDS) {
                    await sleep(50);
                    msPassed += 50;
                }

                // If the page:finish hook is still running on one call of this function, this stops this call of the function.
                if(pageFinishHookRunning.value) { return false; }
            }

            // These are the two stores required for making a unique autoscroll.
            const webData = useWebsiteDataStore($pinia);
            const scrollStore = useScrollStore($pinia);
            const documentStore = useDocumentStore($pinia);

            /** An array of conditions where if at least one condition is true, no smooth auto-scroll takes place. */
            const NO_SCROLL_CONDITIONS = [documentStore.checkDocNotLoaded(), disableScrollOnQueryChange(to, from)];

            // Checks the conditions and waits for the scroll store to be mounted.
            if(-1 != NO_SCROLL_CONDITIONS.findIndex((item) => { return item; })) { return false; }
            await webData.waitForFullyMounted(TASKS_PENDING_WAIT_MILLISECONDS);

            // This function cancels any ongoing autoscroll.
            if(scrollStore.isAutoScrolling) { scrollStore.cancelAutoscroll(); }
            webData.closeNavMenu();

            if(hashExists) {
                await scrollStore.scrollToId(hash);
            } else if(checkDocumentScrollParams(to, from, documentStore)) {
                window.dispatchEvent(new CustomEvent("mohit-pdf-destination-scroll", { cancelable: false }));
            } else if(!hashExists && differentPage) {
                await scrollStore.scrollToTop(true);
            } else if(!differentPage) {
                await scrollStore.scrollToTop(false);
            }
        } catch(e) {
            if(import.meta.dev) { console.error(e); }
            firstScrollCall.value = false;
            pageFinishHookRunning.value = false;
            return false;
        }
    }
} satisfies RouterConfig