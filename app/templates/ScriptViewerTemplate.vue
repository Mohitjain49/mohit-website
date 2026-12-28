<style lang="scss">
@use "@/styles/scriptpage";
</style>

<template>
<main id="script-page" class="personal-web-body" ref="hosted-script-webpage">
    <div class="hosted-script-fs-padding" v-if="fullScreenSet"></div>
    <div id="mohit-main-script" :class="['mohit-main-script', (webData.fullyMounted ? 'client-mode' : '')]">
        <ScriptTopBar />
        <ScriptCodeHtml ref="hosted-script-webpage-body" :index="props.index" />
        <HostedFileBottomBar v-if="fullScreenSet" />
    </div>

    <template v-if="fullScreenSet">
        <div class="hosted-script-fs-padding bottom"></div>
        <div class="hosted-script-fs-side-padding"></div>
        <div class="hosted-script-fs-side-padding right"></div>
    </template>

    <template v-if="fullScreenSet">
        <QrcodeTool v-if="webData.showSharePopup" />
        <FullScreenScrollBar :fs-element="webpageRef" />
        <VolumeWidget />
        <WebCover v-if="webData.useWebpageCover" :zIndex="500" />
    </template>

    <template v-if="(webpageMounted && webData.fullyMounted)">
        <ScriptLineOptions />
        <ScriptScrollBar />
    </template>

    <ScriptsMenu v-if="webData.fullyMounted" />
    <WebFooter v-if="!fullScreenSet" />
    <ParticlesBackground :particles-options="CODE_ICON_BACKGROUND" />
</main>
</template>

<script setup>
const scriptsStore = useScriptsStore();
const webData = useWebsiteDataStore();
const fullScreenSet = getFullScreenSet();

const props = defineProps({ index: { type: Number, required: true } });
const webpageRef = useTemplateRef('hosted-script-webpage');
const webpageBodyRef = useTemplateRef('hosted-script-webpage-body');
const webpageMounted = ref(false);

// This mounts a Hosted Script Webpage.
onAfterMounted(async () => {
    await webpageBodyRef.value?.refresh();
    await nextTick();
    await scriptsStore.mountScriptPage();
    webpageMounted.value = true;
});

// This unmounts a Hosted Script Webpage.
onBeforeUnmount(() => {
    scriptsStore.unmountScriptPage();
    webpageMounted.value = false;
});

const PAGE_METADATA = [
    {
        title: "Mohit Jain | My AWS Deployment Script",
        route: "aws-deploy-script",
        desc: "This page shows my AWS deployment script that I use for my websites and web applications.",
        type: "default"
    },
    {
        title: "Mohit Jain | My Unix Shell",
        route: "unix-shell",
        desc: "I developed a lightweight Unix shell that uses system calls like \"fork\" and \"pipe\" to run basic user commands like \"ls\", \"cd\", and \"grep\".",
        type: "default"
    },
    {
        title: "Mohit Jain | My Upgrade Script",
        route: "upgrade-script",
        desc: "This page shows my upgrade script that I use manage my web projects.",
        type: "default"
    },
    {
        title: "Mohit Jain | My Thread Pool Implementation",
        route: "threadpool",
        desc: "I developed a lightweight Unix shell that uses concepts like Mutexes to create a functioning thread pool.",
        type: "default"
    },
    {
        title: "Mohit Jain | My Docker Utility Script",
        route: "use-docker-script",
        desc: "I developed a script that allows me and other users to easily use Docker with my website and other web applications.",
        type: "default"
    },
];

const CURRENT_METADATA = PAGE_METADATA[props.index];
useHead(getMeta(CURRENT_METADATA.title, CURRENT_METADATA.route, CURRENT_METADATA.desc, "#4d3e3e", CURRENT_METADATA.type));
</script>