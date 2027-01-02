<template>
<main id="mohit-hosted-document-page" ref="document-viewer-webpage">
    <Transition name="fade-exit-transition" fade>
        <div class="mohit-document-print-progressBar" v-if="showPrintProgressBar">
            <div class="inner" :style="('width:' + documentStore.customPrintRenderProgress + '%')"></div>
        </div>
    </Transition>

    <div class="pdf-doc-mohit-container">
        <DocumentTopBar />
        <div class="pdf-page-innerContainer" v-for="page in docPages" :id="('page_' + page.num)" :[CUSTOM_PARENT_PAGE_NUMBER_ATTRIBUTE]="page.num" ref="pageRefs">
            <div v-if="!documentStore.docLoaded" class="pdf-doc-loadingCover">
                <FontAwesomeIcon icon="fa-spinner" spin-pulse />
            </div>
            <button v-if="showDocumentShareWidgets" @click="openShare(page.num)" class="pdf-doc-linkBtn" :title="('Get A Link For Page ' + page.num + '.')">
                <FontAwesomeIcon icon="fa-link" />
            </button>

            <div :class="[RENDERED_PDF_CLASS_NAME, ((pages > 1 && page.num != pages) ? 'multi-page' : '')]"
                @contextmenu="(event) => { onPdfContextMenu(event, page.num); }">

                <canvas :id="('pdf_canvas_' + page.num)"></canvas>
                <div v-if="annontations" class="textLayer" :id="('pdf_text_layer_' + page.num)"></div>
                <div v-if="(annontations && page.showAnnotations)" class="annotationLayer" :id="('pdf_annotation_layer_' + page.num)"></div>
            </div>
        </div>
        <HostedFileBottomBar v-if="fullScreenSet" />
    </div>
    
    <template v-if="fullScreenSet">
        <FullScreenScrollBar :fs-element="webpageRef" />
        <QrcodeTool v-if="webData.showSharePopup" />
        <VolumeWidget />
        <WebCover v-if="webData.useWebpageCover" :zIndex="500" />
    </template>

    <WebFooter v-if="!fullScreenSet" />
    <ParticlesBackground :particles-options="DOCUMENT_BACKGROUND" />
    <WebPrintCover v-if="documentStore.showPrintCover" :closeFunc="() => { documentStore.hidePrintCover(); }" />

    <PageNumberWidget v-if="(pages > 1)" />
    <DocumentPageContextMenu />

    <DocumentMenu />
    <DocMetadataMenu v-if="documentStore.currentDocumentMetadataParsed" />
    <slot></slot>
</main>
</template>

<script setup>
const PDFJS_SCALE_CSS_PROPERTY = "--total-scale-factor";
const CUSTOM_ANNOTATION_HTML_CLASS = "mohit-pdf-linkAnnotation";
const CUSTOM_PDFJS_DEST_ATTRIBUTE = "data-mohit-pdfjs-dest";
const CUSTOM_PDFJS_PAGE_NUMBER_ATTRIBUTE = "data-mohit-pdfjs-page-number";
const CUSTOM_PDFJS_RAW_WIDTH_ATTRIBUTE = "data-mohit-pdfjs-raw-width";
const CUSTOM_PDFJS_RAW_HEIGHT_ATTRIBUTE = "data-mohit-pdfjs-raw-height";
const CUSTOM_PARENT_PAGE_NUMBER_ATTRIBUTE = "data-mohit-page-num";

var renderAbortController = new AbortController();
var eventAbortController = new AbortController();

var pdfDocLoadingTask = null;
var resizeTimeout = null;
var pageObserverInterval = null;
var bestPageRatio = 0;

const router = useRouter();
const webData = useWebsiteDataStore();
const documentStore = useDocumentStore();
const styleStore = useStyleStore();
const scrollStore = useScrollStore();

const webpageRef = useTemplateRef('document-viewer-webpage');
const fullScreenSet = getFullScreenSet();

const props = defineProps({
    templateIndex: { type: Number, required: true },
    url: { type: String, required: true },
    annontations: { type: Boolean, default: true },
    addShare: { type: Boolean, default: true },
    shareMinWidth: { type: Number, default: 0 }
});

