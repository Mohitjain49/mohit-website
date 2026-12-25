<template>
<ParticlesBackground :particlesOptions="FEATURES_BACKGROUND" />

<main id="features-page" class="personal-web-body">
    <div class="features-section">
        <div class="features-main-header" ref="features-header">
            <h1> <FontAwesomeIcon icon="fa-bolt-lightning" /> Features </h1>
        </div>
        <div class="features-main-desc" ref="features-desc">
            I use this website as a way to test out a few code libraries and Web APIs. 
            Afterwards, I incorporate some these features into Worlds iVue and other websites I develop.
        </div>

        <div class="feature-notes">
            <div v-for="entity in FEATURE_ENTITIES" class="features-note-container" ref="cardRefs">
                <MohitWebsiteNote :link="entity.link"
                    :color="entity.color"
                    :desc="entity.desc"
                    :faIcon="entity.icon.faIcon"
                    :id="entity.icon.id"
                    :name="entity.name"
                    :size="entity.icon.size"
                />
            </div>
        </div>
    </div>
    <WebFooter />
</main>
</template>

<script setup>
const cardRefs = ref([]);
const featuresHeaderRef = useTemplateRef('features-header');
const featuresDescRef = useTemplateRef('features-desc');

useIntersectionObserver(cardRefs, (entry) => {
    for(let i = 0; i < entry.length; i++) {
        const observed = entry[i];
        addNoteCardAnimation(observed.target, observed.isIntersecting);
    }
});

// This animates the main title and description for this page upon entering it.
onAfterMounted(() => {
    if(getCssInnerWidth() <= 450) { return; }
    const elements = [featuresHeaderRef.value, featuresDescRef.value];

    for(let i = 0; i < elements.length; i++) {
        const item = elements[i];
        if(!Boolean(item) || !Boolean(item.classList)) { return; }
        item.classList.add("animate__animated", ("animate__lightSpeedIn" + ((i % 2 == 0) ? "Left" : "Right")));
    }
});

useHead(getMeta("Mohit Jain | Features", "features",
    "My website utilizes multiple code libraries and Web APIs to make unique features " +
        "such as a screen wake lock and a barcode and qrcode reader."
));
</script>

<style scoped lang="scss">
.personal-web-body#features-page {
    background-color: rgba(0, 0, 0, 0.4);
}
.features-section {
    --feature-columns: min(4, round(down, calc((var(--true-100vw-safe) - 35px) / 400px)));
    background: transparent;
    height: fit-content;
    min-height: var(--body-height);
    width: calc(var(--feature-columns) * 400px);
    margin: 0px auto;
    padding-bottom: 60px;
}
.feature-notes {
    display: grid;
    width: 100%;
    grid-template-columns: repeat(var(--feature-columns), 1fr);
}

.features-main-header {
    grid-column: span var(--feature-columns);
    height: fit-content;
    width: 100%;
    padding-top: 50px;
    text-align: center;
    display: flex;
    justify-content: center;
    align-items: center;
}
.features-main-header h1 {
    display: flex;
    justify-content: center;
    align-items: center;
    flex-direction: row;
    height: fit-content;
    width: fit-content;
    font-size: 100px;
    font-family: 'Lexend', 'sans-serif';
    font-weight: bold;
    color: var(--lightning-yellow);
    text-shadow: 0px 0px 15px var(--lightning-yellow);
}

.features-main-desc {
    font-size: 27px;
    font-family: 'Lexend', 'sans-serif';
    width: calc(100% - 30px);
    height: fit-content;
    padding: 20px 15px;
    grid-column: span var(--feature-columns);
    color: var(--lightning-yellow);
    text-align: center;
    line-height: 35px;
}
.features-note-container {
    height: 500px;
    width: 100%;
    min-width: 400px;
    display: flex;
    justify-content: center;
    align-items: center;
}

@include dynamic-less-equal-width-rule-scopedBlock(825) {
    .features-section { padding-bottom: 60px; }
    .features-note-container { min-width: 0px; }

    .feature-notes { grid-template-columns: 1fr; }
    .features-main-header, .features-main-desc { grid-column: span 1; }
    .features-main-header h1 { font-size: 75px; }

    .features-main-desc {
        font-size: 20px;
        line-height: 28px;
        margin-bottom: 0px;
        text-align: left;
    }
}
@include dynamic-less-equal-width-rule-scopedBlock(500) {
    .features-main-header h1 { font-size: 52px; }
    .features-section { width: calc(100% - 20px); }
}
</style>