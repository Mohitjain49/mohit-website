<template>
<Transition name="qrcode-popup-transition" :duration="505"
    @before-enter="() => { webData.sharePopupOpening = true; }"
    @after-enter="() => { webData.sharePopupOpening = false; }"
    @enter-cancelled="() => { webData.sharePopupOpening = false; }"
    @before-leave="() => { webData.sharePopupClosing = true; }"
    @after-leave="() => { onPopupAfterLeave(); }"
    @leave-cancelled="() => { onPopupLeaveCancelled(); }"
>
    <div v-show="showMainPopup" :inert="!showMainPopup" id="share-popup" class="qrcode-mainPopup">
        <div v-show="webData.sharePopupClosing" class="share-popup-closing-cover"></div>

        <button v-if="webData.copyTextSupported" ref="popup-shareLink" class="popup-qr-text"
            @click="copyQRCodeLink()" :title="copyLinkTitle" data-lenis-prevent
            v-action-cursor="actions.copy"
            v-html="('<p>' + qrCodeFormattedLink + '</p>')">
        </button>
        <div v-if="linkTextScrollable" class="popup-qr-text-scrollBar">
            <div class="inner" :style="linkTextScrollbarStyle"></div>
        </div>

        <div id="mohit-qrcode" ref="share-popup-main-qrcode" title="Select QR Code" tabindex="-1">
            <div class="share-popup-initial-loadingBox" v-if="webData.sharePopupLoading">
                <FontAwesomeIcon icon="fa-spinner" spin-pulse />
            </div>
            <img v-if="showPlaceholderQrcode" :src="placeholder_qrcode" draggable="false" />
        </div>

        <div class="qrcode-mainPopup-options">
            <AnimatedIconButton v-if="(sharePopupMode == 0)" :faIcon="'fa-filter'"
                class="qrcode-mainPopup-btn light" title="Remove All Hashes"
                :handleClick="() => { webData.setQRCodePopup('filter'); }"
            />
            <AnimatedIconButton v-if="showOpenNewTabButton" :isAnchor="true" target="_blank" :href="qrCodeLink"
                class="qrcode-mainPopup-btn white"
                :faIcon="openNewTabButtonIcon"
                :title="openNewTabButtonTitle"
            />
            <AnimatedIconButton v-if="showInternalNavLink" :isAnchor="true" target="_self" :href="internalShareLinkFullPath"
                class="qrcode-mainPopup-btn white"
                :faIcon="'fa-diamond-turn-right'"
                :title="internalShareLinkTitle"
                :handleClick="(event) => { navigateToInternalShareLink(event); }"
            />

            <AnimatedActionIconButton v-if="webData.copyTextSupported" class="qrcode-mainPopup-btn light"
                :baseIcon="'fa-link'" :title="copyLinkTitle"
                :handleClick="() => { copyQRCodeLink(); }"
                :status="actions.copy" v-action-cursor="actions.copy"
            />
            <AnimatedActionIconButton v-if="showCustomLinkShare" class="qrcode-mainPopup-btn light"
                :handleClick="() => { shareQRCodeLink(); }"
                :baseIcon="'fa-share'" :title="shareLinkTitle"
                :status="actions.share" v-action-cursor="actions.share"
            />
            
            <div v-if="(sharePopupMode != 2)" class="qrcode-mainPopup-btn_v2">
                <AnimatedIconButton class="qrcode-mainPopup-btn" :faIcon="'fa-comment-nodes'" :hoverAnimation="'flip'"
                    :hoverIcon="(showLinkShareOptions ? 'fa-square-caret-up' : 'fa-square-caret-down')"
                    :title="(showLinkShareOptions ? 'Hide Link Sharing Options' : 'Share Webpage Link')"
                    :handleClick="() => { setSocialMediaOptions('toggle'); }"
                />

                <Transition name="fade-transition">
                    <div v-show="showLinkShareOptions" :inert="!showLinkShareOptions" class="qrcode-image-options">
                        <AnimatedActionIconButton v-if="webData.shareSupported" class="qrcode-mainPopup-btn light"
                            :handleClick="() => { shareQRCodeLink(); }"
                            :baseIcon="'fa-share'" :title="shareLinkTitle"
                            :status="actions.share" v-action-cursor="actions.share"
                        />
                        <AnimatedIconButton :isAnchor="true" :href="shareEmail" :faIcon="'fa-envelope'"
                            class="qrcode-mainPopup-btn"
                            title="Share This Link By Email!"
                        />
                        <AnimatedIconButton :isAnchor="true" :href="shareLinkedIn" target="_blank" :faIcon="'fa-brands fa-linkedin'"
                            class="qrcode-mainPopup-btn"
                            title="Share This Link On LinkedIn!"
                            :style="getColorStyles('#0072B1')"
                        />
                        <AnimatedIconButton :isAnchor="true" :href="shareWhatsApp" target="_blank" :faIcon="'fa-brands fa-whatsapp'"
                            class="qrcode-mainPopup-btn"
                            title="Share This Link On WhatsApp!"
                            :style="getColorStyles('#2DED64')"
                        />
                        <AnimatedIconButton :isAnchor="true" :href="shareFacebook" target="_blank" :faIcon="'fa-brands fa-facebook'"
                            class="qrcode-mainPopup-btn"
                            title="Share This Link On Facebook!"
                            :style="getColorStyles('#0A65FE')"
                        />
                    </div>
                </Transition>
            </div>

            <div v-if="qrcodeBlobCreated" class="qrcode-mainPopup-btn_v2">
                <AnimatedIconButton class="qrcode-mainPopup-btn" :faIcon="'fa-image'" :hoverAnimation="'flip'"
                    :hoverIcon="(showQrcodeOptions ? 'fa-square-caret-up' : 'fa-square-caret-down')"
                    :title="((showQrcodeOptions ? 'Close' : 'See') + ' Image Options')"
                    :handleClick="() => { setImageOptions('toggle'); }"
                />
                <Transition name="fade-transition">
                    <div v-show="showQrcodeOptions" :inert="!showQrcodeOptions" class="qrcode-image-options">
                        <AnimatedActionIconButton v-if="webData.shareSupported" class="qrcode-mainPopup-btn yellow"
                            :handleClick="() => { shareQRCode(); }"
                            :baseIcon="'fa-share'" :title="shareImageTitle"
                            :status="actions.shareImage" v-action-cursor="actions.shareImage"
                        />
                        <AnimatedActionIconButton class="qrcode-mainPopup-btn yellow"
                            :handleClick="() => { downloadQRCode(); }"
                            :baseIcon="'fa-download'" :title="downloadImageTitle"
                            :status="actions.downloadImage" v-action-cursor="actions.downloadImage"
                        />
                        <AnimatedActionIconButton v-if="webData.saveAsSupported" class="qrcode-mainPopup-btn yellow"
                            :handleClick="() => { saveQRCode(); }"
                            :baseIcon="'fa-floppy-disk'" :title="saveImageTitle"
                            :status="actions.saveImage" v-action-cursor="actions.saveImage"
                        />
                        <AnimatedActionIconButton v-if="qrcodeImageCopySupported" class="qrcode-mainPopup-btn yellow"
                            :handleClick="() => { copyQRCode(); }"
                            :baseIcon="'fa-clone'" :title="copyImageTitle"
                            :status="actions.copyImage" v-action-cursor="actions.copyImage"
                        />
                        <AnimatedActionIconButton v-if="iframeSupported" class="qrcode-mainPopup-btn yellow"
                            :handleClick="(event) => { printQRCode(event && event.pointerType === 'mouse'); }"
                            :baseIcon="'fa-print'" :title="printImageTitle"
                            :status="actions.printImage" v-action-cursor="actions.printImage"
                        />
                        <AnimatedIconButton v-if="qrcodeUrlCreated" :isAnchor="true" :href="qrCodeURL" target="mohit-qrcode"
                            :faIcon="'fa-arrow-up-right-from-square'"
                            class="qrcode-mainPopup-btn white"
                            title="Open QR Code in New Tab"
                        />
                    </div>
                </Transition>
            </div>

            <div v-if="qrcodeBlobCreated" class="qrcode-mainPopup-btn_v2">
                <AnimatedIconButton class="qrcode-mainPopup-btn" :faIcon="'fa-marker'" :hoverAnimation="'flip'"
                    :hoverIcon="(showImageTypeOptions ? 'fa-square-caret-up' : 'fa-square-caret-down')"
                    :title="(showImageTypeOptions ? 'Close Image Types' : 'Change Image Type')"
                    :handleClick="() => { setImageTypesOptions('toggle'); }"
                />
                <Transition name="fade-transition">
                    <div v-show="showImageTypeOptions" :inert="!showImageTypeOptions" class="qrcode-image-options">
                        <button v-for="(type, index) in IMAGE_STATUS" v-html="type.toUpperCase()"
                            @click="() => { changeImageType(index); }"
                            :class="['qrcode-mainPopup-btn_v3', (qrcodeImageMode == index ? 'selected' : '')]">
                        </button>
                    </div>
                </Transition>
            </div>

            <AnimatedIconButton :faIcon="webMenuButtonIcon" title="Open Website Menu"
                :class="['qrcode-mainPopup-btn', 'light', (webMenuButtonDisabled ? NO_ACTION_CLASS : '')]"
                :handleClick="() => { openWebsiteMenu(); }" data-mohit-no-sound
            />
        </div>

        <AnimatedIconButton class="qrcode-mainPopup-close"
            :handleClick="() => { webData.setQRCodePopup('quit'); }"
            :faIcon="'fa-xmark'" title="Close Share Popup"
        />
    </div>