/** @type {import('vue').Ref<Array<HTMLElement>>} The array of references to the Page elemnets. */
const pageRefs = ref([]);
const currentDocumentSize = ref(0);
const currentPixelRatio = ref(1);

/** This intersection observer tracks which page the user is currently viewing. */
const pageObserver = useIntersectionObserver(pageRefs, (entry) => {
    for(let i = 0; i < entry.length; i++) {
        const entryItem = entry[i];
        const itemRatio = entryItem.intersectionRatio;
        const newPageNumber = parseInt(entryItem.target.getAttribute(CUSTOM_PARENT_PAGE_NUMBER_ATTRIBUTE));

        // If another page is more visible that the current observed page or the ratio of the current observed page has changed, 
        // this updates the necessary variables.
        if(itemRatio <= bestPageRatio && (newPageNumber != documentStore.currentObservedPage)) { continue; }
        bestPageRatio = itemRatio;
        documentStore.setCurrentObservedPage(newPageNumber);
    }
}, { threshold: Array.from({ length: 10 }, (_, i) => { return ((i + 1) / 10); }), immediate: false });

/** @type {import('vue').ShallowRef<import('pdfjs-dist').PDFDocumentProxy>} The pdf document loaded in by the viewer. */
const pdfDoc = shallowRef(null);
const pages = ref(0);
const docPages = ref([{ loaded: false, num: 0, showAnnotations: true }]);

/** This determines whether to show the share widgets at the top right of each rendered page. */
const showDocumentShareWidgets = computed(() => {
    return (props.addShare && documentStore.docLoaded && (props.shareMinWidth <= styleStore.cssViewportWidth));
});

/** This determines whether to show the custom print progress bar. */
const showPrintProgressBar = computed(() => {
    if(fullScreenSet.value || scrollStore.isAutoScrolling || documentStore.documentTopBarVisible) { return false; }
    return documentStore.customPrintRenderInProgress;
});

// This activates the components event listeners and renders the PDF into HTML.
onMounted(async() => {
    try {
        if(renderAborted()) { return; }
        const signal = eventAbortController.signal;

        documentStore.forceRemovePrintCover();
        window.addEventListener("keydown", (event) => { documentStore.onHostedDocumentPageKeydown(event); }, { signal, capture: true });
        window.addEventListener("keydown", (event) => { documentStore.openMetadataMenuOnKeydown(event); }, { signal, capture: true });

        await renderPDF();
        if(renderAborted()) { return; }

        // This sets an interval that will manually record the best observed page on the hosted document webpage twice a second.
        if(pages.value > 1) {
            pageObserverInterval = setInterval(() => { setVisiblePageManually(); }, 500);
            signal.addEventListener("abort", () => { clearInterval(pageObserverInterval); }, { once: true });
        }

        // This sets event listeners to handle autoscroll, resize, and copy events.
        document.addEventListener("copy", (event) => { documentStore.onHostedDocumentPageCopy(event); }, { signal });
        window.addEventListener("mohit-hosted-document-resize", () => { resizePdfViewer(); }, { signal });
        window.addEventListener("mohit-pdf-destination-scroll", () => { scrollToCurrentPdfDest(); }, { signal });

        // This sets a flag indicating that the custom scroll event listener is active for the Hosted Document Viewer.
        documentStore.documentScrollEventListenerEnabled = true;
        signal.addEventListener("abort", () => { documentStore.documentScrollEventListenerEnabled = false; }, { once: true });
    } catch(e) {
        if(import.meta.dev) { console.error(e); }
    }
});

// This cancels any ongoing PDF.js Render task and stops any active event listeners.
onBeforeUnmount(() => {
    renderAbortController.abort();
    eventAbortController.abort();

    renderAbortController = null;
    eventAbortController = null;

    documentStore.forceRemovePrintCover();
    styleStore.setHideOverflowArray(HideOverflow.LOADING_DOCUMENT, false);
    if(pdfDocLoadingTask != null) { pdfDocLoadingTask.destroy(); }
});

