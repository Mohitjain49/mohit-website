import Mohit_Jain_Resume from "/Mohit_Jain_Resume.pdf";
import Generative_Artificial_Intelligence_Transforming_Industries_Research_Paper from "/Generative_Artificial_Intelligence_Transforming_Industries_Research_Paper.pdf";
import Create_Github_Repo from "/Create_Github_Repo.pdf";

import workerSrcUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import pdfViewerStyles from 'pdfjs-dist/legacy/web/pdf_viewer.css?inline';

import { ofetch } from 'ofetch';
import prettyBytes from "pretty-bytes";

const DOCUMENT_ACTION_CURSORS = ["pointer", "wait", "var(--checkmark-cursor)", "not-allowed", "not-allowed", "not-allowed"];
const PRINT_IFRAME_ID = "mohit-doc-customPrint";
const USE_CLIENT_RECT_RESIZE_FALLBACK = false;

export const RENDERED_PDF_CLASS_NAME = "mohit-rendered-pdf";
export const DOCUMENT_DOWNLOAD_BASE_ICON = "fa-file-download";
export const DOCUMENT_SAVE_BASE_ICON = "fa-floppy-disk";
export const DOCUMENT_SHARE_BASE_ICON = "fa-share";
export const DOCUMENT_PRINT_BASE_ICON = "fa-print";

const DOCUMENT_DOWNLOAD_ACTION_TITLES = ["Download Document", "Downloading Document...", "Document Downloaded!", "Error While Downloading Document."];
const DOCUMENT_SAVE_ACTION_TITLES = ["Save Document", "Saving Document...", "Document Saved!", "Error While Saving Document.", "Save Timed Out.", "Save Canceled."];
const DOCUMENT_SHARE_ACTION_TITLES = ["Share Document", "Sharing Document...", "Document Shared!", "Error While Sharing Document."];
const DOCUMENT_PRINT_ACTION_TITLES = ["Print Document", "Printing Document...", "Document Printed!", "Error While Printing Document.", "Print Timed Out."];
const DOCUMENT_CUSTOM_PRINT_CANCEL_TITLE = "Printing Document. Click Here To Cancel.";

export const DOCUMENT_ACTION_PENDING = 1;
export const DOCUMENT_RENDER_TASK_PARTITION_SIZE = 10;

export const DEFAULT_PDF_MAX_WIDTH = 850;
export const DEFAULT_PDF_MIN_WIDTH = 320;
export const PDF_LETTER_SCALE = 1.295;