</Transition>

<!-- While the Share Popup is opening a Print Dialog, this cover is applied to force a default cursor with no title. -->
<WebPrintCover v-if="showPrintCover" :closeFunc="() => { hidePrintCover(); }" />
</template>

<script setup>
import placeholder_qrcode from "~/assets/css-inlined/Placeholder_QR_Code.png?inline&format=png&quality=10";

import QRCodeStyling from 'qr-code-styling';
import ParsePhoneNumber from 'libphonenumber-js';
import Lenis from 'lenis';
import prettyBytes from 'pretty-bytes';

/** @type {Array<FilePickerAcceptType>} These are all the types in which a file can be saved. */
const SAVE_FILE_OPTIONS = [
    { description: "PNG Image", accept: { 'image/png': ['.png'] }},
    { description: "JPEG Image", accept: { 'image/jpeg': ['.jpg', '.jpeg'] }},
    { description: "WebP Image", accept: { 'image/webp': ['.webp'] }},
    { description: "SVG Image", accept: { 'image/svg+xml': ['.svg'] }},
];

const IMAGE_STATUS = ['png', 'svg'];
const DEFAULT_IMAGE_FILENAME = "Mohit_Website_QRCode";
const QRCODE_EDGE_LENGTH = 475;

const COPY_LINK_TITLES = ["Copy Link", "Copying Link...", "Link Copied!", "Error While Copying Link."];
const SHARE_LINK_TITLES = ["Share Link", "Sharing Link...", "Link Shared!", "Error While Sharing Link."];
const COPY_IMAGE_TITLES = ["Copy QR Code", "Copying QR Code...", "QR Code Copied!", "Error While Copying QR Code."];
const SAVE_IMAGE_TITLES = ["Save QR Code", "Saving QR Code...", "QR Code Saved!", "Error While Saving QR Code.", "Save Timed Out.", "Save Canceled."];
const PRINT_IMAGE_TITLES = ["Print QR Code", "Printing QR Code...", "QR Code Printed!", "Error While Printing QR Code.", "Print Timed Out."];
const DOWNLOAD_IMAGE_TITLES = ["Download QR Code", "Downloading QR Code...", "QR Code Downloaded!", "Error While Downloading QR Code."];
const SHARE_IMAGE_TITLES = ["Share QR Code", "Sharing QR Code...", "QR Code Shared!", "Error While Sharing QR Code."];

const router = useRouter();
const webData = useWebsiteDataStore();
const styleStore = useStyleStore();
const resumeStore = useResumeStore();
const fullScreenSet = getFullScreenSet();

const linkTextRef = useTemplateRef('popup-shareLink');
const qrcodeContainerRef = useTemplateRef('share-popup-main-qrcode');

/** @type {Lenis} This lenis instance manages the autoscroll mechanic for the link. */
var lenis = null;
var autoscrollTimeout = null;
var unmountTimeout = null;
var printCoverCloseTimeout = null;

/** @type {HTMLIFrameElement} This variable stores the iframe element used for printing the qr code. */
var printIframe = null;
var printIframeNeedsRerender = true;
var printCoverCloseInProgress = false;

/** @type {Ref<QRCodeStyling>} This stores the qrcode object created when aking the QR Code for the Popup. */
const qrcode = ref(null);
const qrCodeLink = ref("");

/** This integer determines what image type should be displayed for the QR Code. */
const qrcodeImageMode = ref(0);
const showPlaceholderQrcode = ref(true);
const showPrintCover = ref(false);

/** @type {import('vue').ShallowRef<Blob>} This blob is used for the backgorund image and to download the qr code. */
const qrCodeBlob = shallowRef(null);
const qrCodeURL = shallowRef("");

