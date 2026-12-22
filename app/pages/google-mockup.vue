<template>
<div id="google-mockup-page" :class="['personal-web-body', (isDarkMode ? 'dark-mode' : '')]">
    <div class="gMockup-center">
        <template v-if="!directionsOpen">
            <h1 class="gMockup-title animate__animated animate__bounceIn"> Google </h1>
            <input type="text" id="search" v-model="gSearchInput" class="gMockup-search-bar animate__animated animate__bounceIn" placeholder="Search Google or type a URL" />

            <div class="gMockup-main-buttons">
                <button @click="searchOnGoogle()" class="gMockup-search-btn animate__animated animate__bounceIn"> Google Search </button>
                <RouterLink to="/skills/#google" class="gMockup-search-btn animate__animated animate__bounceIn">
                    <span style="margin-right: 5px;"> See My Skills </span>
                    <FontAwesomeIcon icon="fa-code" />
                </RouterLink>
            </div>
        </template>
        <template v-if="directionsOpen">
            <div class="markdown-body animate__animated animate__fadeIn">
                <h1><strong>Main Points</strong></h1>
                <ul>
                    <li><p>This Google Mockup Assignment is an easy way for new frontend developers to learn the basics of <a href="https://vuejs.org/">Vue.js</a> and frontend development. This is how I started, and I give this task to basically all aspiring frontend developers at iVue as an intro task for the iVue Website Development Team. This does not have any prerequisites except a desire to learn.</p></li>
                    <li><p>Here is a link to the website: <a href="https://www.google.com/">https://www.google.com/</a></p></li>
                    <li><p>This mockup must be coded in <a href="https://vuejs.org/">Vue.js</a>. There is a guide on the website to help you get started (<a href="https://vuejs.org/guide/quick-start.html">https://vuejs.org/guide/quick-start.html</a>).</p></li>
                    <li><p><strong>The point of mockup assignment is to ensure that all the necessary apps and dependencies like Node.js and GitHub Desktop are installed on your computer for this project and future ones.</strong></p></li>
                    <li><p>Except for the points below, everything must look and operate <strong>THE EXACT SAME</strong> as the initial website.</p></li>
                    <li><p>The mockup doesn’t need to have any search functionality. The main point to get out of this is User Interface development, not full on functionality.</p></li>
                    <li><p>The settings button at the bottom right doesn’t need to have a popup. Instead, it should turn the app between light and dark mode.</p></li>
                </ul>

                <h1><strong>Restrictions</strong></h1>
                <ul>
                    <li>Make sure to do this <strong>ON YOUR COMPUTER</strong>. You will need to install <a href="https://nodejs.org/en">Node.js</a> and <a href="https://code.visualstudio.com/">Visual Studio Code</a>, on top of learning how to configure them for developing a Vue.js app. The Vue.js website can help.</li>
                    <li>Do not code this online on something like StackBlitz.</li>
                    <li>You are not allowed to use any Artificial Intelligence except for ChatGPT, Deepseek, Gemini, or Meta AI. Other models like Claude and Bolt will not help you learn, which is the main point of this assignment.</li>
                </ul>

                <h1><strong>Reports</strong></h1>
                <ul>
                    <li>Each week, you must make a report on your progress to me. These will include screenshots of your code AND how the User Interface looks.</li>
                    <li>At the end, please make an Account on GitHub, make a new public project for your google mockup, then send me the repository link so I can review your code.</li>
                </ul>

                <p>Reach out to me with any questions you might have. While you'll receive minimal help from me, I will answer your questions with "go to ChatGPT" or an actual answer, so don't hesitate to ask me anything should you feel that you require my assistance.</p>
                <p>Good Luck! Make sure you work diligently on this so you don't fall behind.</p>
            </div>
            <button @click="toggleDirections()" class="gMockup-directions-btn animate__animated animate__bounceIn"> Close Directions </button>
        </template>
    </div>

    <footer class="gMockup-bottom-bar">
        <button @click="toggleDirections()">
            <span> {{ ((directionsOpen ? 'Close' : 'Open') + ' Directions') }} </span>
        </button>
        <button @click="toggleDarkMode()" :title="(isDarkMode ? 'Switch To Light Mode' : 'Switch To Dark Mode')">
            <span> {{ ('Dark Mode: ' + (isDarkMode ? 'On' : 'Off')) }} </span>
            <FontAwesomeIcon :icon="(isDarkMode ? 'fa-moon' : 'fa-sun')" />
        </button>
    </footer>
</div>
</template>

<script setup>
const router = useRouter();
const gSearchInput = ref("");

const isDarkMode = ref(false);
const routeHash = computed(() => { return router.currentRoute.value.hash; });
const directionsOpen = useState("g-mockup-directions-open", () => { return false; });

// This watcher watches the route hash to update if the directions should be open or not.
const directionsWatcher = watch(routeHash, () => { updateDirectionsState(); }, { immediate: false });

onMounted(() => {
    updateDirectionsState();
    directionsWatcher.resume();

    if((typeof window !== 'undefined') && (typeof window.matchMedia === 'function')) {
        if(window.matchMedia('(prefers-color-scheme: dark)').matches) { toggleDarkMode(); }
    }
});

/** This function toggles whether the page is in dark mode or not. */
function toggleDarkMode() { isDarkMode.value = !isDarkMode.value; }

/** This function toggles whether the directions for the assignments are open or not. */
function toggleDirections() {
    router.push({ path: router.currentRoute.value.path, hash: (directionsOpen.value ? '' : '#directions') });
}

/** This function opens up Google.com to search up something the visitor wants. */
function searchOnGoogle() {
    if(gSearchInput.value === "") { return; }
    window.open(`https://www.google.com/search?q=${encodeURIComponent(gSearchInput.value)}`, "_blank"); 
}

/** This function updates the directions state on if it needs to be open or not. */
function updateDirectionsState() { directionsOpen.value = (routeHash.value === "#directions"); }

useHead(getMeta("Mohit Jain | Google Mockup", "google-mockup",
    "This is a simple project I give to new frontend developers to introduce them to Vue.js development.",
    "#FFFFFF"
));
</script>

<style lang="scss">
#google-mockup-page {
    background-color: white;
    color: #121212;
    height: fit-content;
    min-height: calc(100% - 60px);
}
#google-mockup-page.dark-mode {
    background-color: #121212;
    color: #e0e0e0;
}