/**
 * This helper function returns a page element given its index.
 * @param {Number} index The index of the page.
 */
function getPageElement(index = 1) {
    return document.getElementById("page_" + index);
}

/** This function renders the PDF so it can be displayed. */
async function renderPDF() {
    documentStore.setDocumentLoadedPercent(1);
    setEventLocks(true);

    sleep(25).then(() => { window.scrollTo({ top: 0, left: 0, behavior: "instant" }); });
    documentStore.setDocumentLoadedPercent(2);
    if(renderAborted()) { return; }

    const pdfjsComponents = await documentStore.getPdfjsComponents();
    const { getDocument, TextLayer, AnnotationLayer } = pdfjsComponents.coreLibrary;
    const { PDFLinkService, EventBus } = pdfjsComponents.viewerLibrary;

    documentStore.setDocumentLoadedPercent(7);
    if(renderAborted()) { return; }

    pdfDocLoadingTask = getDocument({ url: props.url });
    pdfDoc.value = await pdfDocLoadingTask.promise;
    const numPages = pdfDoc.value.numPages;

    documentStore.setDocumentLoadedPercent(16);
    if(renderAborted()) { return; }

    pages.value = numPages;
    documentStore.docTotalPages = numPages;
    docPages.value = Array.from({ length: numPages }, (_, i) => { return { loaded: false, num: (i + 1), showAnnotations: true }; });
    if(numPages > 1) { pageObserver.resume(); }

    await nextTick();
    documentStore.setPdfSize();
    documentStore.setDocumentLoadedPercent(19);
    if(renderAborted()) { return; }

    /** This is a link service used by the annotation layers. */
    const defaultLinkService = new PDFLinkService({ eventBus: new EventBus(), externalLinkTarget: 2 });
    defaultLinkService.getDestinationHash = (string) => { return "#"; }
    defaultLinkService.goToDestination = (dest) => { return; }

    // This sets the initial document size for each PDF Page.
    currentDocumentSize.value = documentStore.customPdfWidth;
    currentPixelRatio.value = styleStore.recordedDevicePixelRatio;
    const includeAnnotations = props.annontations;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });

    documentStore.setDocumentLoadedPercent(20);
    var currentProgress = 20;
    const pointsPerTask = (80 / (numPages * (includeAnnotations ? 5 : 2)));

    /** This adds to the progress on the PDF Render. */
    function addProgressOnPageRender() {
        currentProgress = (currentProgress + pointsPerTask);
        documentStore.setDocumentLoadedPercent(currentProgress);
    }

    /**
     * This function renders a singular page.
     * @param {Number} i The page number.
     */
    async function renderSingularPage(i = 1) {
        if(renderAborted()) { return; }
        const page = await pdfDoc.value.getPage(i);
        const defaultViewport = page.getViewport({ scale: 1 });
        const newPageScale = roundNumber((currentDocumentSize.value / defaultViewport.width), 5);

        const viewport = page.getViewport({ scale: newPageScale });
        const pageElement = getPageElement(i);

        pageElement.setAttribute(CUSTOM_PDFJS_RAW_WIDTH_ATTRIBUTE, String(defaultViewport.width));
        pageElement.setAttribute(CUSTOM_PDFJS_RAW_HEIGHT_ATTRIBUTE, String(defaultViewport.height));
        pageElement.style.setProperty(PDFJS_SCALE_CSS_PROPERTY, String(newPageScale));
        addProgressOnPageRender();

        /** @type {HTMLCanvasElement} This is the canvas element that stores the image layer of a rendered PDF page. */
        var canvas = document.getElementById("pdf_canvas_" + i);
        var context = canvas.getContext("2d");

        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';

        canvas.width = Math.floor(viewport.width * currentPixelRatio.value);
        canvas.height = Math.floor(viewport.height * currentPixelRatio.value);
        canvas.style.width = 'var(--mohit-custom-pdf-width)';
        canvas.style.height =  'var(--mohit-custom-pdf-height)';

        const canvasRenderTask = page.render({
            canvasContext: context,
            transform: [currentPixelRatio.value, 0, 0, currentPixelRatio.value, 0, 0],
            viewport: viewport
        });

        if(renderAborted()) { return; }
        await canvasRenderTask.promise;
        addProgressOnPageRender();

        if(includeAnnotations) {
            const textLayerDiv = document.getElementById('pdf_text_layer_'+ i);
            textLayerDiv.innerHTML = '';
            const textContent = await page.getTextContent({ includeMarkedContent: true });
            
            const textRenderTask = new TextLayer({
                textContentSource: textContent,
                container: textLayerDiv,
                viewport: viewport
            });
            
            if(renderAborted()) { return; }
            await textRenderTask.render();
            addProgressOnPageRender();

            textLayerDiv.style.setProperty("--min-font-size", 1);
            const annotationLayerDiv = document.getElementById('pdf_annotation_layer_' + i);
            annotationLayerDiv.innerHTML = '';

            if(renderAborted()) { return; }
            const annotations = await page.getAnnotations({ intent: 'display' });

            if(annotations && annotations.length > 0) {
                const annotationLayer = new AnnotationLayer({
                    div: annotationLayerDiv,
                    viewport: viewport.clone({ dontFlip: true }),
                    page: page,
                    linkService: defaultLinkService
                });
                if(renderAborted()) { return; }

                // Renders the annotation layer.
                await annotationLayer.render({ annotations });
                addProgressOnPageRender();

                annotationLayerDiv.style.setProperty("--min-font-size", 1);
                const annotationElements = annotationLayerDiv.children;

                if(renderAborted()) { return; }
                for(let j = 0; j < annotationElements.length; j++) {
                    const innerAnnotationElement = annotationElements.item(j).firstElementChild;
                    const annotationDataId = innerAnnotationElement.getAttribute("data-element-id");

                    if(!annotationDataId) { continue; }
                    const annotationDataObject = annotations.find((item) => { return (item.id === annotationDataId); });

                    if(!annotationDataObject || annotationDataObject.subtype !== "Link") { continue; }
                    innerAnnotationElement.classList.add(CUSTOM_ANNOTATION_HTML_CLASS);

                    if(annotationDataObject.dest) {
                        const innerAnnotationDest = annotationDataObject.dest;
                        const innerAnnotationPageNumber = ((await pdfDoc.value.getPageIndex(annotationDataObject.dest[0])) + 1);

                        innerAnnotationElement.setAttribute(CUSTOM_PDFJS_DEST_ATTRIBUTE, JSON.stringify(innerAnnotationDest));
                        innerAnnotationElement.setAttribute(CUSTOM_PDFJS_PAGE_NUMBER_ATTRIBUTE, String(innerAnnotationPageNumber));
                        innerAnnotationElement.setAttribute("href", `?page=${innerAnnotationPageNumber}&y=${innerAnnotationDest[3]}`);

                        // This event listener watches out for click events to direct the user to the proper location when clicked.
                        innerAnnotationElement.addEventListener("click",
                            (event) => { onAnnotationClick(event); },
                            { signal: eventAbortController.signal }
                        );
                    } else if(annotationDataObject.url && annotationDataObject.url.startsWith(PERSONAL_WEBSITE_LINK)) {
                        const annotationUrl = annotationDataObject.url;
                        const finalUrl = annotationUrl.substring((PERSONAL_WEBSITE_LINK.length - 1), annotationUrl.length);

                        innerAnnotationElement.setAttribute("href", finalUrl);
                        innerAnnotationElement.setAttribute("target", "_self");
                        innerAnnotationElement.setAttribute("aria-current", "page");

                        // This event listener watches out for click events to direct the user to the proper webpage when clicked.
                        innerAnnotationElement.addEventListener("click",
                            (event) => { onInnerWebsiteAnnotationClick(event); },
                            { signal: eventAbortController.signal }
                        );
                    }
                }
            } else {
                // The annotation layer element for a specific page is hidden if that page does not need an annotation layer.
                addProgressOnPageRender();
                docPages.value[i - 1].showAnnotations = false;
            }
        }

        // This sets that this page is fully rendered on the hosted document webpage.
        addProgressOnPageRender();
    }

    /** @type {Array<Array<Promise>>} A 2D Array of page render tasks. */
    const pageRenderPromises = create2dPromiseArray(numPages, DOCUMENT_RENDER_TASK_PARTITION_SIZE);
    const numPromiseArrays = pageRenderPromises.length;

    // This fills all the numbers in the Array with Promises.
    for(let i = 0; i < numPromiseArrays; i++) {
        const numPromiseForIArray = pageRenderPromises[i].length;
        for(let j = 0; j < numPromiseForIArray; j++) {
            pageRenderPromises[i][j] = renderSingularPage(pageRenderPromises[i][j]);
        }
    }

    // This runs all the arrays of promises.
    for(let k = 0; k < numPromiseArrays; k++) { await Promise.all(pageRenderPromises[k]); }
    documentStore.docLoaded = true;

    // This sets the last page as loaded for the user.
    setEventLocks(false);
    documentStore.setCurrentObservedPage(1);
    await sleep(5);

    sleep(320).then(() => { documentStore.setDocumentLoadedPercent(0); });
    scrollStore.waitForMounted(7000).then(() => { scrollToCurrentPdfDest(); });

    if(renderAborted()) { return; }
    rerenderCanvases();
}