const showMainPopup = ref(false);
const showShareOptions = ref(-1);
const sharePopupMode = ref(0);
const customLinkValid = ref(false);

const linkTextScrollable = ref(false);
const linkTextScrollPercent = ref(0);
const linkTextinView = ref(0);

const shareLinkedIn = ref("");
const shareFacebook = ref("");
const shareWhatsApp = ref("");
const shareEmail = ref("");

const qrdata = computed(() => { return (router.currentRoute.value.query.qrdata ?? null); });
const qrcodeBlobCreated = computed(() => { return (qrCodeBlob.value != null); });
const qrcodeFileSize = computed(() => { return (qrcodeBlobCreated.value ? prettyBytes(qrCodeBlob.value.size, { binary: true }) : ""); });
const qrcodeUrlCreated = computed(() => { return (qrCodeURL.value.length > 0); });
const qrcodeImageSuffix = computed(() => { return (IMAGE_STATUS[qrcodeImageMode.value] ?? ''); });
const qrcodeImageCopySupported = computed(() => { return ((qrcodeImageMode.value == 0) ? webData.copyImageSupported : webData.copySvgSupported); });

const showLinkShareOptions = computed(() => { return (showShareOptions.value == 1); });
const showQrcodeOptions = computed(() => { return (showShareOptions.value == 0); });
const showImageTypeOptions = computed(() => { return (showShareOptions.value == 2); });

const { showSharePopupImmediate } = storeToRefs(webData);
const { iframeSupported, onResumeRoute, onDocumentRoute, docLoaded } = storeToRefs(useDocumentStore());
const { onScriptRoute } = storeToRefs(useScriptsStore());
const { isAutoScrolling } = storeToRefs(useScrollStore());

/** This is the link shown to the user with the share popup. */
const qrCodeFormattedLink = computed(() => {
    const mainLink = qrCodeLink.value;
    if(typeof mainLink !== "string") { return mainLink; }

    if(mainLink.startsWith("mailto:")) { return mainLink.substring(7); }
    if(mainLink.startsWith("tel:")) { return formatPhoneNumber(); }
    return mainLink;
});

/** This object sets crucial styles for the link text scrollbar. */
const linkTextScrollbarStyle = computed(() => {
    const inView = linkTextinView.value;
    const leftNum = String(linkTextScrollable.value ? ((linkTextScrollPercent.value / inView) * (100 - inView)) : 0);
    return { width: (inView + "%"), transform: ("translateX(" + leftNum + "%)") }
});

const shareLinkInternal = computed(() => { return qrCodeLink.value.startsWith(PERSONAL_WEBSITE_LINK); });
const internalShareLinkFullPath = computed(() => { return (shareLinkInternal.value ? ("/" + qrCodeLink.value.replace(PERSONAL_WEBSITE_LINK, "")) : ""); });
const internalShareLinkTitle = computed(() => { return ("Navigate To " + window.location.origin + internalShareLinkFullPath.value); });

const showOpenNewTabButton = computed(() => { return (sharePopupMode.value == 2 && !shareLinkInternal.value && customLinkValid.value); });
const showCustomLinkShare = computed(() => { return (webData.shareSupported && sharePopupMode.value == 2 && customLinkValid.value); });

const webMenuButtonIcon = computed(() => { return (fullScreenSet.value ? (onDocumentRoute.value ? 'fa-file-pdf' : 'fa-file-export') : 'fa-bars'); });
const webMenuButtonDisabled = computed(() => { return (isAutoScrolling.value || (onDocumentRoute.value && !docLoaded.value)); });

const showInternalNavLink = computed(() => {
    return (shareLinkInternal.value ? ((PERSONAL_WEBSITE_LINK + internalShareLinkFullPath.value.substring(1)) !== getParsedUrl().href) : false);
});
const openNewTabButtonIcon = computed(() => {
    const mainLink = qrCodeLink.value;
    return (mainLink.startsWith("mailto:") ? 'fa-square-envelope' : (mainLink.startsWith("tel:") ? 'fa-square-phone' : 'fa-up-right-from-square'));
});
const openNewTabButtonTitle = computed(() => {
    const mainLink = qrCodeLink.value;
    const formattedLink = qrCodeFormattedLink.value;
    return (mainLink.startsWith("mailto:") ? ('Email ' + formattedLink) : (mainLink.startsWith("tel:") ? ('Call ' + formattedLink) : 'Open Link In New Tab'));
});

const actions = ref({ copy: 0, share: 0, shareImage: 0, downloadImage: 0, copyImage: 0, printImage: 0, saveImage: 0 });
var timeouts = { copy: null, share: null, shareImage: null, downloadImage: null, copyImage: null, printImage: null, saveImage: null }
var sharePopupAbortController = new AbortController();

const copyLinkTitle = computed(() => { return (COPY_LINK_TITLES[actions.value.copy] ?? "Copy Link"); });
const shareLinkTitle = computed(() => { return (SHARE_LINK_TITLES[actions.value.share] ?? "Share Link"); });
const copyImageTitle = computed(() => { return (COPY_IMAGE_TITLES[actions.value.copyImage] ?? "Copy QR Code"); });
const saveImageTitle = computed(() => { return (SAVE_IMAGE_TITLES[actions.value.saveImage] ?? "Save QR Code"); });
const printImageTitle = computed(() => { return (PRINT_IMAGE_TITLES[actions.value.printImage] ?? "Print QR Code"); });

const downloadImageTitle = computed(() => {
    const status = actions.value.downloadImage;
    return ((DOWNLOAD_IMAGE_TITLES[status] ?? "Download QR Code") + ((status == 0) ? (" (" + qrcodeFileSize.value + ")") : ""));
});
const shareImageTitle = computed(() => {
    const status = actions.value.shareImage;
    return ((SHARE_IMAGE_TITLES[status] ?? "Share QR Code") + ((status == 0) ? (" (" + qrcodeFileSize.value + ")") : ""));
});

/** This manages a Raf Loop that sets certain variables in this component for the link text. */
const linkTextDimensionsRaf = useRafFn(() => { setLinkTextScrollbar(false); }, { immediate: false, fpsLimit: 45 });

// This mounts the share popup and all of its functionality.
onMounted(async() => { await mountSharePopup(); });

// This watches for changes to the QR Code Data so the popup changes reactively.
watch(qrdata, () => { setQRCodeLink(); });

// This watcher closes the main share popup and disables all the JS.
watch(showSharePopupImmediate, (newValue) => {
    if(newValue) {
        reverseSharePopupUnmount();
    } else {
        unmountSharePopup(true);
    }
});