.gMockup-center {
    height: fit-content;
    min-height: calc(var(--true-100vh-safe) - 160px);
    padding: 30px 0px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
}

.gMockup-title {
    color: #3670ee;
    font-size: get-bounded-fluid-width(80px, 70px, 500px);
    margin-bottom: 20px;
    font-family: 'Monserrat', sans-serif;
}
.dark-mode .gMockup-title {
    color: #e0e0e0 !important;
}

.gMockup-search-bar {
    width: 80%;
    max-width: 600px;
    height: 32px;
    border: 1px solid #3670ee;
    background: white;
    color: #121212;
    padding: 10px;
    font-size: 16px;
    vertical-align: middle;
    border-radius: 24px;
}
.dark-mode .gMockup-search-bar {
    border: 2px solid #a5a5a5;
    background: #3d3d3d;
    color: #e0e0e0;
}

.gMockup-main-buttons {
    height: fit-content;
    width: fit-content;
    margin-top: 25px;
    margin-bottom: 60px;
    display: flex;
    justify-content: center;
    align-items: center;
    flex-direction: row;
    gap: 10px;
}

.gMockup-search-btn {
    height: fit-content;
    width: fit-content;
    padding: 10px;
    color: #121212;
    background-color: #dededf;
    border: var(--thin-empty-border);
    border-radius: 10px;
    font-size: 16px;
    font-family: 'Montserrat', sans-serif;
    transition: var(--default-transition);
    display: flex;
    justify-content: center;
    align-items: center;
    flex-direction: row;
}
.gMockup-search-btn:hover {
    box-shadow: 0px 0px 10px gray;
    border-color: #3670ee;
}

.dark-mode .gMockup-search-btn {
    color: #f8f9fa;
    background-color: #303134;
}
.dark-mode .gMockup-search-btn:hover {
    box-shadow: 0px 0px 10px gray;
    border-color: #f8f9fa;
}

.gMockup-bottom-bar {
    position: relative;
    width: 100%;
    height: 40px;
    background-color: #e0e0e0;
    z-index: 100;
    display: flex;
    align-items: center;
    justify-content: space-between;
}
.dark-mode .gMockup-bottom-bar {
    background-color: #222 !important;
    color: #e7d9d9 !important;
    border-top: none !important;
    box-shadow: none !important;
}

.gMockup-bottom-bar button {
    margin: 0px 15px;
    font-size: 15px;
    font-family: 'Montserrat', sans-serif;
    font-weight: bold;
    color: #333;
    user-select: none;
    padding: 5px;
    border-radius: 10px;
    transition: var(--default-transition);
}
.dark-mode .gMockup-bottom-bar button {
    color: #ebebeb;
}
.gMockup-bottom-bar button svg {
    margin-left: 5px;
}

.gMockup-bottom-bar button:hover {
    background-color: #12121230;
}
.dark-mode .gMockup-bottom-bar button:hover {
    background-color: #e0e0e060;
}

#directions {
    margin: 0px;
    margin-top: 30px;
    border: 2px solid #3d3d3d;
    background-color: lightgray;
    scroll-margin-top: 70px;
}
.dark-mode #directions {
    border-color: transparent;
    background-color: white;
}

.gMockup-directions-btn {
    height: fit-content;
    width: fit-content;
    margin-top: 15px;
    margin-bottom: 30px;
    padding: 10px;
    color: red;
    background-color: lightgray;
    border: 2px solid;
    border-radius: 10px;
    font-size: 18px;
    font-weight: bold;
    font-family: 'Montserrat', sans-serif;
    transition: var(--default-transition);
}
.gMockup-directions-btn:hover {
    background-color: #fad8d8;
    box-shadow: 0px 0px 10px red;
}

.markdown-body {
    width: calc(100% - 70px);
    max-width: 1000px;
    padding: 15px;
    border-radius: 5px;
    height: fit-content;
    margin: 0px auto;
    background-color: #f2f2f2;
    font-family: 'Roboto', sans-serif;
    border: 2px solid black;
}
.dark-mode .markdown-body {
    background-color: #FFFFFF;
}

.markdown-body h1, .markdown-body p, .markdown-body li, .markdown-body div {
    color: black !important;
    font-family: 'Roboto', sans-serif;
}
.markdown-body a {
    color: #517ac7;
    text-decoration: underline;
    font-family: 'Roboto', sans-serif;
}

.markdown-body h1 {
    font-size: 27px;
}
.markdown-body ul {
    margin-top: 0px;
}

.markdown-body a {
    border-top-left-radius: 3px;
    border-top-right-radius: 3px;
    transition: background-color 0.2s;
}
.markdown-body a:hover {
    background-color: rgb(0, 110, 255, 0.2);
}

@include dynamic-less-equal-width-rule-noScopedBlock(850) {
    .markdown-body h1 { font-size: 20px; }
    .markdown-body p, .markdown-body li, .markdown-body div { font-size: 13px; }
}
@include dynamic-less-equal-width-rule-noScopedBlock(600) {
    .markdown-body h1 { font-size: 17px; }
    .markdown-body p, .markdown-body li, .markdown-body div { font-size: 11px; }
}
</style>