/** This store manages multiple files and documents (not to be confused with the Document Object Model) that I showcase on my website. */
export const useDocumentStore = defineStore("document-store", () => {
    const PDF_WIDTH_CSS_PROPERTY = "--mohit-custom-pdf-width";
    const PDF_HEIGHT_CSS_PROPERTY = "--mohit-custom-pdf-height";

    var GOOGLE_CLOUD_OAUTH_CLIENT_ID = "";
    var GOOGLE_DRIVE_PICKER_DEVELOPER_KEY = "";
    var GOOGLE_DRIVE_PICKER_APP_ID = "";

    /** These are the hosted documents used to set the document pages. */
    const hostedDocuments = [
        useHostedDocument("/resume", Mohit_Jain_Resume, "Mohit_Jain_Resume", ".pdf", PERSONAL_RESUME_LINK),
        useHostedDocument("/create-github-repo", Create_Github_Repo, "Create_Github_Repo", ".pdf", CREATE_GITHUB_REPO_DOC_LINK),
        useHostedDocument(GEN_AI_APPLICATIONS_PAPER_ROUTE, Generative_Artificial_Intelligence_Transforming_Industries_Research_Paper,
            "Generative_Artificial_Intelligence_Transforming_Industries_Research_Paper", ".pdf", GEN_AI_APPLICATIONS_PAPER_LINK
        )
    ];

    const router = useRouter();
    const webData = useWebsiteDataStore();
    const resumeStore = useResumeStore();
    const styleStore = useStyleStore();
    const scrollStore = useScrollStore();
    const fullScreenStore = useFullScreenStore();

    const SCRIPT_TAG_OPTIONS = { async: true, defer: true, immediate: false, manual: true }
    const googleAccountsTag = useScriptTag("https://accounts.google.com/gsi/client", (el) => { initGoogleTokenClient(); }, SCRIPT_TAG_OPTIONS);
    const googleApiTag = useScriptTag("https://apis.google.com/js/api.js", (el) => { initGooglePickerAPI(); }, SCRIPT_TAG_OPTIONS);

    /** @type {AbortController} This abort controller manages the event listeners fired when the page resizes. */
    var pdfDimensionsController = null;

    /** @type {AbortController} This abort controller manages custom event listeners related to the Google Picker API UI. */
    var googlePickerEventsController = null;
    var chooseGoogleDriveFolderForUpload = false;

    /** @type {AbortController} This abort controller manages the event listeners fired when the user focuses on the window. */
    var windowFocusAbortController = null;

    /** @type {google.picker.Picker} This is the picker instance used for uploading a document to a google drive. */
    var googleDrivePickerInstance = null;
    var googleTokenClient = { requestAccessToken: () => {} };
    var googleAPIAccessToken = "";

    const googleDriveOptAvailable = ref(0);
    const googleDriveUploadSupported = ref(false);
    const googleDrivePickerAPILoaded = ref(false);
    const googleDriveOptionAvailable = computed(() => { return (googleDriveOptAvailable.value >= 0); });

    const mounted = ref(false);
    const mounting = ref(false);
    const docLoaded = ref(false);
    const docTotalPages = ref(0);
    const docLoadedPct = ref(0);
    const showPrintCover = ref(false);

    const currentObservedPage = ref(-1);
    const contextMenuPageNumber = ref(0);
    const documentTopBarVisible = ref(false);

    const workerSrcAdded = ref(false);
    const fsStateChanging = ref(false);
    const browserPdfViewerPresent = ref(false);
    const onFirefox = ref(false);
    const onSafari = ref(false);
    const iframeSupported = ref(false);
    const windowSizeWatchersEnabled = ref(false);
    const documentScrollEventListenerEnabled = ref(false);

    const customPdfWidth = ref(DEFAULT_PDF_MAX_WIDTH);
    const customPdfMaxWidth = ref(DEFAULT_PDF_MAX_WIDTH);
    const customPdfMinWidth = ref(DEFAULT_PDF_MIN_WIDTH);
    const customPdfHeight = ref(1035);
    const customPdfScaleFactor = ref(1.295);

    /** @type {HTMLIFrameElement} This variable stores the iframe element used for printing a document. */
    var printIFrame = null;
    var printCoverCloseTimeout = null;
    var printCoverCloseInProgress = false;

    /** @type {HTMLIFrameElement} This variable stores the styling element used for applying the PDF.js stylesheet. */
    var pdfViewerStyleBlock = null

    /** @type {AbortController} This abort controller manages aborting the render print IFrame task when necessary. */
    var renderIFrameController = null;

    const documentDownloadStatus = ref(0);
    const documentSaveStatus = ref(0);
    const documentPrintStatus = ref(0);
    const documentCustomPrintStatus = ref(0);
    const documentShareStatus = ref(0);

    const customPrintRenderProgress = ref(0);
    const firstCustomPrintRender = ref(false);

    const documentUploadToGoogleDriveStatus = ref(0);
    const documentUploadToGoogleDriveCanceled = ref(false);

    const routePath = computed(() => { return router.currentRoute.value.path; });
    const onDocumentRoute = computed(() => { return (-1 != currentDocumentRoute.value); });

    const currentDocumentRoute = computed(() => { return hostedDocuments.findIndex((item) => { return item.checkPath(routePath.value) }); });
    const currentDocumentBlobCreated = computed(() => { return (onDocumentRoute.value ? hostedDocuments[currentDocumentRoute.value].blobCreated.value : false); });
    const currentDocumentObjectUrl = computed(() => { return (onDocumentRoute.value ? hostedDocuments[currentDocumentRoute.value].objectUrl.value : ""); });
    const currentDocumentFileSize = computed(() => { return (onDocumentRoute.value ? hostedDocuments[currentDocumentRoute.value].fileSize.value : ""); });
    const currentDocumentMetadataParsed = computed(() => { return (onDocumentRoute.value ? hostedDocuments[currentDocumentRoute.value].metadataParsed.value : false); });
    const currentDocumentPrintHtmlCreated = computed(() => { return (onDocumentRoute.value ? hostedDocuments[currentDocumentRoute.value].printHtmlCreated.value : false); });

    const documentLink = computed(() => { return (onDocumentRoute.value ? hostedDocuments[currentDocumentRoute.value].link.value : ""); });
    const showDocumentViewer = computed(() => { return (windowSizeWatchersEnabled.value && currentDocumentBlobCreated.value); });

    const onResumeRoute = computed(() => { return hostedDocuments[0].onRoute.value; });
    const onCreateGithubRepoRoute = computed(() => { return hostedDocuments[1].onRoute.value; });
    const onResearchPaperRoute = computed(() => { return hostedDocuments[2].onRoute.value; });

    const downloadTitle = computed(() => {
        const downloadInt = documentDownloadStatus.value;
        return (DOCUMENT_DOWNLOAD_ACTION_TITLES[downloadInt] + ((downloadInt == 0) ? (" (" + currentDocumentFileSize.value + ")") : ""));
    });
    const saveDocTitle = computed(() => {
        const saveInt = documentSaveStatus.value;
        return (DOCUMENT_SAVE_ACTION_TITLES[saveInt] + ((saveInt == 0) ? (" (" + currentDocumentFileSize.value + ")") : ""));
    });
    const shareTitle = computed(() => {
        const shareInt = documentShareStatus.value;
        return (DOCUMENT_SHARE_ACTION_TITLES[shareInt] + ((shareInt == 0) ? (" (" + currentDocumentFileSize.value + ")") : ""));
    });
    const printTitle = computed(() => {
        const printInt = documentPrintStatus.value;
        return (DOCUMENT_PRINT_ACTION_TITLES[printInt] + ((printInt == 0) ? (" (Browser)") : ""));
    });
    const customPrintTitle = computed(() => {
        const customPrintInt = documentCustomPrintStatus.value;
        const customPrintAvailable = (customPrintInt == 0);

        const defaultTitleEnd = ((browserPdfViewerPresent.value && customPrintAvailable) ? (" (Standard)") : "");
        const progressTitleEnd = ((!currentDocumentPrintHtmlCreated.value && customPrintInt == 1) ? DOCUMENT_CUSTOM_PRINT_CANCEL_TITLE : "");
        return ((progressTitleEnd.length > 0) ? progressTitleEnd : (DOCUMENT_PRINT_ACTION_TITLES[customPrintInt] + defaultTitleEnd));
    });

    const uploadToGoogleDriveIconNumber = computed(() => {
        const loadingScripts = (googleDriveOptAvailable.value == DOCUMENT_ACTION_PENDING);
        return (loadingScripts ? DOCUMENT_ACTION_PENDING : documentUploadToGoogleDriveStatus.value);
    });
    const printCursor = computed(() => {
        if(documentCustomPrintStatus.value > 0) { return { cursor: "not-allowed" }; }
        return { cursor: (DOCUMENT_ACTION_CURSORS[documentPrintStatus.value] ?? "pointer") };
    });
    const customPrintCursor = computed(() => {
        if(documentPrintStatus.value > 0) { return { cursor: "not-allowed" }; }
        const waitCursor = (currentDocumentPrintHtmlCreated.value ? "wait" : "progress");
        return { cursor: (customPrintPending.value ? waitCursor : (DOCUMENT_ACTION_CURSORS[documentCustomPrintStatus.value] ?? "pointer")) }
    });

    const customPrintPending = computed(() => { return (documentCustomPrintStatus.value == DOCUMENT_ACTION_PENDING); });
    const anyPrintUnavailable = computed(() => { return (documentPrintStatus.value > 0 || documentCustomPrintStatus.value > 0); });

    /**
     * ---------------------------------------------------------------------------
     * These functions are for fetching and exporting files present on my website.
     * ---------------------------------------------------------------------------
     */

    /** This function downloads a document for the visitor to see. */
    async function downloadDoc() {
        if(documentDownloadStatus.value != 0) { return; }
        documentDownloadStatus.value = 1;

        try {
            const documentFile = getCurrentPDFObject();
            if(!documentFile) { throw new Error("Document Does Not Exist."); }
            const link = document.createElement('a');

            link.href = documentFile.url;
            link.download = (documentFile.name + documentFile.suffix);
        
            link.click();
            link.remove();
            documentDownloadStatus.value = 2;
        } catch(e) {
            documentDownloadStatus.value = 3;
        } finally {
            setTimeout(() => { documentDownloadStatus.value = 0; }, 3000);
        }
    }

    /** This function opens a "Save File Picker" so the user can save my document at their preferred location. */
    async function saveDoc() {
        if(!webData.saveAsSupported || fsStateChanging.value || documentSaveStatus.value != 0) { return; }
        documentSaveStatus.value = 1;

        try {
            const documentFile = getCurrentPDFObject();
            if(!documentFile) { throw new Error("Document Does Not Exist."); }
            await exitDocumentFullScreen();

            const saveHandle = await window.showSaveFilePicker({
                suggestedName: documentFile.name,
                types: [{ description: "PDF Document", accept: { 'application/pdf': ['.pdf'] } }]
            });

            const writable = await saveHandle.createWritable();
            await writable.write(documentFile.blob);
            await writable.close();

            // Sets the action as completed.
            documentSaveStatus.value = 2;
        } catch(err) {
            /** @type {Error} The error made by canceling the save. */
            const newErr = err;
            documentSaveStatus.value = ((newErr.name && newErr.name === "AbortError") ? 5 : 3);
        } finally {
            setTimeout(() => { documentSaveStatus.value = 0; }, 3000);
        }
    }

    /** This function shares the document with someone using the OS's built in share popup. */
    async function shareDoc() {
        if(!webData.shareSupported || fsStateChanging.value || documentShareStatus.value != 0) { return; }
        documentShareStatus.value = 1;

        try {
            const documentFile = getCurrentPDFObject();
            if(!documentFile) { throw new Error("Document Does Not Exist."); }

            await exitDocumentFullScreen();
            await webData.shareFile(new File([documentFile.blob], (documentFile.name + documentFile.suffix), { type: 'application/pdf' }));
            documentShareStatus.value = 2;
        } catch(e) {
            documentShareStatus.value = 3;
        } finally {
            setTimeout(() => { documentShareStatus.value = 0; }, 3000);
        }
    }

    /**
     * This function should run every time the user presses a key on their keyboard while on a Hosted Document Page.
     * @param {KeyboardEvent} event The Keyboard Event.
     */
    function onHostedDocumentPageKeydown(event = null) {
        try {
            if(!event || webData.showSharePopup || !currentDocumentBlobCreated.value) { return; }
            if(!event.key || !webData.checkActionCtrlOrMeta(event, false) || event.repeat) { return; }
            const keyLetter = event.key.toLowerCase();

            if(keyLetter === "p" && !event.shiftKey) {
                event.preventDefault();
                printDoc(!event.altKey, true);
                openHostedDocumentMenuOnKeydown(true);
            } else if(keyLetter === "s") {
                if(webData.saveAsSupported && (event.shiftKey || event.altKey)) {
                    event.preventDefault();
                    saveDoc();
                    openHostedDocumentMenuOnKeydown(true);
                } else {
                    event.preventDefault();
                    downloadDoc();
                    openHostedDocumentMenuOnKeydown(false);
                }
            }
        } catch(e) {
            if(import.meta.dev) { console.error(e); }
        }
    }

    /**
     * This function opens the hosted document menu on a keydown file command like "CTRL + S".
     * @param {Boolean} checkFullScreen If true, the menu will not open if if the website is in full screen mode.
     */
    function openHostedDocumentMenuOnKeydown(checkFullScreen = false) {
        scrollStore.waitForAutoScroll().then(() => {
            if(documentTopBarVisible.value || (checkFullScreen && fullScreenStore.fullScreenSet)) { return; }
            webData.setMenuOpen(DOCUMENT_MENU, false);
        }).catch((e) => {  });
    }

    /** This function returns the PDF Object the website is currently using. */
    function getCurrentPDFObject() {
        if(!onDocumentRoute.value) { return null; }
        const docActive = hostedDocuments[currentDocumentRoute.value];
        return { blob: docActive.blob.value, url: docActive.objectUrl.value, name: docActive.name, suffix: docActive.suffix }
    }

    /**
     * ---------------------------------------------------------------------------------
     * These functions are made for letting users print a hosted document on my website.
     * ---------------------------------------------------------------------------------
     */

    /**
     * This function opens the browser's print popup so the user can print a document.
     * @param {Boolean} customPrint If true, this function forces the website to render the PDF into images instead of using the PDF Viewer.
     * @param {Boolean} usePrintCover If true, this function use a print cover to force a default cursor and no element title while the print dialog is open.
     */
    async function printDoc(customPrint = false, usePrintCover = true) {
        if(!iframeSupported.value || fsStateChanging.value) { return; }
        if(documentPrintStatus.value != 0 || documentCustomPrintStatus.value != 0) { return; }

        const printActionString = ((!browserPdfViewerPresent.value || customPrint) ? "custom" : "standard");
        var cancelTimeout = false;
        setPrintActionNumbers(printActionString, 1); // Sets the specified print action to "Pending".

        try {
            const documentFile = getCurrentPDFObject();
            const currentDocumentRouteNumber = currentDocumentRoute.value;
            if(!documentFile || currentDocumentRouteNumber == -1) { throw new Error("Document Does Not Exist."); }

            await exitDocumentFullScreen();
            await removePrintIFrame(true);

            if(printActionString === "standard") {
                printIFrame = await createIFrameForPrint({ id: PRINT_IFRAME_ID, attribute: "src", value: documentFile.url });
            } else if(hostedDocuments[currentDocumentRouteNumber].printHtmlCreated.value) {
                const printHtmlText = await hostedDocuments[currentDocumentRouteNumber].printHtml.value.text();
                printIFrame = await createIFrameForPrint({ id: PRINT_IFRAME_ID, attribute: "srcdoc", value: printHtmlText });
            } else {
                setRenderIFrameController(true);
                firstCustomPrintRender.value = true;

                // Creates the custom HTML and saves it if the print function has not been called before.
                // This setup also records the progress of the render to display to the user.
                printIFrame = await new Promise(async(resolve) => {
                    var msPassed = 0;
                    var renderComplete = false;

                    renderCustomPrintIframe(documentFile.url,
                        renderIFrameController.signal,
                        (item) => {
                            renderComplete = false;
                            resolve(item);
                        },
                        (item = 0) => {
                            customPrintRenderProgress.value = roundNumber(item, 2);
                            msPassed = 0;
                        }
                    );

                    while(msPassed < 25000 && !renderComplete) {
                        await sleep(50);
                        msPassed += 50;
                    }

                    // This resolves the Print IFrame as null if no pregress was made in rendering it over the last 25 seconds.
                    if(!renderComplete) {
                        setRenderIFrameController(false);
                        resolve(null);
                    }
                });

                if(printIFrame != null) {
                    await sleep(250);
                    const printIFrameDocument = (printIFrame.contentDocument || printIFrame.contentWindow.document);
                    hostedDocuments[currentDocumentRouteNumber].setPrintHtml(printIFrameDocument.documentElement.outerHTML);
                    setRenderIFrameController(false);
                }
            }

            if((printIFrame != null) && (currentDocumentRouteNumber == currentDocumentRoute.value) && !webData.showSharePopupImmediate) {
                // This triggers the print function at the end to open the popup.
                if(usePrintCover) {
                    showPrintCover.value = true;
                    await waitTwoFrames();
                }

                const printIFrameWin = printIFrame.contentWindow;
                printIFrameWin.focus();
                printIFrameWin.print();

                if(printActionString === "standard") { await sleep(500); }
                setPrintActionNumbers(printActionString, 2);
            } else {
                // This removes the print IFrame if the user performs an action that aborts the print functionality.
                cancelTimeout = true;
                await removePrintIFrame(true);
                setPrintActionNumbers("both", 0);
            }
        } catch(e) {
            if(import.meta.dev) { console.error(e); }
            setPrintActionNumbers(printActionString, ((e.message === "Timeout Error") ? 4 : 3));
        } finally {
            if(!cancelTimeout) { setTimeout(() => { setPrintActionNumbers("both", 0); }, 3000); }
        }
    }

    /**
     * This function manages when the user clicks on the "Custom Print" Action.
     * @param {PointerEvent} event This is the event fired by clicking on the button to print the hosted document.
     */
    async function callCustomPrint(event = null) {
        if(customPrintPending.value && !currentDocumentPrintHtmlCreated.value) {
            try { setRenderIFrameController(false); } catch(e) {}
        } else {
            await printDoc(true, (event && event.pointerType === "mouse"));
        }
    }

    /**
     * This function manages when the user clicks on the "Browser Print" Action.
     * @param {PointerEvent} event This is the event fired by clicking on the button to print the hosted document.
     */
    async function callBrowserPrint(event = null) {
        await printDoc(false, (event && event.pointerType === "mouse"));
    }

    /**
     * This helper function sets the print action numbers.
     * @param {"both" | "custom" | "standard" | "none"} type The Print Action type to set.
     * @param {Number} value The value to give the specified print action.
     */
    function setPrintActionNumbers(type = "both", value = 0) {
        if(!type || (!value && value !== 0) || typeof type !== "string" || typeof value !== "number") { return; }
        type = type.toLowerCase();

        if(type === "both") {
            documentCustomPrintStatus.value = value;
            documentPrintStatus.value = value;
        } else if(type === "custom") {
            documentCustomPrintStatus.value = value;
        } else if(type === "standard") {
            documentPrintStatus.value = value;
        }
    }

    /**
     * This function sets a new status for the render IFrame controller.
     * @param {Boolean} status The new status of the Abort Controller.
     */
    function setRenderIFrameController(status = false) {
        if(!import.meta.client) { return; }
        if(renderIFrameController != null) { renderIFrameController.abort(); }

        if(status) {
            renderIFrameController = new AbortController();
            renderIFrameController.signal.addEventListener("abort", () => {
                firstCustomPrintRender.value = false;
                customPrintRenderProgress.value = 0;
            }, { once: true });
        } else {
            renderIFrameController = null;
        }
    }

    /**
     * This function removes the print iframe from the DOM.
     * @param {Boolean} bypassChecks If true, this deletes the print iframe without checking if it should not be deleted,
     *      otherwise it waits for ten seconds for the checks to pass.
     * @returns A boolean indicating whether deleting the iframe was successful or not.
     */
    async function removePrintIFrame(bypassChecks = false) {
        try {
            await new Promise(async (resolve, reject) => {
                if(bypassChecks) { return resolve("Bypassed"); }
                if(!anyPrintUnavailable.value) { return resolve("Passed"); }
                var msPassed = 0;

                while(msPassed < 10000 && anyPrintUnavailable.value) {
                    await sleep(50);
                    msPassed += 50;
                }

                if(!anyPrintUnavailable.value) {
                    return resolve("Passed");
                } else {
                    return reject("Checks Not Passed");
                }
            });

            if(printIFrame != null) { document.body.removeChild(printIFrame); }
            printIFrame = null;
            return true;
        } catch(e) {
            if(import.meta.dev) { console.error(e); }
            return false;
        }
    }

    /** This function hides the print cover after the user interacts with it. */
    function hidePrintCover() {
        if(printCoverCloseInProgress || documentPrintStatus.value == 1 || documentCustomPrintStatus.value == 1) { return; }
        if(printCoverCloseTimeout != null) { clearTimeout(printCoverCloseTimeout); }
        printCoverCloseInProgress = true;

        printCoverCloseTimeout = setTimeout(() => {
            showPrintCover.value = false;
            printCoverCloseTimeout = null;
            printCoverCloseInProgress = false;
        }, 250);
    }

    /** This forcibly removes the print cover. */
    function forceRemovePrintCover() {
        showPrintCover.value = false;
        if(printCoverCloseTimeout != null) { clearTimeout(printCoverCloseTimeout); }
        printCoverCloseTimeout = null;
        printCoverCloseInProgress = false;
    }

    /**
     * ----------------------------------------------------------------------------------------
     * These functions are used for saving a document Here To the user's personal Google Drive.
     * ----------------------------------------------------------------------------------------
     */

    /** This function opens a view that lets the user pick the folder they want to upload my document to. */
    async function openGoogleDrivePicker() {
        await scrollStore.scrollToTop(true);
        await nextTick();
        await nextTick();
        styleStore.setHideOverflowArray(HideOverflow.GOOGLE_DRIVE_PICKER, true);

        const docsView = new google.picker.DocsView(google.picker.ViewId.FOLDERS)
            .setIncludeFolders(true)
            .setSelectFolderEnabled(true)
            .setOwnedByMe(true);

        googleDrivePickerInstance = new google.picker.PickerBuilder()
            .addView(docsView)
            .setTitle("Select The Folder Where You Will Save The Document In.")
            .setOAuthToken(googleAPIAccessToken)
            .setDeveloperKey(GOOGLE_DRIVE_PICKER_DEVELOPER_KEY)
            .setCallback((data) => { googleDrivePickerCallback(data); })
            .setAppId(GOOGLE_DRIVE_PICKER_APP_ID)
            .build();

        // Displays the Google Drive Picker to the user.
        await nextTick();
        googleDrivePickerInstance.setVisible(true);
    }

    /**
     * This function is a callback that is performed once the user performs an action on the google drive picker UI.
     * @param {Object} data The data received by the picker to use for the callback.
     * @param {"loaded" | "cancel" | "picked"} data.action The type of action the user took to save the file.
     */
    function googleDrivePickerCallback(data = { action: "loaded" }) {
        try {
            if(data.action === "loaded") {
                scrollStore.scrollToTop(true);
                styleStore.setHideOverflowArray(HideOverflow.GOOGLE_DRIVE_PICKER, true);

                if(googlePickerEventsController != null) { googlePickerEventsController.abort(); }
                googlePickerEventsController = new AbortController();

                const signal = googlePickerEventsController.signal;
                window.addEventListener("resize", () => { sleep(100).then(() => { repositionGoogleDrivePicker(); }); }, { signal });
                window.addEventListener("animation-resize", () => { repositionGoogleDrivePicker(); }, { signal });

                repositionGoogleDrivePicker();
                sleep(150).then(() => { repositionGoogleDrivePicker(); });
            } else if(data.action === "cancel") {
                closeGooglePicker(true);
            } else if(data.action === "picked") {
                closeGooglePicker(false);
                const firstFolder = data.docs[0];

                if(firstFolder.type === "folder" && typeof firstFolder.id === "string") {
                    uploadDocToGoogleDrive(firstFolder.id);
                }
            }
        } catch(e) {
            if(import.meta.dev) { console.error(e); }
        }
    }

    /** This function repositions the google drive picker and accounts for the dynamic zoom factor. */
    function repositionGoogleDrivePicker() {
        try {
            /** @type {HTMLCollectionOf<HTMLElement>} This collection should contain the picker dialog box that needs to be positioned. */
            const pickerDialogElements = document.getElementsByClassName("picker-dialog");

            for(let i = 0; i < pickerDialogElements.length; i++) {
                const element = pickerDialogElements[i];
                element.style.left = (String((styleStore.cssViewportWidth - element.clientWidth) / 2) + "px");
                element.style.top = (String((styleStore.cssViewportHeight - element.clientHeight) / 2) + "px");
            }
        } catch(e) {
            if(import.meta.dev) { console.error(e); }
        }
    }

    /**
     * This function closes the google picker if it is open.
     * @param {Boolean} canceled If true, the google picker is being canceled on purpose by the user.
     */
    function closeGooglePicker(canceled = true) {
        try {
            if(googlePickerEventsController != null) { googlePickerEventsController.abort(); }
            if(googleDrivePickerInstance != null) { googleDrivePickerInstance.dispose(); }
        } finally {
            googlePickerEventsController = null;
            googleDrivePickerInstance = null;
            styleStore.setHideOverflowArray(HideOverflow.GOOGLE_DRIVE_PICKER, false);

            if(canceled) {
                nextTick(() => { webData.setMenuOpen(DOCUMENT_MENU, false); });
                documentUploadToGoogleDriveCanceled.value = true;
                setTimeout(() => { documentUploadToGoogleDriveCanceled.value = false; }, 3000);
            }
        }
    }

    /**
     * This function shares the document with someone using the OS's built in share popup.
     * @param {String} folderId The ID of the google drive folder to save the document in.
     *      If this is blank, it saves the document to the user's "My Drive".
     */
    async function uploadDocToGoogleDrive(folderId = "") {
        documentUploadToGoogleDriveStatus.value = 1;
        chooseGoogleDriveFolderForUpload = false;

        try {
            webData.setMenuOpen(DOCUMENT_MENU, false);
            const documentFile = getCurrentPDFObject();
            const form = new FormData();

            const metadata = { name: documentFile.name, mimeType: 'application/pdf' }
            if(folderId !== "") { metadata.parents = [folderId]; }

            form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
            form.append('file', documentFile.blob);

            const GOOGLE_API_LINK = "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart";
            const headers = new Headers({ 'Authorization': 'Bearer ' + googleAPIAccessToken });

            await ofetch.raw(GOOGLE_API_LINK, { method: 'POST', headers, body: form });
            documentUploadToGoogleDriveStatus.value = 2;
        } catch(e) {
            documentUploadToGoogleDriveStatus.value = 3;
        } finally {
            setTimeout(() => { documentUploadToGoogleDriveStatus.value = 0; }, 3000);
        }
    }

    /**
     * This function requests the google token client to upload their document to google drive.
     * @param {Boolean} chooseFolder If true, this function will activate the Google Picker API to let a user choose the folder on their drive.
     */
    async function requestGoogleToUploadDoc(chooseFolder = false) {
        try {
            if(documentUploadToGoogleDriveStatus.value != 0 || googleDriveOptAvailable.value == 1 || googleDriveOptAvailable.value < 0) { return; }
            if(googleDriveOptAvailable.value == 0) {
                googleDriveOptAvailable.value = 1;
                await googleAccountsTag.load(true);
                await googleApiTag.load(true);

                var msPassed = 0;
                while((!googleDriveUploadSupported.value || !googleDrivePickerAPILoaded.value) && msPassed < 10000) {
                    await sleep(50);
                    msPassed += 50;
                }

                // This records whether the option for the Google Drive Support should be available or not based on whether the Google Scripts loaded.
                googleDriveOptAvailable.value = ((!googleDriveUploadSupported.value || !googleDrivePickerAPILoaded.value) ? -2 : 2);
            }

            if(googleDriveOptAvailable.value < 0) { return; }
            chooseGoogleDriveFolderForUpload = chooseFolder;

            await exitDocumentFullScreen();
            googleTokenClient.requestAccessToken();
        } catch(e) {
            googleDriveOptAvailable.value = -3;
        }
    }

    /**
     * ------------------------------------------------------------------------------------------
     * These functions are for initializing and disabling certain features provided by the store.
     * ------------------------------------------------------------------------------------------
     */

    /** This function sets certain variables in the document store and DOM to ensure it runs properly. */
    function mountDocumentStore() {
        if(mounted.value) { return; }
        mounting.value = true;

        // If certain Google Cloud frontend keys are not present, this function disables the Google Drive functionality.
        const publicRuntimeConfig = useRuntimeConfig().public;
        GOOGLE_CLOUD_OAUTH_CLIENT_ID = publicRuntimeConfig.GOOGLE_CLOUD_OAUTH_CLIENT_ID;
        GOOGLE_DRIVE_PICKER_DEVELOPER_KEY = publicRuntimeConfig.GOOGLE_DRIVE_PICKER_DEVELOPER_KEY;
        GOOGLE_DRIVE_PICKER_APP_ID = publicRuntimeConfig.GOOGLE_DRIVE_PICKER_APP_ID;

        if(!GOOGLE_CLOUD_OAUTH_CLIENT_ID || GOOGLE_CLOUD_OAUTH_CLIENT_ID === "") { googleDriveOptAvailable.value = -1; }
        if(!GOOGLE_DRIVE_PICKER_DEVELOPER_KEY || GOOGLE_DRIVE_PICKER_DEVELOPER_KEY === "") { googleDriveOptAvailable.value = -1; }
        if(!GOOGLE_DRIVE_PICKER_APP_ID || GOOGLE_DRIVE_PICKER_APP_ID === "") { googleDriveOptAvailable.value = -1; }

        // This sets whether the user is able to print a document on the website using the native PDF Viewer.
        const parsedUserAgent = webData.parsedUserAgent;
        const userAgentExists = Boolean(parsedUserAgent);

        const notOnDesktop = (userAgentExists ? parsedUserAgent.platform.type !== "desktop" : true);
        browserPdfViewerPresent.value = ('pdfViewerEnabled' in navigator && navigator.pdfViewerEnabled && userAgentExists && !notOnDesktop);
        iframeSupported.value = Boolean(document.createElement("iframe"));

        // This records if the user is on a firefox browser or Safari Browser for a specific keybind.
        const browserNameExists = (userAgentExists && Boolean(parsedUserAgent.browser.name));
        onFirefox.value = (browserNameExists ? (parsedUserAgent.browser.name === "Firefox") : true);
        onSafari.value = (browserNameExists ? (parsedUserAgent.browser.name === "Safari") : true);

        // This adds the PDF.js Viewer Styles to the DOM to ensure the rendered documents are visually appealing.
        pdfViewerStyleBlock = document.createElement("style");
        pdfViewerStyleBlock.textContent = getPdfjsStylesheet();
        document.head.appendChild(pdfViewerStyleBlock);

        // This sets event listeners to delete the print IFrame when the user focuses on the window and a print action is available.
        setWindowFocusEventListeners(true);
        mounted.value = true;
        mounting.value = false;
    }

    /** This function unmounts the document store. */
    function unmountDocumentStore() {
        if(!mounted.value) { return; }
        mounting.value = true;

        setWindowFocusEventListeners(false);
        if(pdfViewerStyleBlock != null) { pdfViewerStyleBlock.remove(); }
        pdfViewerStyleBlock = null;

        mounted.value = false;
        mounting.value = false;
    }

    /** This function mounts a page that hosts a document. */
    async function mountDocumentPage() {
        if(!onDocumentRoute.value) { return; }
        if(onResumeRoute.value) {
            await resumeStore.initBlob({ addQrcode: false, removeLinks: false, updateQuery: false });
        } else if(!hostedDocuments[currentDocumentRoute.value].blobCreated.value) {
            await hostedDocuments[currentDocumentRoute.value].initBlob();
        }

        await webData.waitForFullyMounted(10000);
        const scaleFactor = (getCurrentDocumentMetadata()?.pageHeightToWidthRatio.value ?? PDF_LETTER_SCALE);
        if(Boolean(scaleFactor)) { mountCustomDocumentPage(DEFAULT_PDF_MAX_WIDTH, DEFAULT_PDF_MIN_WIDTH, scaleFactor); }
    }

    /** This function unmounts a page that hosts a document. */
    function unmountDocumentPage() {
        fullScreenStore.exitFullScreen();
        styleStore.setHideOverflowArray(HideOverflow.GOOGLE_DRIVE_PICKER, false);

        docLoaded.value = false;
        docTotalPages.value = 0;
        docLoadedPct.value = 0;

        closeGooglePicker(false);
        setWindowSizeWatchers(false);
        setRenderIFrameController(false);
        removePrintIFrame(true);
    }

    /**
     * This mounts the custom document page for the 
     * @param {Number} minWidth The Minimum width for the custom pdf.
     * @param {Number} maxWidth The Maximum width for the custom pdf.
     * @param {Number} scaleFactor the scale factor to get height pixels.
     */
    function mountCustomDocumentPage(maxWidth = DEFAULT_PDF_MAX_WIDTH, minWidth = DEFAULT_PDF_MIN_WIDTH, scaleFactor = PDF_LETTER_SCALE) {
        customPdfMaxWidth.value = maxWidth;
        customPdfMinWidth.value = minWidth;
        customPdfScaleFactor.value = scaleFactor;
        setWindowSizeWatchers(true);
    }

    /** This function returns the necessary PDF.js Components necessary for Rendering PDFs. */
    async function getPdfjsComponents() {
        const coreLibrary = (await import("pdfjs-dist/legacy/build/pdf.mjs"));
        const viewerLibrary = (await import("pdfjs-dist/legacy/web/pdf_viewer.mjs"));

        // This sets the worker source if it has not already been set.
        if(!workerSrcAdded.value) {
            coreLibrary.GlobalWorkerOptions.workerSrc = workerSrcUrl;
            workerSrcAdded.value = true;
        }

        // This returns both of the libraries for a PDF Rendering Function to use.
        return { coreLibrary, viewerLibrary }
    }

    /** This function initializes a token client for OAuth 2 necessary for the "Save To Google Drive" Feature. */
    function initGoogleTokenClient() {
        googleTokenClient = google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_CLOUD_OAUTH_CLIENT_ID,
            scope: 'https://www.googleapis.com/auth/drive.file',
            callback: (response) => {
                if(!response.access_token) { return; }
                googleAPIAccessToken = response.access_token;

                if(chooseGoogleDriveFolderForUpload) {
                    openGoogleDrivePicker();
                } else {
                    uploadDocToGoogleDrive();
                }
            },
        });

        // Sets Upload supported as true for the website.
        googleDriveUploadSupported.value = true;
    }

    /** This function initializes an API that will be used to let users choose the folder they want to save one of my documents to. */
    function initGooglePickerAPI() { gapi.load("picker", () => { googleDrivePickerAPILoaded.value = true; }); }

    /** This function returns the PDF.js Viewer Styles if they need it. */
    function getPdfjsStylesheet() { return pdfViewerStyles; }

    /** This function returns the metadata object of the current hosted document. */
    function getCurrentDocumentMetadata() {
        return (onDocumentRoute.value ? hostedDocuments[currentDocumentRoute.value].metadata : null);
    }

    /**
     * ----------------------------------------------------------------------------------------------
     * These functions are extra functions such as event listeners or setters used by document pages.
     * ----------------------------------------------------------------------------------------------
     */

    /** Based on the current width, height, scale factor, and viewport, this function sets the size of the pdf. */
    async function setPdfSize() {
        try {
            if(!import.meta.client || !window || !document || !document.documentElement) { return; }
            await fullScreenStore.waitForFullScreenChange(7000);
            var largeViewportHeight = false;

            const maxWidth = customPdfMaxWidth.value;
            const scaleFactor = customPdfScaleFactor.value;
            const defaultPdfWidth = (styleStore.cssViewportWidth - Math.max(30, (30 / styleStore.recordedDevicePixelRatio)));

            if(onResumeRoute.value && (maxWidth < defaultPdfWidth)) {
                /** @type {HTMLDivElement} This is the element representing the first page of the document viewer. */
                const firstPdfPage = document.getElementById("page_1");

                if(Boolean(firstPdfPage)) {
                    const viewportHeight = styleStore.cssViewportHeight;
                    const pdfPageOffsetParent = firstPdfPage.offsetParent;
                    var rawDistanceFromTop = 0;
                    
                    if(Boolean(pdfPageOffsetParent) && (pdfPageOffsetParent.id === "mohit-hosted-document-page")) {
                        rawDistanceFromTop = (firstPdfPage.offsetTop);
                    } else if(USE_CLIENT_RECT_RESIZE_FALLBACK) {
                        rawDistanceFromTop = ((firstPdfPage.getBoundingClientRect().top + getScrollY()) * styleStore.cssToWindowHeightRatio);
                    } else {
                        rawDistanceFromTop = (fullScreenStore.fullScreenSet ? 60 : 130);
                    }

                    /** This is the final calculated distance that the first PDF Page is from the top of the website. */
                    const distanceFromTop = Math.round(rawDistanceFromTop + 20);

                    if(viewportHeight >= ((maxWidth * scaleFactor) + distanceFromTop)) {
                        largeViewportHeight = true;
                        customPdfWidth.value = Math.round(Math.min(((viewportHeight - distanceFromTop) / scaleFactor), defaultPdfWidth));
                    }
                }
            }

            if(!largeViewportHeight) { customPdfWidth.value = clampNumber(defaultPdfWidth, customPdfMinWidth.value, maxWidth); }
            customPdfWidth.value = Math.round(customPdfWidth.value);
            customPdfHeight.value = Math.round(customPdfWidth.value * scaleFactor);

            document.documentElement.style.setProperty(PDF_WIDTH_CSS_PROPERTY, (String(customPdfWidth.value) + "px"));
            document.documentElement.style.setProperty(PDF_HEIGHT_CSS_PROPERTY, (String(customPdfHeight.value) + "px"));
            window.dispatchEvent(new CustomEvent("mohit-hosted-document-resize", { cancelable: false }));
        } catch(e) {
            if(import.meta.dev) { console.error(e); }
        }
    }

    /**
     * This function sets the window size event listener that sets the PDF size.
     * @param {Boolean} status The new status of the watchers.
     */
    function setWindowSizeWatchers(status = false) {
        if(!import.meta.client) { return; }
        if(pdfDimensionsController != null) { pdfDimensionsController.abort(); }
       
        if(status) {
            setPdfSize();
            pdfDimensionsController = new AbortController();
            const signal = pdfDimensionsController.signal;

            window.addEventListener("animation-resize", () => { setPdfSize(); }, { signal });
            document.addEventListener("fullscreenchange", () => { sleep(25).then(() => { setPdfSize(); }); }, { signal });
            windowSizeWatchersEnabled.value = true;
        } else {
            pdfDimensionsController = null;
            windowSizeWatchersEnabled.value = false;
        }
    }
    
    /**
     * This function is ran whenever the user triggers a copy action on a hosted document page.
     * @param {ClipboardEvent} event The event fired by triggering the copy action.
     */
    function onHostedDocumentPageCopy(event = null) {
        try {
            if(!event || !event.target) { return; }

            /** @type {HTMLElement} The element being copied my the user. */
            const element = event.target;
            if(!(element instanceof Element) || !element.closest("." + RENDERED_PDF_CLASS_NAME)) { return; }

            const selection = window.getSelection();
            if(!selection) { return; }

            const originalText = selection.toString();
            const cleanedText = originalText.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').replace(/\s*●\s*/g, "\n");

            event.clipboardData.setData('text/plain', cleanedText.trim());
            event.preventDefault();
        } catch(e) {
            if(import.meta.dev) { console.error(e); }
        }
    }

    /**
     * This function sets the event listeners for when the user focuses on the window and aborts the old ones.
     * @param {Boolean} status If false, this function aborts the old event listeners without setting new ones.
     */
    function setWindowFocusEventListeners(status = true) {
        if(!import.meta.client) { return; }
        if(windowFocusAbortController != null) { windowFocusAbortController.abort(); }
        windowFocusAbortController = new AbortController();

        if(!status) { return; }
        window.addEventListener("focus", () => { removePrintIFrame(false); }, { signal: windowFocusAbortController.signal });
    }

    /**
     * This function opens the metadata menu on a keydown event.
     * @param {KeyboardEvent} event The event of clicking down the key.
     */
    function openMetadataMenuOnKeydown(event = null) {
        try {
            if(!event || webData.showSharePopup || !currentDocumentBlobCreated.value) { return; }
            if(!event.key || event.repeat) { return; }

            const openMetadataBase = (event.key.toLowerCase() === "i" && currentDocumentMetadataParsed.value && !event.shiftKey);
            const actionKeyPressed = webData.checkActionCtrlOrMeta(event, false);

            const altIOpen = (event.altKey && !actionKeyPressed);
            const ctrlIOpen = (actionKeyPressed && !event.altKey && !onFirefox.value);
            const ctrlAltIOpen = (actionKeyPressed && event.altKey && !onSafari.value);

            if(openMetadataBase && (altIOpen || ctrlIOpen || ctrlAltIOpen)) {
                event.preventDefault();
                webData.setMenuOpen(DOCUMENT_METADATA_MENU, true);
                triggerClickSound();
            }
        } catch(e) {
            if(import.meta.dev) { console.error(e); }
        }
    }

    /** This function lets a function wait for when the PDF Document is fully rendered on the webpage before performing its tasks. */
    async function awaitDocLoaded() {
        await new Promise(async (resolve, reject) => {
            if(!onDocumentRoute.value || docLoaded.value) { resolve(null); }
            var msPassed = 0;

            while(msPassed < 10000 && !docLoaded.value) {
                await sleep(50);
                msPassed += 50
            }

            if(docLoaded.value) {
                resolve(null);
            } else {
                reject(new Error("Timeout Error"));
            }
        })
    }

    /** This function sets the full screen mode for a document page. */
    async function toggleDocumentFullScreen() {
        if(!import.meta.client || !docLoaded.value || fsStateChanging.value) { return; }
        const element = document.getElementById("mohit-hosted-document-page");
        if(!Boolean(element)) { return; }

        fsStateChanging.value = true;
        webData.bypassBodyClick();

        await fullScreenStore.setFullScreen(element);
        await nextTick();
        await sleep(25);

        webData.closeNavMenu();
        fsStateChanging.value = false;
    }

    /** This exits from full screen mode on a document page. */
    async function exitDocumentFullScreen() { if(fullScreenStore.fullScreenSet) { toggleDocumentFullScreen(); }}

    /**
     * This function scrolls to any page on a document webpage.
     * @param {Number} pageNum The number of the specified page.
     */
    function scrollToPage(pageNum = 1) {
        if(typeof pageNum !== 'number') { pageNum = Number(pageNum); }
        if(isNaN(pageNum) || !Number.isInteger(pageNum)) { return; }

        const id = ("page_" + pageNum);
        if(document.getElementById(id) != null) { router.push(routePath.value + "#" + id); }
    }

    /**
     * This function returns a boolean based on whether the number is a valid page number on the page itself.
     * @param {Number} pageNum The page number to check.
     */
    function checkValidPageNumber(pageNum = 1) {
        return (pageNum >= 1 && pageNum <= docTotalPages.value && Number.isInteger(pageNum));
    }

    /**
     * This function sets the current observed page.
     * @param {Number} index The Page Number.
     */
    function setCurrentObservedPage(index = 1) {
        if(checkValidPageNumber(index)) { currentObservedPage.value = index; }
    }

    /**
     * This function sets the page number for the hosted document context menu.
     * @param {Number} index The Page Number. 0 by default means that the contextmenu should be hidden.
     */
    function setContextMenuPageNumber(index = 0) {
        if(index == 0 || checkValidPageNumber(index)) { contextMenuPageNumber.value = index; }
    }

    /**
     * This function sets the percentage for how far the document has been rendered on the hosted document page.
     * @param {Number} newPercent A number between 0 and 100 that tells how far the document has been loaded.
     */
    function setDocumentLoadedPercent(newPercent = 0) {
        if((typeof newPercent !== "number") || Number.isNaN(newPercent)) { return; }
        docLoadedPct.value = clampNumber(newPercent, 0, 100);
    }

    /** This function returns if a document is NOT loaded on a document page. */
    function checkDocNotLoaded() { return (onDocumentRoute.value && !docLoaded.value); }

    return { hostedDocuments, docLoaded, docLoadedPct, docTotalPages, currentObservedPage, contextMenuPageNumber, documentScrollEventListenerEnabled,
        documentTopBarVisible, googleDriveOptionAvailable, browserPdfViewerPresent, workerSrcAdded, iframeSupported, windowSizeWatchersEnabled,
        currentDocumentObjectUrl, currentDocumentFileSize, documentLink, currentDocumentMetadataParsed, showDocumentViewer, showPrintCover,
        downloadTitle, saveDocTitle, shareTitle, printTitle, customPrintTitle, printCursor, customPrintCursor, fsStateChanging,
        documentDownloadStatus, documentSaveStatus, documentShareStatus, documentPrintStatus, documentCustomPrintStatus,
        uploadToGoogleDriveIconNumber, documentUploadToGoogleDriveCanceled, customPrintRenderProgress, firstCustomPrintRender,
        customPdfWidth, customPdfHeight, customPdfMaxWidth, customPdfMinWidth, onDocumentRoute, onResumeRoute, onCreateGithubRepoRoute, onResearchPaperRoute,
        downloadDoc, saveDoc, shareDoc, callCustomPrint, callBrowserPrint, requestGoogleToUploadDoc, onHostedDocumentPageKeydown, openMetadataMenuOnKeydown,
        awaitDocLoaded, toggleDocumentFullScreen, setPdfSize, scrollToPage, setCurrentObservedPage, setContextMenuPageNumber, setDocumentLoadedPercent,
        initGoogleTokenClient, initGooglePickerAPI, mountDocumentStore, unmountDocumentStore, mountDocumentPage, mountCustomDocumentPage, unmountDocumentPage,
        getPdfjsComponents, getPdfjsStylesheet, getCurrentDocumentMetadata, checkValidPageNumber, checkDocNotLoaded, onHostedDocumentPageCopy,
        hidePrintCover, forceRemovePrintCover
    }
});