/** This function mounts the share popup. */
async function mountSharePopup() {
    try {
        if(webData.sharePopupLoading) { return; }
        webData.sharePopupLoading = true;

        await nextTick();
        webData.sharePopupOpening = true;
        showMainPopup.value = true;

        webData.closeNavMenu();
        styleStore.setHideOverflowArray(HideOverflow.SHARE_POPUP, true);

        if(sharePopupAbortController != null) { sharePopupAbortController.abort(); }
        sharePopupAbortController = new AbortController();
        const signal = sharePopupAbortController.signal;

        if(Boolean(qrcodeContainerRef.value)) {
            qrcodeContainerRef.value.addEventListener("focus", () => { setImageOptions(true); }, { signal });
            qrcodeContainerRef.value.addEventListener("click", (event) => { focusOnQrcode(event); }, { signal });
            qrcodeContainerRef.value.addEventListener("contextmenu", (event) => { focusOnQrcode(event); }, { signal });
        }

        window.addEventListener("keydown", (event) => { onSharePopupKeydown(event); }, { signal, capture: true });
        window.addEventListener("pointerdown", (event) => { onSharePopupPointerDown(event); }, { signal });
        document.addEventListener("visibilitychange", () => { setLinkTextScrollbar(true); }, { signal });

        // This starts a Raf Loop that sets certain variables in this component for the link text.
        setLinkTextScrollbar(true);
        linkTextDimensionsRaf.resume();
        signal.addEventListener("abort", () => { linkTextDimensionsRaf.pause(); }, { once: true });

        if(Boolean(linkTextRef.value)) {
            lenis = new Lenis({ autoRaf: true, orientation: "horizontal",
                smoothWheel: false, smoothKeyboard: false,
                wrapper: linkTextRef.value,
                content: linkTextRef.value.querySelector("p"),
                easing: (x = 0) => { return x; },
            });

            lenis.lock();
            manageLenisScrolling();
        }

        // At the end, the Share Popup Link is determined and its QR Code is made.
        await setQRCodeLink();
    } catch(e) {
        console.error(e);
    } finally {
        webData.sharePopupLoading = false;
    }
}

/**
 * This function is used to unmount the share popup.
 * @param {Boolean} useTimeout If true, the last actions in the unmount process use a timeout to have them execute as late as possible.
 */
async function unmountSharePopup(useTimeout = true) {
    await webData.waitForSharePopupToLoad(7000);
    await sleep(5);
    const startUnmountTime = performance.now();

    showShareOptions.value = -1;
    showMainPopup.value = false;
    showPrintCover.value = false;
    styleStore.setHideOverflowArray(HideOverflow.SHARE_POPUP, false);

    if(lenis != null) { lenis.destroy(); }
    if(autoscrollTimeout != null) { clearTimeout(autoscrollTimeout); }
    if(unmountTimeout != null) { clearTimeout(unmountTimeout); }
    if(printCoverCloseTimeout != null) { clearTimeout(printCoverCloseTimeout); }
    if(sharePopupAbortController != null) { sharePopupAbortController.abort(); }

    printCoverCloseInProgress = false;
    printCoverCloseTimeout = null;
    sharePopupAbortController = null;

    await nextTick();
    const timeDiff = Math.floor(performance.now() - startUnmountTime);

    if(useTimeout && (timeDiff < 450)) {
        unmountTimeout = setTimeout(() => {
            deleteCurrentQrcodeURL();
            unmountTimeout = null;
        }, (450 - timeDiff));
    } else {
        deleteCurrentQrcodeURL();
        unmountTimeout = null;
    }
}

/** This function reverses a share popup unmount. */
async function reverseSharePopupUnmount() {
    await unmountSharePopup(false);
    await mountSharePopup();
}

/** This function runs after the closing animation is completed. */
function onPopupAfterLeave() {
    webData.sharePopupClosing = false;
    if(!webData.showSharePopupImmediate) { webData.showSharePopup = false; }
}

/** This function runs after the closing animation is cancelled. */
function onPopupLeaveCancelled() {
    webData.sharePopupClosing = false;
    webData.showSharePopup = true;
}

/** This function sets the link for the Share Popup. */
async function setQRCodeLink() {
    const data = qrdata.value;
    const route = router.currentRoute.value;
    if(!data) { return; }

    if(data === "main") {
        const linkUrl = getParsedUrl();
        qrCodeLink.value = (PERSONAL_WEBSITE_LINK + linkUrl.pathname.substring(1) + linkUrl.search + linkUrl.hash);
        sharePopupMode.value = ((linkUrl.hash !== "" || linkUrl.searchParams.size > 0) ? 0 : 1);
    } else if(data === "filter") {
        qrCodeLink.value = (PERSONAL_WEBSITE_LINK + route.path.substring(1));
        sharePopupMode.value = 1;
    } else {
        qrCodeLink.value = route.query.qrdata;
        sharePopupMode.value = 2;
    }

    /** This is the new and parsed QR Code Link. */
    const newQRCodeLink = qrCodeLink.value;

    if(sharePopupMode.value != 2) {
        customLinkValid.value = true;
        shareLinkedIn.value = useSocialShare({ network: 'linkedin', url: newQRCodeLink }).value.shareUrl;
        shareFacebook.value = useSocialShare({ network: 'facebook', url: newQRCodeLink }).value.shareUrl;
        shareWhatsApp.value = useSocialShare({ network: 'whatsapp', url: newQRCodeLink }).value.shareUrl;
        shareEmail.value = useSocialShare({ network: 'email', url: newQRCodeLink }).value.shareUrl;
    } else {
        customLinkValid.value = validateLink(newQRCodeLink);
    }

    if(qrcode.value != null) {
        const formerQrcode = qrcodeContainerRef.value?.querySelector("canvas, svg");
        if(formerQrcode) { formerQrcode.remove(); }
    }

    // This creates the New QR Code.
    qrcode.value = new QRCodeStyling({
        width: QRCODE_EDGE_LENGTH,
        height: QRCODE_EDGE_LENGTH,
        type: ((qrcodeImageMode.value == 0) ? 'canvas' : 'svg'),
        data: newQRCodeLink,
        image: "/static-icons/Personal_Icon_Expanded_Rounded.png",
        margin: 10,
        dotsOptions: {
            color: 'black',
            type: 'rounded'
        },
        cornersSquareOptions: {
            color: 'black',
            type: 'extra-rounded'
        },
        cornersDotOptions: {
            color: 'black',
            type: 'dot'
        },
        imageOptions: {
            hideBackgroundDots: true,
            imageSize: 0.4,
            margin: 5,
            crossOrigin: 'anonymous',
        },
        qrOptions: {
            typeNumber: 0,
            mode: 'Byte',
            errorCorrectionLevel: 'Q',
        },
        backgroundOptions: { color: '#E5E5E5' },
    });

    // This appends the newly created QR Code.
    showPlaceholderQrcode.value = false;
    qrcode.value.append(qrcodeContainerRef.value);
    await waitTwoFrames();

    try {
        deleteCurrentQrcodeURL();
        qrCodeBlob.value = await qrcode.value.getRawData(qrcodeImageSuffix.value);
        qrCodeURL.value = URL.createObjectURL(qrCodeBlob.value);
    } catch(e) {
        if(import.meta.dev) { console.error(e); }
    }
}

