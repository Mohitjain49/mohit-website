<template>
<div class="newCard-container">
    <a href="/#ivue" id="ivue-nav-newCard" class="nav-newCard" ref="ivue-nav-card" v-pulse-loop>
        <div class="nav-newCard-header">
            <img :src="ivue_text" width="100" />
        </div>
        <div class="nav-newCard-picture">
            <img :src="main_webpage" width="77.5%" draggable="false" />
        </div>

        <div class="newCard-devStack">
            <div class="newCard-devStack-title"> My Duties </div>
            <div v-for="module in DEV_STACK" class="newCard-module">
                <img :src="module.icon" draggable="false" />
                <span> {{ module.title }} </span>
            </div>
            <div class="newCard-module">
                <font-awesome-icon icon="fa-laptop-code" class="web-dev" />
                <span> Web Development </span>
            </div>
            <div class="newCard-module">
                <font-awesome-icon icon="fa-users-rectangle" style="color: #F58A27" />
                <span> Mentoring Interns </span>
            </div>
        </div>

        <div class="nav-newCard-desc">
            As a lead software developer at iVue, I take charge of the company's full-stack application development.
        </div>
    </a>
</div>
</template>

<script setup>
import ivue_text from "~/assets/ivue/iVue_Black_Text_Cropped.png";
import main_webpage from "~/assets/ivue/iVue_Main_Website_Home.png";
import wiv_icon from "~/assets/ivue/Worlds_iVue_Icon.png";
import aws_icon from "~/assets/aws/AWS_Icon.png";

const router = useRouter();
const ivueNavCard = useTemplateRef('ivue-nav-card');

onAfterMounted(() => {
    if(!Boolean(ivueNavCard.value)) { return; }
    setNavCardAnimation(ivueNavCard.value);
    ivueNavCard.value.addEventListener("click", (event) => { onNavCardClick(event); }, { passive: false });
});

/**
 * This function runs when the user clicks on the Navigation Card.
 * @param {PointerEvent} event The event fired by the click.
 */
function onNavCardClick(event = null) {
    if(!event) { return; }
    event.preventDefault();
    router.push("/#ivue");
}

const DEV_STACK = [
    { title: "Worlds iVue", icon: wiv_icon },
    { title: "Cloud Architecture", icon: aws_icon },
];
</script>

<style lang="scss">
@use "~/styles/navcards";
</style>