/**
 * This serves as a simple utility that contains all the necessary objects a hosted document needs for a document page.
 * @param {String} path The path in the website that displays this document.
 * @param {String} file The imported file to display.
 * @param {String} name The name of the file.
 * @param {".pdf" | ".docx"} suffix The suffix of the file being displayed.
 * @param {String} originLink The link where that file is stored online.
 */
function useHostedDocument(path = "/", file = "", name = "", suffix = ".pdf", originLink = "") {
    path = (path.endsWith("/") ? path.substring(0, (path.length - 1)) : path);
    const router = useRouter();
    const link = shallowRef("");

    /** @type {import('vue').ShallowRef<Blob>} This Blob represents the raw data of the file passed in. */
    const blob = shallowRef(null);
    const objectUrl = shallowRef("");
    const blobCreated = shallowRef(false);

    /** @type {import('vue').ShallowRef<Blob>} This is HTML text used for the custom print functionality to speed up repeated calls. */
    const printHtml = shallowRef(null);

    const onRoute = computed(() => { return checkPath(router.currentRoute.value.path); });
    const printHtmlCreated = computed(() => { return (printHtml.value != null); });
    const metadataParsed = computed(() => { return (metadata.metadataReceived.value); });
    const fileSize = computed(() => { return (blobCreated.value ? prettyBytes(blob.value.size, { binary: true }) : ""); });

    /** This is the metadata provided by the document. */
    const metadata = usePdfMetadata(objectUrl);

    /** This functions initializes the blob value for this hosted document. */
    async function initBlob() {
        if(blobCreated.value) { return; }
        blob.value = await fetch(file).then((res) => res.blob());
        objectUrl.value = URL.createObjectURL(blob.value);

        changeLink("default");
        await metadata.parsePdf();
        blobCreated.value = true;
    }

    /** This function deletes the current blob used by the website. */
    function deleteBlob() {
        if(!blobCreated.value) { return; }
        URL.revokeObjectURL(objectUrl.value);

        blob.value = null;
        printHtml.value = null;
        objectUrl.value = "";
        blobCreated.value = false;

        metadata.setDefaultValues();
        changeLink("default");
    }

    /**
     * This function lets external stores and components set the blob itself for the hosted document.
     * @param {Blob} newBlob The new Blob that represents the hosted document.
     */
    async function setNewBlob(newBlob) {
        if(blobCreated.value) { deleteBlob(); }
        blob.value = newBlob;
        objectUrl.value = URL.createObjectURL(blob.value);
        
        changeLink("default");
        await metadata.parsePdf();
        blobCreated.value = true;
    }

    /**
     * This function sets the link for this hosted document.
     * @param {String} newLink The new link or "default" if the website should set it itself.
     */
    function changeLink(newLink = "") {
        link.value = ((newLink === "default") ? originLink : newLink);
    }

    /**
     * This function sets the Print Blob so that it can be used for the custom print functionality.
     * @param {String} htmlText The HTML code as a string.
     */
    function setPrintHtml(htmlText = "") {
        printHtml.value = new Blob([htmlText], { type: "text/html" });
    }

    /**
     * This function checks whether the path associated with this hosted document is equivalent to another given path.
     * @param {String} pathname The path parameter.
     */
    function checkPath(pathname) {
        if(pathname.endsWith("/")) { pathname = pathname.substring(0, (pathname.length - 1)); }
        return (path === pathname || (path + "/") === pathname);
    }

    return { path, onRoute, file, fileSize, name, suffix, link, originLink, blob,
        blobCreated, objectUrl, printHtml, printHtmlCreated, metadata, metadataParsed,
        initBlob, setNewBlob, deleteBlob, checkPath, changeLink, setPrintHtml
    }
}