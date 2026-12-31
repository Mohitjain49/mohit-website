<template>
<main id="SWEG_Webpage" class="personal-web-body">
    <div class="sweg-webpage-body">
        <Transition :name="sectionTransition" :duration="505">
            <div class="sweg-webpage-section" v-show="(currentFocusedDot == 1)">
                <img class="sweg-image" :src="sweg_shield" draggable="false" />
            </div>
        </Transition>
        <Transition :name="sectionTransition"  :duration="505">
            <div class="sweg-webpage-section" v-show="(currentFocusedDot == 2)">
                <img class="sweg-image" :src="sweg_shield" draggable="false" />
            </div>
        </Transition>
        <Transition :name="sectionTransition"  :duration="505">
            <div class="sweg-webpage-section" v-show="(currentFocusedDot == 3)">
                <img class="sweg-image" :src="sweg_shield" draggable="false" />
            </div>
        </Transition>
        <Transition :name="sectionTransition"  :duration="505">
            <div class="sweg-webpage-section" v-show="(currentFocusedDot == 4)">
                <img class="sweg-image" :src="sweg_shield" draggable="false" />
            </div>
        </Transition>

        <div class="sweg-webpage-section-dots">
            <RouterLink v-for="slideNum in slides"
                :to="(routePath + '?slide=' + String(slideNum))"
                :class="['dot', (currentFocusedDot == slideNum ? 'focused' : '')]"
            />
        </div>
    </div>
    <WebFooter />
</main>
</template>

<script setup>
import sweg_shield from "~/assets/402D_SWEG_Shield.png";
const NUM_SLIDES = 4;

const router = useRouter();
const routePath = computed(() => { return router.currentRoute.value.path; });
const sectionTransition = computed(() => {
    return ('sweg-webpage-section-transition_' + String((oldFocusedDot.value > currentFocusedDot.value) ? 2 : 1));
});

const slides = ref(Array.from({ length: NUM_SLIDES }, (_, i) => { return (i + 1); }));
const webpageMounted = ref(false);
const oldFocusedDot = ref(1);

/** This reads the URL to determine the current slide. */
const currentFocusedDot = computed(() => {
    const data = (router.currentRoute.value.query.slide ?? null);
    return (Boolean(data) ? Number(data) : 1);
});

onBeforeMount(() => { setProperSlideQuery(false); });
onBeforeUnmount(() => { webpageMounted.value = false; });

onAfterMounted(() => {
    webpageMounted.value = true;
    setProperSlideQuery(true);
});
watch(currentFocusedDot, (newValue, oldValue) => {
    setProperSlideQuery(true);
    oldFocusedDot.value = oldValue;
});

/** This sets a proper slide query for the webpage. */
function setProperSlideQuery(watchCallback = false) {
    if(watchCallback && !webpageMounted.value) { return; }
    const focusedDot = currentFocusedDot.value;

    if(isNaN(focusedDot) || focusedDot < 1) {
        router.replace("/402d-sweg/?slide=1");
    } else if(focusedDot > NUM_SLIDES) {
        router.replace("/402d-sweg/?slide=" + String(NUM_SLIDES));
    } else if(!Number.isInteger(focusedDot)) {
        router.replace("/402d-sweg/?slide=" + String(Math.floor(focusedDot)));
    }
}

useHead(getMeta("Mohit Jain | My Work In The 402D Software Engineering Group", "402d-sweg", "", "black"));
</script>

<style scoped lang="scss">
.personal-web-body#SWEG_Webpage {
    padding-top: 50px;
    min-height: var(--body-height);
    --min-content-height: 320px;
}

.sweg-webpage-body {
    position: relative;
    width: 100%;
    height: var(--body-height);
    min-height: var(--min-content-height);
    display: flex;
    justify-content: center;
    align-items: center;
    flex-direction: row;
    background-image: radial-gradient(circle at center, #cfcfcf 0%, #e2e2e2 20%, #004DA7 100%);
    padding-bottom: 10px;
    overflow: hidden;
}
.sweg-webpage-section {
    position: absolute;
    top: 0px;
    left: 0px;
    width: 100%;
    height: 100%;
    display: flex;
    justify-content: center;
    align-items: center;
    flex-direction: row;
    background: transparent;
}

.sweg-webpage-section-dots {
    --section-dots-scale: clamp(0.8, calc(var(--body-height) / (var(--min-content-height) * 1.25)), 1);
    scale: var(--section-dots-scale);
    position: absolute;
    bottom: calc(20px * var(--section-dots-scale));
    left: 0px;
    right: 0px;
    height: 30px;
    width: fit-content;
    min-width: 30px;
    background-color: black;
    border: 2px solid white;
    border-radius: 16px;
    box-shadow: 0px 0px 10px 1px black;
    margin: 0px auto;
    display: flex;
    justify-content: center;
    align-items: center;
    flex-direction: row;
    gap: 8px;
    padding: 0px 8px;
}
.sweg-webpage-section-dots .dot {
    height: 12px;
    width: 12px;
    border-radius: 50%;
    background-color: rgba(255, 255, 255, 0.36);
    border: 2px solid white;
    transition: background-color 0.2s;
    &.focused { background-color: rgb(255, 255, 255); }
}

.sweg-image {
    width: min(
        calc(#{max(var(--body-height), var(--min-content-height))} * 0.7),
        calc(#{max(var(--true-100vw-safe), 375px)} * 0.85)
    );

    height: auto;
    user-select: none;
}

.sweg-webpage-section-transition_1-enter-active, .sweg-webpage-section-transition_1-leave-active,
.sweg-webpage-section-transition_2-enter-active, .sweg-webpage-section-transition_2-leave-active {
    transition: transform 0.5s, opacity 0.24s !important;
}

.sweg-webpage-section-transition_1-enter-from, .sweg-webpage-section-transition_1-leave-to,
.sweg-webpage-section-transition_2-enter-from, .sweg-webpage-section-transition_2-leave-to {
    opacity: 0;
}

.sweg-webpage-section-transition_1-enter-to, .sweg-webpage-section-transition_1-leave-from,
.sweg-webpage-section-transition_2-enter-to, .sweg-webpage-section-transition_2-leave-from {
    opacity: 1;
    transform: translateX(0%);
}

.sweg-webpage-section-transition_1-enter-from, .sweg-webpage-section-transition_2-leave-to { transform: translateX(100%); }
.sweg-webpage-section-transition_1-leave-to, .sweg-webpage-section-transition_2-enter-from { transform: translateX(-100%); }
</style>