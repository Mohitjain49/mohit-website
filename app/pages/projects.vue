<template>
<ParticlesBackground :particlesOptions="GREEN_BACKGROUND" />
<main id="project-page" class="personal-web-body transparent">
    <div class="main-nav-page-container">
        <h1 class="nav-page-title project"> My Projects </h1>
        <a id="main-projects-features-btn" href="/features/" ref="features-btn" title="Explore this Website's Unique Capabilities" v-pulse-loop>
            <FontAwesomeIcon icon="fa-bolt-lightning" />
            <span> Website Features </span>
        </a>

        <div class="main-nav-page extra-column">
            <MNDCard />
            <TictactoeNavCard />
            <PizzaProjectCard />
            <GlobeNavCard />
        </div>
        <div class="projects-homepage-btn" style="padding-bottom: 30px;">
            <RouterLink to="/" class="linkBtn-green" v-pulse-loop> Back To Home </RouterLink>
        </div>
    </div>
    <WebFooter />
</main>
</template>

<script setup>
const router = useRouter();
const featuresButtonRef = useTemplateRef('features-btn');

onAfterMounted(() => {
    if(!Boolean(featuresButtonRef.value)) { return; }
    setNavCardAnimation(featuresButtonRef.value);
    featuresButtonRef.value.addEventListener("click", (event) => { onFeaturesAnchorClick(event); }, { passive: false });
});

/**
 * This function runs when the user clicks on the features button.
 * @param {PointerEvent} event The event fired by the click.
 */
function onFeaturesAnchorClick(event) {
    if(!event) { return; }
    event.preventDefault();
    router.push("/features/");
}

useHead(getMeta("Mohit Jain | My Projects", "projects/",
    "On this page, I go into depth on the projects that I have made.",
    "rgb(0, 100, 0)"
));
</script>

<style lang="scss">
@use "~/styles/navpage";
#main-projects-features-btn {
    display: flex;
    justify-content: center;
    align-items: center;
    flex-direction: row;
    gap: 3px;
    width: get-bounded-fluid-width(330px, 315px, 400px);
    margin: 20px auto 0px;
    padding: 10px 0px;
    font-size: 25px;
    font-family: 'Lexend', sans-serif;
    font-weight: bold;
    border: 2px solid var(--lightning-yellow);
    border-radius: 15px;
    background-color: var(--dark-background);
    color: var(--lightning-yellow);
    transition: var(--default-transition);
}
#main-projects-features-btn:hover {
    box-shadow: 0px 0px 20px var(--lightning-yellow);
}

.projects-homepage-btn {
    height: 75px;
    width: 100%;
    display: flex;
    justify-content: space-evenly;
    align-items: center;
}
.projects-homepage-btn a {
    cursor: pointer;
    height: 45px;
    width: 250px;
    display: flex;
    justify-content: center;
    align-items: center;
    color: var(--globe-green-opaque);
    font-size: 20px;
    font-weight: bold;
    font-family: 'Lexend', 'Roboto', sans-serif;
    border-radius: 10px;
    text-decoration: none;
    border: var(--empty-border);
    background-color: var(--globe-green-light);
    transition: var(--default-transition), scale 0.2s;
}
.projects-homepage-btn a:hover {
    border-color: var(--globe-green-opaque);
    scale: 1.1;
}
</style>