/** This function rerenders the canvases for the PDF. */
async function rerenderCanvases() {
    try {
        resizeTimeout = null;
        const documentSizeUnchanged = (currentDocumentSize.value == documentStore.customPdfWidth);
        const pixelRatioUnchanged = (currentPixelRatio.value == styleStore.recordedDevicePixelRatio);

        if(documentSizeUnchanged && pixelRatioUnchanged) { return; }
        if(renderAbortController != null) { renderAbortController.abort(); }
        renderAbortController = new AbortController();

        currentDocumentSize.value = documentStore.customPdfWidth;
        currentPixelRatio.value = styleStore.recordedDevicePixelRatio;

        /** This function renders a singular canvas  */
        async function renderSingularCanvas(i = 1) {
            if(renderAborted()) { return; }
            const page = await pdfDoc.value.getPage(i);
            const defaultViewport = page.getViewport({ scale: 1 });
            const newPageScale = roundNumber((currentDocumentSize.value / defaultViewport.width), 5);

            const viewport = page.getViewport({ scale: newPageScale });
            const pageElement = getPageElement(i);

            pageElement.setAttribute(CUSTOM_PDFJS_RAW_WIDTH_ATTRIBUTE, String(defaultViewport.width));
            pageElement.setAttribute(CUSTOM_PDFJS_RAW_HEIGHT_ATTRIBUTE, String(defaultViewport.height));
            pageElement.style.setProperty(PDFJS_SCALE_CSS_PROPERTY, String(newPageScale));

            /** @type {HTMLCanvasElement} This is the canvas element that stores the image layer of a rendered PDF page. */
            var canvas = document.getElementById("pdf_canvas_" + i);
            var context = canvas.getContext("2d");

            context.imageSmoothingEnabled = true;
            context.imageSmoothingQuality = 'high';

            canvas.width = Math.floor(viewport.width * currentPixelRatio.value);
            canvas.height = Math.floor(viewport.height * currentPixelRatio.value);
            canvas.style.width = 'var(--mohit-custom-pdf-width)';
            canvas.style.height =  'var(--mohit-custom-pdf-height)';

            const canvasRenderTask = page.render({
                canvasContext: context,
                transform: [currentPixelRatio.value, 0, 0, currentPixelRatio.value, 0, 0],
                viewport: viewport
            });

            if(renderAborted()) { return; }
            await canvasRenderTask.promise;
        }

        /** @type {Array<Array<Promise>>} A 2D Array of page render tasks. */
        const pageRenderPromises = create2dPromiseArray(pages.value, DOCUMENT_RENDER_TASK_PARTITION_SIZE);
        const numPromiseArrays = pageRenderPromises.length;

        // This fills all the numbers in the Array with Promises.
        for(let i = 0; i < numPromiseArrays; i++) {
            const numPromiseForIArray = pageRenderPromises[i].length;
            for(let j = 0; j < numPromiseForIArray; j++) {
                pageRenderPromises[i][j] = renderSingularCanvas(pageRenderPromises[i][j]);
            }
        }

        // This runs all the arrays of promises.
        for(let k = 0; k < numPromiseArrays; k++) { await Promise.all(pageRenderPromises[k]); }
    } catch(e) {}
}