/**
 * This function sets the new QR Code Image Type.
 * @param {Number} newType The new image type.
 */
async function changeImageType(newType = 0) {
    qrcodeImageMode.value = newType;
    await setQRCodeLink();
}

/** This function deletes the current QR Code URL. */
function deleteCurrentQrcodeURL() {
    URL.revokeObjectURL(qrCodeURL.value);
    qrCodeURL.value = "";

    if(printIframe != null) { document.body.removeChild(printIframe); }
    printIframe = null;
    printIframeNeedsRerender = true;
}

/** This function opens the website menu. */
async function openWebsiteMenu() {
    try {
        if(webMenuButtonDisabled.value) { return; }
        webData.sharePopupToMenu = true;

        if(!webData.sharePopupClosing) { webData.setQRCodePopup("quit"); }
        await waitForBoolean(() => { return !(webData.showSharePopupImmediate); }, 10, 1000);

        const fsSet = fullScreenSet.value;
        var menuToSet = NAVIGATION_MENU;

        if(fsSet && onDocumentRoute.value) {
            menuToSet = DOCUMENT_MENU;
        } else if(fsSet && onScriptRoute.value) {
            menuToSet = SCRIPTS_MENU;
        }

        webData.setMenuOpen(menuToSet, true);
        triggerClickSound();
        webData.sharePopupToMenu = false;
    } catch(e) {
        if(import.meta.dev) { console.error(e); }
    }
}

/**
 * This function sets a boolean that sets whether to show the image options.
 * @param {Boolean | "toggle"} status The new status for the image options. If it is set to "toggle", then it just flips the value.
 */
function setImageOptions(status = "toggle") {
    if(!qrcodeBlobCreated.value) { return; }
    showShareOptions.value = ((status === "toggle") ? ((showShareOptions.value == 0) ? -1 : 0) : (status ? 0 : -1));
}

/**
 * This function sets a boolean that sets whether to show the social media options.
 * @param {Boolean | "toggle"} status The new status for the social media options. If it is set to "toggle", then it just flips the value.
 */
function setSocialMediaOptions(status = "toggle") {
    showShareOptions.value = ((status === "toggle") ? ((showShareOptions.value == 1) ? -1 : 1) : (status ? 1 : -1));
}

/**
 * This function sets a boolean that sets whether to show the image options.
 * @param {Boolean | "toggle"} status The new status for the image options. If it is set to "toggle", then it just flips the value.
 */
function setImageTypesOptions(status = "toggle") {
    if(!qrcodeBlobCreated.value) { return; }
    showShareOptions.value = ((status === "toggle") ? ((showShareOptions.value == 2) ? -1 : 2) : (status ? 2 : -1));
}

/**
 * This function has the website focus on the QR Code.
 * @param {PointerEvent} event The click event.
 */
function focusOnQrcode(event = undefined) {
    try {
        if(event && event.type && (event.type.toLowerCase() === "contextmenu") && webData.checkActionCtrlOrMeta(event, false)) { return; }
        if(event) { event.preventDefault(); }

        qrcodeContainerRef.value?.focus({ preventScroll: true, focusVisible: true });
        setImageOptions(true);
        if((event.pointerId || -1) != -1) { triggerClickSound(); }
    } catch(e) {
        if(import.meta.dev) { console.error(e); }
    }
}

/**
 * This function lets the the user navigate to the internal share link if it is different from the share popup link.
 * @param {PointerEvent} event the event fired by clicking the appropriate button.
 */
function navigateToInternalShareLink(event = null) {
    if(!event) { return; }
    event.preventDefault();
    if(onResumeRoute.value) { resumeStore.willHandleOutOfSyncQuery = true; }

    router.push(internalShareLinkFullPath.value).then(() => {
        if(onResumeRoute.value && resumeStore.queryOutOfSync) {
            reloadNuxtApp({ force: true });
        } else {
            resumeStore.willHandleOutOfSyncQuery = false;
        }
    });
}

/**
 * This function triggers on every keyboard press when the share popup is open.
 * This allows users to use keybinds to copy, print, or save the qr code image.
 * @param {KeyboardEvent} event The Keyboard Event.
 */
function onSharePopupKeydown(event = undefined) {
    try {
        if(webData.checkMenuKeybind(event)) {
            openWebsiteMenu();
            return;
        }

        if(!event || !webData.checkActionCtrlOrMeta(event, false) || event.repeat || !qrcodeBlobCreated.value) { return; }
        const qrcodeActiveElement = (document.activeElement === qrcodeContainerRef.value);
        const keyLetter = event.key.toLowerCase();

        if(keyLetter === "c") {
            event.preventDefault();
            window.getSelection()?.removeAllRanges();

            if(qrcodeActiveElement) {
                setImageOptions(true);
                copyQRCode();
            } else {
                copyQRCodeLink();
            }
        } else if(keyLetter === "p" && !event.shiftKey) {
            event.preventDefault();
            setImageOptions(true);
            printQRCode(true)
        } else if(keyLetter === "s") {
            event.preventDefault();
            setImageOptions(true);

            if(webData.saveAsSupported && (event.shiftKey || event.altKey)) {
                saveQRCode();
            } else {
                downloadQRCode();
            }
        }
    } catch(e) {
        if(import.meta.dev) { console.error(e); }
    }
}

/**
 * This function triggers when the user holds their pointer down anywhere while the share popup is open.
 * @param {PointerEvent} event The pointer down event.
 */
function onSharePopupPointerDown(event) {
    if(!event || !event.target) { return; }

    /** @type {Element} The element the user focused on. */
    const clickedElement = event.target;
    if(!(clickedElement instanceof Element)) { return; }

    // This function by default should close the Share Options in the popup if the user does not focus on the share options or the QR Code.
    const notInSharePopupOptions = (clickedElement.closest(".qrcode-mainPopup-options") == null);
    const notInQrcode = (clickedElement.closest("#mohit-qrcode") == null);
    if(notInSharePopupOptions && notInQrcode) { showShareOptions.value = -1; }
}

