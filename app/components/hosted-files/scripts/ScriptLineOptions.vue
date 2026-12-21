<template>
<Teleport :to="teleportQuery">
    <Transition name="fade-context-menu-transition">
        <div v-show="showLineOptions" :inert="!showLineOptions" :class="lineOptionClasses" ref="mohit-line-options">
            <div class="mohit-script-lineOptions-top">
                <h3> Line <span id="lineOptions-num" v-html="viewableLineOptionsNum"></span> </h3>
                <div class="mohit-script-lineOptions-topOpts">
                    <AnimatedIconButton class="web-menu" title="Open Scripts Menu" :faIcon="'fa-file-export'"
                        :handleClick="() => { openScriptsMenu(); }"
                    />
                    <AnimatedIconButton :title="('Close Options For Line ' + viewableLineOptionsNum)" :faIcon="'fa-xmark'"
                        :handleClick="() => { closeLineOptionsMenu(); }"
                    />
                </div>
            </div>
            <button @click="scriptsStore.copyLineAttribute('text')" v-action-cursor="(copyingText ? lineOptions.copyStatus : 0)">
                <span> Copy Text </span>
                <FontAwesomeActionIcon v-if="copyingText" :baseIcon="SCRIPT_COPY_BASE_ICON" :status="lineOptions.copyStatus" />
                <FontAwesomeIcon v-else :icon="SCRIPT_COPY_BASE_ICON" />
            </button>
            <button @click="scriptsStore.copyLineAttribute('link')" v-action-cursor="(copyingLink ? lineOptions.copyStatus : 0)">
                <span> Copy Permalink </span>
                <FontAwesomeActionIcon v-if="copyingLink" :baseIcon="SCRIPT_FILE_SIZE_COPY_BASE_ICON" :status="lineOptions.copyStatus" />
                <FontAwesomeIcon v-else :icon="SCRIPT_FILE_SIZE_COPY_BASE_ICON" />
            </button>
            <button class="share" @click="openSharePopupForPermalink()">
                <span> Share Permalink </span> <FontAwesomeIcon icon="fa-share-from-square" />
            </button>
        </div>
    </Transition>
</Teleport>
</template>

<script setup>
const webData = useWebsiteDataStore();
const scriptsStore = useScriptsStore();
const { lineOptions } = storeToRefs(scriptsStore);
const lineOptionsMenuRef = useTemplateRef('mohit-line-options');

/** This is the line options number displayed to the user so that it does not change to a non-existent number in the UI. */
const viewableLineOptionsNum = ref(1);
const mounting = ref(false);

/** This is the teleport query that should be used by the Vue.js Teleport Component. */
const teleportQuery = computed(() => { return ("#L" + String(viewableLineOptionsNum.value) + " .mohit-scriptPage-code-lineNum"); });

/** @type {AbortController} The abort controller for the event listeners here. */
var lineOptionsAbortController = null;
const lineOptionsNum = computed(() => { return lineOptions.value.num; });
const showLineOptions = computed(() => { return scriptsStore.checkLineNumber(lineOptionsNum.value); });
const lineOptionClasses = computed(() => { return ['mohit-script-lineOptions', lineOptions.value.extraClass]; });

const copyingText = computed(() => { return (lineOptions.value.lastCopied === "text"); });
const copyingLink = computed(() => { return (lineOptions.value.lastCopied === "link"); });
watch(lineOptionsNum, () => { onLineOptionsNumChange(); });

// This mounts a few event listeners for the line options menu.
onMounted(() => { mountLineOptions(); });
onBeforeUnmount(() => { unmountLineOptions(); });

/** This function mounts the line options menu by setting up the proper event listeners. */
async function mountLineOptions() {
    try {
        if(mounting.value) { return; }
        mounting.value = true;

        await nextTick();
        await webData.waitForFullyMounted();

        lineOptionsAbortController = new AbortController();
        const signal = lineOptionsAbortController.signal;

        if(webData.pointerEventsSupported) {
            window.addEventListener("pointerdown", (event) => { checkComponentStayVisible(event); }, { signal });
        } else {
            window.addEventListener("mousedown", (event) => { checkComponentStayVisible(event); }, { signal });
            window.addEventListener("touchstart", (event) => { checkComponentStayVisible(event); }, { signal, passive: false });
            window.addEventListener("pointerdown", () => { resetLineOptionsMenu(); }, { signal });
        }

        // This manages what happens if the user right clicks on the Line Options Menu.
        if(lineOptionsMenuRef.value) {
            lineOptionsMenuRef.value.addEventListener("contextmenu", (event) => { onMenuRightClick(event); }, { signal });
        }
    } catch(e) {
        if(import.meta.dev) { console.error(e); }
    } finally {
        mounting.value = false;
    }
}

/** This function unmounts the line options menu by aborting its set up event listeners. */
async function unmountLineOptions() {
    await waitForBoolean(() => { return !(mounting.value); }, 15, 7000);
    await sleep(5);
    if(lineOptionsAbortController != null) { lineOptionsAbortController.abort(); }
}

/** This function resets the line options menu by calling its mount and unmount functions. */
async function resetLineOptionsMenu() {
    await unmountLineOptions();
    await mountLineOptions();
}

/** This function opens the scripts menu. */
function openScriptsMenu() {
    closeLineOptionsMenu();
    webData.bypassBodyClick();
    webData.setMenuOpen(SCRIPTS_MENU, false);
}

/** This opens the share popup for the Line Permalink. */
function openSharePopupForPermalink() {
    const currentLineNum = lineOptionsNum.value;
    closeLineOptionsMenu();
    scriptsStore.shareLinePermalink(currentLineNum);
}

/** This function closes the line options menu. */
function closeLineOptionsMenu() { scriptsStore.closeLineOptions(); }

/** This function runs whenever the number for what code line the menu represents changes. */
function onLineOptionsNumChange() {
    const newNum = lineOptionsNum.value;
    if(scriptsStore.checkLineNumber(newNum)) { viewableLineOptionsNum.value = newNum; }
}

/**
 * Given an element, this closes the Line Options Menu if the element is not a valid element to click.
 * @param {PointerEvent} event The event fired from the window event listener.
 */
function checkComponentStayVisible(event = null) {
    // console.log(event);
    if(!event || !event.target) { return; }

    /** @type {Element} The element target from the event. */
    const element = event.target;
    const lineOptionsElement = lineOptionsMenuRef.value;

    if(lineOptionsElement == null || !(element instanceof Element)) { return; }
    if(lineOptionsElement === element || lineOptionsElement.contains(element)) { return; }

    const clickOnLine = Boolean(element.closest("#L" + lineOptionsNum.value));
    const eventType = event.type;

    if(clickOnLine) {
        if((eventType === "pointerdown") && (event.pointerType !== "mouse" || event.button == 0)) { return; }
        if(eventType === "mousedown" && event.button == 0) { return; }
        if(eventType === "touchstart") { return; }
    }

    // Closes the line options menu if all conditions have been met.
    scriptsStore.closeLineOptions();
}

/**
 * This function runs whenever the user right clicks on the line options menu.
 * @param {PointerEvent} event The emitted event.
 */
function onMenuRightClick(event) {
    if(!event || !event.target || webData.checkActionCtrlOrMeta(event, false)) { return; }
    event.preventDefault();
    
    /** @type {HTMLElement} The element right clicked on. */
    const element = event.target;
    if(!(element instanceof Element)) { return; }

    const closestButton = element.closest("button, a, link");
    if(!closestButton) { return; }

    closestButton.click();
    triggerClickSound();
}
</script>