/** This function checks if the render abort signal has been sent or not. */
function renderAborted() {
    const newStatus = ((renderAbortController == null) ? false : renderAbortController.signal.aborted);
    if(newStatus) { documentStore.setDocumentLoadedPercent(0); }
    return newStatus;
}

/**
 * This sets the event locks for the webpage based on when the document viewer is initially rendering.
 * @param {Boolean} status The new status of the locks.
 */
function setEventLocks(status = false) {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    styleStore.setHideOverflowArray(HideOverflow.LOADING_DOCUMENT, status);
    scrollStore.setScrollLockArray(LockScroll.LOADING_DOCUMENT, status);
}

/** This function resizes all necessary components for the PDF Viewer when called. */
function resizePdfViewer() {
    if(resizeTimeout != null) { clearTimeout(resizeTimeout); }
    resizeTimeout = setTimeout(() => { rerenderCanvases(); }, 250);
}

/** This function uses client rects to check which page is most visible.  */
function setVisiblePageManually() {
    if(!checkWebpageVisible()) { return; }
    const renderedPages = pageRefs.value;
    const viewportHeight = styleStore.viewportHeight;

    var newBestPageRatio = 0;
    var newObservedPage = 1;

    for(let i = 0; i < renderedPages.length; i++) {
        if(newBestPageRatio == 1) { continue; }
        const pageElementRect = renderedPages[i].getBoundingClientRect();
        if(!Boolean(pageElementRect)) { continue; }

        const rectTop = Math.max(pageElementRect.top, 0);
        const rectBottom = Math.min(pageElementRect.bottom, viewportHeight);

        if(rectTop > viewportHeight || rectBottom < 0) { continue; }
        const pageRatio = (Math.abs(rectBottom - rectTop) / pageElementRect.height);
        const roundedPageRatio = roundNumber(clampNumber(Number(pageRatio), 0, 1), 2);

        if(newBestPageRatio < roundedPageRatio) {
            newBestPageRatio = roundedPageRatio;
            newObservedPage = (i + 1);
        }
    }

    bestPageRatio = newBestPageRatio;
    documentStore.setCurrentObservedPage(newObservedPage);
}