/** This function copies the QR Code Link currently visible. */
async function copyQRCodeLink() {
    if(!webData.copyTextSupported || actions.value.copy > 0) { return; }
    actions.value.copy = 1;

    try {
        await navigator.clipboard.writeText(qrCodeFormattedLink.value);
        actions.value.copy = 2; 
    } catch(e) {
        actions.value.copy = 3;
    } finally {
        if(timeouts.copy != null) { clearTimeout(timeouts.copy); }
        timeouts.copy = setTimeout(() => {
            actions.value.copy = 0;
            timeouts.copy = null;
        }, 3000); 
    }
}

/** This function shares the QR Code Link currently visible. */
async function shareQRCodeLink() {
    if(actions.value.share > 0) { return; }
    actions.value.share = 1;

    try {
        if(qrCodeLink.value !== qrCodeFormattedLink.value) {
            await webData.shareText(qrCodeFormattedLink.value);
        } else {
            await webData.shareLink(qrCodeLink.value);
        }
        actions.value.share = 2; 
    } catch(e) {
        actions.value.share = 3;
    } finally {
        if(timeouts.share != null) { clearTimeout(timeouts.share); }
        timeouts.share = setTimeout(() => {
            actions.value.share = 0;
            timeouts.share = null;
        }, 3000); 
    }
}

/** This function shares the actual QR Code image. */
function shareQRCode() {
    if(!webData.copyImageSupported || actions.value.shareImage > 0 || !qrcodeBlobCreated.value) { return; }
    actions.value.shareImage = 1;
    const blob = qrCodeBlob.value;

    webData.shareFile(new File([blob], getImageFilename(), { type: blob.type })).then(() => {
        actions.value.shareImage = 2;
    }).catch((e) => {
        console.error(e)
        actions.value.shareImage = 3;
    }).finally(() => {
        if(timeouts.shareImage != null) { clearTimeout(timeouts.shareImage); }
        timeouts.shareImage = setTimeout(() => {
            actions.value.shareImage = 0;
            timeouts.shareImage = null;
        }, 3000);
    });
}

/** This function saves the actual QR Code image. */
async function saveQRCode() {
    if(!webData.saveAsSupported || actions.value.saveImage > 0 || !qrcode.value || !qrcodeBlobCreated.value) { return; }
    actions.value.saveImage = 1;

    try {
        const saveHandle = await window.showSaveFilePicker({
            suggestedName: getImageFilename(),
            types: SAVE_FILE_OPTIONS
        });

        const saveHandleName = saveHandle.name;
        const currentBlobImageType = ('.' + qrcodeImageSuffix.value);
        var blob = qrCodeBlob.value;

        if(saveHandleName.endsWith(currentBlobImageType) && blob != null) {
            blob = qrCodeBlob.value;
        } else if(saveHandleName.endsWith('.svg')) {
            blob = await qrcode.value.getRawData("svg");
        } else if(saveHandleName.endsWith('.webp')) {
            blob = await qrcode.value.getRawData("webp");
        } else if(saveHandleName.endsWith('.jpg') || saveHandleName.endsWith('.jpeg')) {
            blob = await qrcode.value.getRawData("jpeg");
        } else {
            blob = await qrcode.value.getRawData("png");
        }
        
        const writable = await saveHandle.createWritable();
        await writable.write(blob);
        await writable.close();

        // Marks the action as completed!
        actions.value.saveImage = 2; 
    } catch(e) {
        /** @type {Error} The error made by canceling the save. */
        const newErr = e;
        actions.value.saveImage = ((newErr.name && newErr.name === "AbortError") ? 5 : 3);
    } finally {
        if(timeouts.saveImage != null) { clearTimeout(timeouts.saveImage); }
        timeouts.saveImage = setTimeout(() => {
            actions.value.saveImage = 0;
            timeouts.saveImage = null;
        }, 3000); 
    }
}

/** This function lets the user download the QR Code as a .png file. */
function downloadQRCode() {
    if(actions.value.downloadImage > 0 || !qrcodeBlobCreated.value) { return; }
    actions.value.downloadImage = 1;

    try {
        const link = document.createElement('a');
        link.href = qrCodeURL.value;
        link.download = getImageFilename();

        document.body.appendChild(link);
        link.addEventListener("click", (event) => { event.stopPropagation(); });
        link.click();

        document.body.removeChild(link);
        actions.value.downloadImage = 2; 
    } catch(e) {
        actions.value.downloadImage = 3;
    } finally {
        if(timeouts.downloadImage != null) { clearTimeout(timeouts.downloadImage); }
        timeouts.downloadImage = setTimeout(() => {
            actions.value.downloadImage = 0;
            timeouts.downloadImage = null;
        }, 3000); 
    }
}

/** This function lets the user copy the QR Code. */
async function copyQRCode() {
    if(actions.value.copyImage > 0 || !qrcodeImageCopySupported.value || !qrCodeBlob.value) { return; }
    actions.value.copyImage = 1;

    try {
        const blob = qrCodeBlob.value;
        await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
        actions.value.copyImage = 2; 
    } catch(e) {
        actions.value.copyImage = 3;
    } finally {
        if(timeouts.copyImage != null) { clearTimeout(timeouts.copyImage); }
        timeouts.copyImage = setTimeout(() => {
            actions.value.copyImage = 0;
            timeouts.copyImage = null;
        }, 3000); 
    }
}

/**
 * This function lets the user print the QR Code rendered by the user.
 * @param {Boolean} usePrintCover If true, this shows an inivisble cover that forces a default cursor and no element title.
 */
