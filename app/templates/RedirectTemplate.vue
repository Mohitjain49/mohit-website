<template>
<main class="personal-web-body">
    <div class="redirect-statement"> {{ ('Redirecting You To ' + link) }} </div>
</main>
</template>

<script setup>
const props = defineProps({
    link: { type: String, default: "" },
    title: { type: String, default: "" },
    desc: { type: String, default: "" }
});

const linkNotFound = (!props.link || typeof props.link !== "string" || !isStringUrl(props.link, { protocols: ['https'] }));
const titleNotFound = (!props.title || typeof props.title !== "string");
const descNotFound = (!props.desc || typeof props.desc !== "string");

const usuableTitle = (titleNotFound ? "" : props.title);
const usuableDesc = (descNotFound ? "" : props.desc);

// This throws an error if a proper link is not passed in this template as a property.
if(linkNotFound) { throw createError({ status: 500, message: "Invalid Link For Redirect Page." }); }

useHead(getMetaWithLink(usuableTitle, props.link, usuableDesc));
onAfterMounted(() => { window.location.replace(props.link); });
</script>

<style lang="scss" scoped>
.redirect-statement {
    width: calc(100% - 24px);
    height: calc(var(--true-100vh-safe) - 115px);
    padding: 25px 12px 0px 12px;
    font-size: get-bounded-fluid-width(25px, 15px, 700px);
    font-family: 'Lexend', 'Roboto', sans-serif;
    color: var(--website-text);
    text-align: center;
    display: flex;
    justify-content: center;
    align-items: center;
    flex-direction: column;
}
</style>