/**
 * This function uses Vue Router to navigate to internal pages on a inner link click.
 * @param {PointerEvent} event The click event emitted by the pointer event that was clicked.
 */
function onInnerWebsiteAnnotationClick(event) {
    try {
        /** @type {HTMLAnchorElement} The element that was clicked on. */
        const element = event.target;
        if(!element || event.defaultPrevented || (element.getAttribute('target') === '_blank')) { return; }
        if(webData.checkActionCtrlOrMeta(event, true) || event.shiftKey) { return; }

        event.preventDefault();
        router.push(element.getAttribute("href"));
    } catch(e) {
        if(import.meta.dev) { console.error(e); }
    }
}

/**
 * This function scrolls to a specific page on an annotation internal link click.
 * @param {PointerEvent} event The click event emitted by the pointer event that was clicked.
 */
function onAnnotationClick(event) {
    try {
        // This ensures that clicking on the annotation does not trigger its own scroll functionality.
        event.preventDefault();

        /** @type {HTMLAnchorElement} The element that was clicked on. */
        const element = event.target;
        const dest = JSON.parse(element.getAttribute(CUSTOM_PDFJS_DEST_ATTRIBUTE));

        if(!dest) { return; }
        const pageNumber = parseInt(element.getAttribute(CUSTOM_PDFJS_PAGE_NUMBER_ATTRIBUTE));

        if(dest[1].name !== "XYZ") {
            documentStore.scrollToPage(pageNumber);
        } else {
            const route = router.currentRoute.value;
            router.push({ path: route.path, hash: "", query: { ...route.query, page: pageNumber, y: dest[3] }});
        }
    } catch(e) {
        if(import.meta.dev) { console.error(e); }
    }
}