async function printQRCode(usePrintCover = true) {
    if(actions.value.printImage > 0 || !iframeSupported.value || !qrcodeBlobCreated.value) { return; }
    actions.value.printImage = 1;
    var cancelTimeout = false;

    const PRINT_IFRAME_ID = "mohit-qrcode-customPrint";
    const PRINT_IFRAME_IMG_CLASS = "mohit-qrcode-customPrint-img";
    const QRCODE_EDGE_LENGTH = 450;

    try {
        if(printIframeNeedsRerender || printIframe == null) {
            if(printIframe != null) { document.body.removeChild(printIframe); }
            printIframe = await createIFrameForPrint({ id: PRINT_IFRAME_ID, attribute: "none", value: "" });

            const printIframeDocument = (printIframe.contentDocument || printIframe.contentWindow.document);
            printIframeDocument.title = DEFAULT_IMAGE_FILENAME;

            const newChild = printIframeDocument.createElement("div");
            const newChildImg = printIframeDocument.createElement("img");
            const iframeStyle = printIframeDocument.createElement("style");

            const customPrintStyles = await fetch("/printstyles.css");
            if(!customPrintStyles.ok) { throw new Error("Failed To Load Print CSS Stylesheet."); }
            iframeStyle.textContent = await customPrintStyles.text();

            newChild.classList.add(PRINT_IFRAME_IMG_CLASS);
            newChildImg.src = qrCodeURL.value;

            newChildImg.width = QRCODE_EDGE_LENGTH;
            newChildImg.height = QRCODE_EDGE_LENGTH;
            newChildImg.draggable = false;
            newChildImg.style.borderRadius = "10px";

            printIframeDocument.body.appendChild(iframeStyle);
            printIframeDocument.body.appendChild(newChild);
            await waitTwoFrames();

            newChild.appendChild(newChildImg);
            await waitForImageLoad(newChildImg, 7000, null);
            printIframeNeedsRerender = false;
        }

        if(webData.showSharePopupImmediate) {
            // This triggers the print function at the end to open the popup.
            if(usePrintCover) {
                showPrintCover.value = true;
                await waitTwoFrames();
            }

            const printIframeWin = printIframe.contentWindow;
            printIframeWin.focus();
            printIframeWin.print();
            actions.value.printImage = 2;
        } else {
            if(printIframe != null) { document.body.removeChild(printIframe); }
            printIframe = null;
            printIframeNeedsRerender = true;

            cancelTimeout = true;
            actions.value.printImage = 0;
        }
    } catch(e) {
        if(import.meta.dev) { console.error(e); }
        actions.value.printImage = ((e.message === "Timeout Error") ? 4 : 3);
    } finally {
        if(timeouts.printImage != null) { clearTimeout(timeouts.printImage); }
        timeouts.printImage = (cancelTimeout ? null : setTimeout(() => {
            actions.value.printImage = 0;
            timeouts.printImage = null;
        }, 3000));
    }
}

/** This function hides the print cover after the user interacts with it. */
function hidePrintCover() {
    if(printCoverCloseInProgress || actions.value.printImage == 1) { return; }
    if(printCoverCloseTimeout != null) { clearTimeout(printCoverCloseTimeout); }
    printCoverCloseInProgress = true;

    printCoverCloseTimeout = setTimeout(() => {
        showPrintCover.value = false;
        printCoverCloseTimeout = null;
        printCoverCloseInProgress = false;
    }, 250);
}

/** This returns the image filename for the image export options. */
function getImageFilename() { return (DEFAULT_IMAGE_FILENAME + "." + qrcodeImageSuffix.value); }

/** This function returns a formatted phone number for the share popup to display. */
function formatPhoneNumber() { return ParsePhoneNumber(qrCodeLink.value.substring(4), "US").formatNational(); }

/** This function returns the current full URL as a string with the QR Data search parameter removed. */
function getParsedUrl() {
    const tempUrl = new URL(PERSONAL_WEBSITE_LINK + router.currentRoute.value.fullPath.substring(1));
    tempUrl.searchParams.delete("qrdata");
    return tempUrl;
}

/** This function triggers all parts of the lenis autoscroll for this popup. */
async function triggerLenisAutoScroll() {
    lenis.scrollTo("left", { immediate: true, lock: true, force: true });
    await sleep(500);
    const duration = ((lenis.dimensions.scrollWidth / lenis.dimensions.width) * 1.9);
    lenis.scrollTo("right", { duration, lock: true, force: true, onComplete: () => { manageLenisScrolling(); } });
}

/** This function starts a loop that enables the link at the top of the popup to autoscroll. */
function manageLenisScrolling() {
    autoscrollTimeout = setTimeout(() => {
        triggerLenisAutoScroll();
        autoscrollTimeout = null;
    }, 1500);
}

/**
 * This function sees and sets variables based on the scroll status and dimensions of the Link Text Element
 * @param {Boolean} forceDiffStatus This marks the function to act as if the scrollable status changed even if it did not.
 */
function setLinkTextScrollbar(forceDiffStatus = false) {
    if(!Boolean(linkTextRef.value) || !checkWebpageVisible()) { return; }
    const linkTextElement = linkTextRef.value;

    const scrollWidth = linkTextElement.scrollWidth;
    const clientWidth = linkTextElement.clientWidth;

    const oldScrollStatus = linkTextScrollable.value;
    linkTextScrollable.value = (scrollWidth > clientWidth);
    const diffStatus = ((oldScrollStatus != linkTextScrollable.value) || forceDiffStatus);

    if(linkTextScrollable.value) {
        linkTextScrollPercent.value = convertDecimalToPercent(linkTextElement.scrollLeft / (scrollWidth - clientWidth));
        linkTextinView.value = convertDecimalToPercent(clientWidth / scrollWidth);
    } else if(!linkTextScrollable.value && diffStatus) {
        linkTextScrollPercent.value = 0;
        linkTextinView.value = 100;
    }
}
</script>

<style lang="scss">
html {
    --mohit-share-popup-scale: min(
        1,
        calc(var(--true-100vw-safe) / 640px),
        calc(var(--true-100vh-safe) / 700px)
    ) !important;
}

.qrcode-mainPopup {
    position: fixed;
    --mohit-share-popup-edge: 600px;
    top: calc((100% - var(--mohit-share-popup-edge)) / 2);
    left: calc((100% - var(--mohit-share-popup-edge)) / 2);
    display: flex;
    justify-content: center;
    align-items: center;
    flex-direction: column;
    overflow: visible;
    width: var(--mohit-share-popup-edge);
    height: auto;
    aspect-ratio: 1 / 1;
    scale: var(--mohit-share-popup-scale, 1);
    border-radius: 10px;
    z-index: 1501;
    transform: scale(1);
    background: linear-gradient(
        150deg,
        var(--blue-zero) -8%,
        var(--blue-cobalt-light) 18% 22%,
        var(--blue-zero) 48% 52%,
        var(--blue-cobalt-light) 78% 82%,
        var(--blue-zero) 102%
    );
}
.share-popup-closing-cover {
    display: block;
    position: absolute;
    top: 0px;
    left: 0px;
    width: 100%;
    height: 100%;
    z-index: 10000;
    background: rgba(0, 0, 0, 0.05);
    border-radius: 0px;
}

#mohit-qrcode {
    margin: 10px 0px 7px 0px;
    width: calc(v-bind(QRCODE_EDGE_LENGTH) * 1px);
    height: calc(v-bind(QRCODE_EDGE_LENGTH) * 1px);
    border-radius: 15px;
    overflow: hidden;
    border: 2px solid black;
    background: #E5E5E5;
    transition: border 0.2s, box-shadow 0.2s;
    cursor: pointer;
    outline: none;
    position: relative;
    transform: scale(1);
}
#mohit-qrcode:focus, #mohit-qrcode:focus-visible {
    box-shadow: 0px 0px 10px 2px black;
}

#mohit-qrcode canvas, #mohit-qrcode svg, #mohit-qrcode img {
    width: 100%;
    height: 100%;
}
#mohit-qrcode img {
    border-radius: 12px !important;
}

.popup-qr-text {
    cursor: copy;
    height: fit-content;
    width: fit-content;
    max-width: calc((v-bind(QRCODE_EDGE_LENGTH) * 1px) - 60px);
    color: black;
    font-family: 'Lexend', sans-serif;
    font-size: 16px;
    background-color: white;
    padding: 7px 10px;
    margin-top: 10px;
    border-radius: 5px;
    border: 1px solid;
    text-align: center;
    overflow: hidden;
    scroll-behavior: auto;
    touch-action: none;
    transform: scale(1);
    &:hover { text-decoration: underline; }
}
.popup-qr-text p {
    width: max-content;
    height: fit-content;
    color: var(--blue-five);
    font-family: 'Roboto', sans-serif;
    font-size: 16px;
    font-weight: bold;
    padding: 1px 3px 0px 3px;
    white-space: nowrap;
}

.popup-qr-text-scrollBar {
    width: calc((v-bind(QRCODE_EDGE_LENGTH) * 1px) - 40px);
    height: 3px;
    border-radius: 5px;
    overflow: hidden;
    background-color: black;
    position: relative;
    touch-action: none;
}
.popup-qr-text-scrollBar .inner {
    position: relative;
    top: 0px;
    left: 0px;
    border-radius: 5px;
    background-color: var(--vibrant-flame);
    height: 100%;
    width: 100%;
}

.qrcode-mainPopup-options {
    display: flex;
    justify-content: center;
    flex-direction: row;
    height: fit-content;
    width: fit-content;
    gap: 7px;
}
.qrcode-mainPopup-btn {
    position: relative;
    padding: 6px;
    border: 2px solid;
    border-radius: 50%;
    transition: var(--default-transition), opacity 0.2s;
    display: flex;
    justify-content: center;
    align-items: center;
    background: var(--dark-background);
    color: var(--website-text);
    border-color: var(--website-text);
    transform: scale(1);
}

.qrcode-mainPopup-btn svg {
    width: 17px;
    height: 17px;
}
.qrcode-mainPopup-btn:hover {
    background-color: black;
    box-shadow: 0px 0px 10px black;
}

.qrcode-mainPopup-btn.light {
    color: var(--website-light-text);
    border-color: var(--website-light-text);
}
.qrcode-mainPopup-btn.yellow {
    color: var(--lightning-yellow);
    border-color: var(--lightning-yellow);
}
.qrcode-mainPopup-btn.white {
    color: white;
    border-color: white;
}
.qrcode-mainPopup-btn.no-action {
    @at-root #{chain-selector(&, 2)} {
        opacity: 0.5;
        cursor: not-allowed !important;
    }
}

.qrcode-mainPopup-close {
    --icon-edge: 18px;
    color: red;
    position: absolute;
    top: -1px;
    right: -1px;
    transition: box-shadow 0.2s, transform 0.2s;
    display: flex;
    justify-content: center;
    align-items: center;
    background: var(--dark-background);
    width: fit-content;
    height: fit-content;
    padding: 8px;
    border-radius: 2px 10px 2px 10px;
    border: 1px solid var(--dark-background);
    transform: scale(1);

    &:hover {
        box-shadow: 0px 0px 20px 3px black;
        transform: scale(1.1) translateX(-2px) translateY(2px);
    }
}
.qrcode-mainPopup-close svg {
    width: var(--icon-edge);
    height: var(--icon-edge);
}

.qrcode-mainPopup-btn_v2 {
    height: fit-content;
    width: fit-content;
    display: flex;
    justify-content: center;
    align-items: center;
    transform: scale(1);
}
.qrcode-mainPopup-btn_v3 {
    padding: 0px;
    height: 27px;
    width: 32px;
    border: 2px solid var(--globe-green);
    border-radius: 7px;
    display: flex;
    justify-content: center;
    align-items: center;
    background: var(--dark-background);
    color: var(--globe-green);
    font-family: 'Roboto', sans-serif;
    font-size: 12px;
    font-weight: bold;
    transition: box-shadow 0.2s;
    transform: scale(1);
}

.qrcode-mainPopup-btn_v3:hover {
    box-shadow: 0px 0px 3px 1px var(--blue-five);
}
.qrcode-mainPopup-btn_v3.selected {
    font-weight: bold;
    color: var(--globe-green-light);
}

.qrcode-image-options {
    position: absolute;
    top: calc(100% + 10px);
    height: fit-content;
    width: fit-content;
    padding: 3px 5px;
    gap: 5px;
    border-radius: 10px;
    display: flex;
    justify-content: center;
    align-items: center;
    flex-direction: row;
    background: var(--blue-one);
    box-shadow: 0px 0px 20px 2px black;
    transform: scale(1);
}
.qrcode-image-options::before {
    content: '';
    position: absolute;
    top: -16px;
    left: calc(50% - 9px);
    border-width: 9px;
    border-style: solid;
    border-color: transparent transparent var(--blue-one) transparent;
    filter: var(--filter-drop-shadow);
}

#mohit-qrcode-customPrint, .mohit-qrcode-customPrint {
    position: absolute;
    width: 0px;
    height: 0px;
    border: none;
    margin: 0px;
    padding: 0px;
    page-break-after: avoid;
    page-break-inside: avoid;
    break-after: avoid;
    break-inside: avoid;
}
.share-popup-initial-loadingBox {
    position: absolute;
    height: calc(100% + 4px);
    width: calc(100% + 4px);
    top: -2px;
    left: -2px;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: rgba(0, 0, 0, 0.75);
    z-index: 100;
    color: var(--vibrant-flame);

    & svg {
        width: 125px !important;
        height: 125px !important;
    }
}

.qrcode-popup-transition-enter-active {
    transition: transform 0.5s ease, opacity 0.5s ease;
    will-change: transform;
    transition-delay: 0s;
}
.qrcode-popup-transition-leave-active {
    transition: transform 0.5s, opacity 0.5s;
}

.qrcode-popup-transition-enter-from {
    opacity: 0;
    transform: scale(0.10);
}
.qrcode-popup-transition-leave-to {
    opacity: 0;
    transform: scale(0.10);
    user-select: none;
    pointer-events: none;
    touch-action: none;
    interactivity: inert;
}
.qrcode-popup-transition-enter-to, .qrcode-popup-transition-leave-from {
    opacity: 1;
    transform: scale(1);
}
</style>