/**
 * This event should trigger whenever someone right clicks on a rendered PDF.
 * @param {PointerEvent} event The event fired by the action.
 * @param {Number} pageNum The number of the page that was clicked on.
 */
async function onPdfContextMenu(event, pageNum = 1) {
    /** @type {HTMLElement} The element that was clicked on. */
    const element = event.target;
    const selection = window.getSelection();
    const selectedText = (selection ? selection.toString().trim() : "");

    // If the user does not right click on selected text or a link or holds the control key down, this function does nothing.
    if(webData.checkActionCtrlOrMeta(event, false) || element.closest("a")) { return; }
    if(selection && selectedText.length > 0 && selection.containsNode(element, true)) { return; }

    // This opens the custom hosted document context menu.
    event.preventDefault();
    if(documentStore.contextMenuPageNumber > 0 && pageNum != 0) {
        documentStore.setContextMenuPageNumber(0);
        sleep(100).then(() => { documentStore.setContextMenuPageNumber(pageNum); });
    } else {
        documentStore.setContextMenuPageNumber(pageNum);
    }
}

/**
 * This function has the website scroll to a specific destination in the PDF.
 * @param {Number} pageNumber The page number to scroll to.
 * @param {Number} y The Y coordinate in the page to scroll to.
 */
function scrollToPdfDest(pageNumber = 1, y = 0) {
    if(!documentStore.checkValidPageNumber(pageNumber) || y < 0) { return; }
    const pageElement = getPageElement(pageNumber);
    const destY = (Math.abs(y - parseFloat(pageElement.getAttribute(CUSTOM_PDFJS_RAW_HEIGHT_ATTRIBUTE))));
    const destScalar = parseFloat(getComputedStyle(pageElement).getPropertyValue(PDFJS_SCALE_CSS_PROPERTY));

    const destPixels = (((destY * destScalar) - (fullScreenSet.value ? 20 : 90)) / styleStore.cssToWindowHeightRatio);
    const top = (pageElement.getBoundingClientRect().top + getScrollY() + destPixels);
    scrollStore.scrollToTarget(top);
}

/** This function lets the user scroll to the current PDF Destination using the URL. */
async function scrollToCurrentPdfDest() {
    try {
        const linkUrl = new URL(router.currentRoute.value.fullPath.substring(1), PERSONAL_WEBSITE_LINK);
        const searchParams = linkUrl.searchParams;
        const hashPageNumber = parseInt(linkUrl.hash.replaceAll("#page_", ""));

        const pageQuery = (searchParams.has("page") ? parseInt(searchParams.get("page")) : NaN);
        const validPageQuery = !Number.isNaN(pageQuery);
        const yQuery = (searchParams.has("y") ? parseFloat(searchParams.get("y")) : NaN);

        if(linkUrl.hash === "#footer" || linkUrl.hash === "#webpages") {
            scrollStore.scrollToId("footer");
        } else if(validPageQuery && !Number.isNaN(yQuery)) {
            scrollToPdfDest(pageQuery, yQuery);
        } else if(validPageQuery) {
            router.push(router.currentRoute.value.path + "#page_" + String(pageQuery));
        } else if(!Number.isNaN(hashPageNumber) && documentStore.checkValidPageNumber(hashPageNumber)) {
            scrollStore.scrollToId("page_" + String(hashPageNumber));
        } else {
            scrollStore.scrollToTop(false);
        }
    } catch(e) {
        if(import.meta.dev) { console.error(e); }
    }
}

/**
 * This function opens the share popup.
 * @param {Number} pageNum The page number.
 */
function openShare(pageNum = 1) {
    var path = router.currentRoute.value.path.substring(1);
    if(path.endsWith("/")) { path = path.substring(0, path.length - 1); }
    useWebsiteDataStore().setQRCodePopup(PERSONAL_WEBSITE_LINK + path + "/#page_" + pageNum);
}
</script>