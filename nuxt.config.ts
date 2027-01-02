import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { globSync } from 'fast-glob';

import { addComponent } from "@nuxt/kit";
import { imagetools } from "vite-imagetools";
import type { Plugin } from "vite";

import usePageTemplates from "./page-templates.config";
import editGeneratedPrerenderContent from "./prerender-generate.config";
// import pwaConfig from "./pwa.config";

/** This is my website's version number. */
const VERSION_NUMBER: string = (JSON.parse(readFileSync("./package.json", "utf8")).version || "4.0.0");
const PERSONAL_MAIN_WEBSITE = "https://www.mohit-jain.com";
const DEV_SERVER_PORT_NUMBER = 5700;
const ASSETS_INLINE_KB_LIMIT = 20;

const RUNNING_DOCKER_ENV = (process.env.DOCKER_SCRIPT === "true");
const USING_MOBILE_EMULATOR = (process.env.MOBILE_EMULATOR === "true");
const SOURCEMAPS_ENABLED = (process.env.SOURCEMAPS_ENABLED === "true");

const GOOGLE_CLOUD_OAUTH_CLIENT_ID: string = (process.env.GOOGLE_CLOUD_OAUTH_CLIENT_ID || "");
const GOOGLE_DRIVE_PICKER_DEVELOPER_KEY: string = (process.env.GOOGLE_DRIVE_PICKER_DEVELOPER_KEY || "");
const GOOGLE_DRIVE_PICKER_APP_ID: string = (process.env.GOOGLE_DRIVE_PICKER_APP_ID || "");

/**
 * ------------------------------------------------------------------------------------------------------------------------------------
 * Note: To use the Mobile Emulator, set the env variable "MOBILE_EMULATOR" to "true" and go to "10.0.2.2:5700" on the mobile emulator.
 * ------------------------------------------------------------------------------------------------------------------------------------
 */

/** This fetches all the Vue.js Directive Plugins that this project uses so they are registered here. */
const VUE_DIRECTIVE_PLUGINS = globSync("app/directives/**/*.{ts,js}", {
    cwd: __dirname,
    absolute: true
});

/** This is a list containing all routes that should be excluded from the sitemap on build. */
const SITEMAP_EXCLUDED_ROUTES = [
    "/repo", "/repository", "/code", "/codesandbox", "/code-sandbox", "/commits",
    "/globe", "/mnd", "/pizza", "/sublo", "/code-scanner",
    "/ivue", "/ivuemedia", "/ivuerobotics", "/worldsivue", "/wiv", "/worlds-ivue", "/floridaman",
    "/email", "/github", "/gitlab", "/linkedin", "/discord", "/steam",
    "/static-icons/**", "/mohit-website/**", "/mohit-website", "/sitemap"
];

/** This is a list of all the TypeScript dependencies used to make developing code easier. */
const TS_TYPES = [
    '@types/node', '@types/validator', '@types/lodash-es',
    '@types/google.picker', '@types/google.accounts', '@types/gapi',
    '@types/wicg-file-system-access', '@types/jsdom'
];

/** This function prevents any auto-scrolling before the website's internal JS can kick in. */
const NO_SCROLL_FUNCTION = "if(\'scrollRestoration\' in history) { history.scrollRestoration = \'manual\'; }";

/**
 * This function is ran to confirm whether to inline a style block.
 * @param id The id of the resource asking to inline a style block.
 */
function inlineStylesCallback(id?: string) {
    if(!Boolean(id) || (typeof id !== "string")) { return false; }
    return !(id.includes('?inline'));
}

/** This plugin adds a null "alt" attribute to any image tag that doesn't already have an "alt" attribute. */
const AUTO_ALT_PLUGIN: Plugin = {
    name: 'vite-plugin-auto-null-alt',
    enforce: 'pre', 
    transform(code, id) {
        if(!id.endsWith('.vue') && !id.endsWith('.md')) { return; }
        const missingAltRegex = /<img\s+(?![^>]*\balt\b)([^>]+)>/g;
        const updatedCode = code.replace(missingAltRegex, (match, attributes) => { return `<img alt="" ${attributes}>`; })
        return { code: updatedCode, map: null }
    }
}

/** This plugin reloads the client when a page change is detected. */
const WINDOW_RELOAD_PLUGIN: Plugin = {
    name: 'vite-plugin-window-reload-mohit',
    configureServer(viteServer) {
        viteServer.watcher.on("all", (event, path) => {
            viteServer.ws.send('dev:window:reload', { event, path });
        });
    }
}

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
    compatibilityDate: '2026-10-05',
    devtools: { enabled: false },
    ssr: true,
    devServer: {
        port: DEV_SERVER_PORT_NUMBER,
        host: ((USING_MOBILE_EMULATOR || RUNNING_DOCKER_ENV) ? "0.0.0.0" : "localhost")
    },
    app: {
        baseURL: "/",
        head: {
            htmlAttrs: { lang: "en-US" },
            script: [{ type: 'text/javascript', tagPosition: 'head', innerHTML: NO_SCROLL_FUNCTION }],
            meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=contain' }],
            link: [{ rel: 'manifest', href: '/manifest.webmanifest' }]
        }
    },
    modules: [
        '@vueuse/nuxt', '@pinia/nuxt', '@nuxt/fonts', "nuxt-vitalizer",
        '@nuxtjs/sitemap', '@nuxtjs/robots', '@stefanobartoletti/nuxt-social-share',
        (_, nuxt) => {
            addComponent({
                name: 'FontAwesomeIcon',
                export: 'FontAwesomeIcon',
                filePath: "@fortawesome/vue-fontawesome"
            })
        }
    ],

    plugins: [...VUE_DIRECTIVE_PLUGINS],
    components: [{ path: '~/components', pathPrefix: false, extensions: ['vue'] }],
    pinia: { storesDirs: ['./stores/**'] },
    css: ['@fortawesome/fontawesome-svg-core/styles.css', '~/styles/mainstyles.scss', '~/styles/navmenu.scss'],

    runtimeConfig: {
        public: {
            version: VERSION_NUMBER,
            buildDate: (new Date().toISOString()),
            GOOGLE_CLOUD_OAUTH_CLIENT_ID,
            GOOGLE_DRIVE_PICKER_DEVELOPER_KEY,
            GOOGLE_DRIVE_PICKER_APP_ID
        }
    },
    imports: {
        dirs: ['~/stores/**', '~/utils/**'],
        presets: [
            {
                from: 'lodash-es',
                imports: [
                    { name: "clamp", as: "clampNumber" },
                    { name: "round", as: "roundNumber" },
                    { name: "hasIn", as: "hasVariable" }
                ]
            },

            { from: 'validator/es/lib/isEmail', imports: [{ name: "default", as: "isStringEmail" }] },
            { from: 'validator/es/lib/isURL', imports: [{ name: "default", as: "isStringUrl" }] },
            { from: 'validator/es/lib/isMailtoURI.js', imports: [{ name: "default", as: "isStringMailtoUri" }] }
        ]
    },
    build: {
        transpile: [
            '@fortawesome/fontawesome-svg-core',
            '@fortawesome/free-solid-svg-icons',
            '@fortawesome/free-brands-svg-icons',
            '@fortawesome/vue-fontawesome'
        ]
    },
    nitro: {
        static: true,
        prerender: { concurrency: 1 },
        preset: "static",
        hooks: { "prerender:generate"(route) { editGeneratedPrerenderContent(route); }}
    },
    fonts: {
        cache: false,
        defaults: {
            subsets: ['latin', 'latin-ext'],
            styles: ['normal']
        },
        families: [
            { name: "Lexend", subsets: ['latin', 'latin-ext'], provider: "fontsource" },
            { name: "Roboto", subsets: ['latin', 'latin-ext'], provider: "fontsource" },
            { name: "Montserrat", subsets: ['latin', 'latin-ext'], provider: "fontsource" }
        ]
    },

    routeRules: { '/**': { appLayout: false }},
    router: { options: { sensitive: true }},
    vitalizer: { disablePrefetchLinks: true, disablePreloadLinks: false },

    features: { inlineStyles: (id?: string) => { return inlineStylesCallback(id); }},
    hooks: { 'pages:extend'(pages) { usePageTemplates(pages); }},
    site: { url: PERSONAL_MAIN_WEBSITE, name: "Mohit Jain | My Portfolio" },
    sitemap: {
        zeroRuntime: true,
        exclude: SITEMAP_EXCLUDED_ROUTES,
        defaults: { lastmod: (new Date().toISOString().split('T')[0]) },
        xsl: false
    },

    sourcemap: SOURCEMAPS_ENABLED,
    socialShare: { baseUrl: PERSONAL_MAIN_WEBSITE },
    watch: ['./scripts/**', './tests/**', "./page-templates.config.ts", "./pwa.config.ts" ],
    experimental: {
        appManifest: true,
        typedPages: true,
        payloadExtraction: false,
        componentIslands: true,
        webmcp: false,
        parallelBuild: false
    },

    vite: {
        server: {
            ws: {
                protocol: (RUNNING_DOCKER_ENV ? 'ws' : undefined),
                host: (RUNNING_DOCKER_ENV ? '0.0.0.0' : undefined),
                port: (RUNNING_DOCKER_ENV ? DEV_SERVER_PORT_NUMBER : undefined),
                clientPort: (RUNNING_DOCKER_ENV ? DEV_SERVER_PORT_NUMBER : undefined)
            },
            watch: {
                usePolling: (RUNNING_DOCKER_ENV ? true : undefined),
                interval: (RUNNING_DOCKER_ENV ? 100 : undefined)
            }
        },
        plugins: [
            imagetools({
                include: /assets\/.*\.(png|jpe?g)(\?.*)?$/,
                removeMetadata: true,
                defaultDirectives: (url) => {
                    const params = new URLSearchParams('format=webp&quality=90');
                    url.searchParams.forEach((value, key) => { params.set(key, value); });
                    return params;
                }
            }),
            AUTO_ALT_PLUGIN,
            WINDOW_RELOAD_PLUGIN
        ],
        css: {
            preprocessorOptions: { scss: { additionalData: '@use "@/styles/_dynamicrules.scss" as *;\n' }},
            lightningcss: { errorRecovery: true }
        },
        optimizeDeps: {
            entries: ['./app/**/*.vue', './app/**/*.ts', './app/**/*.js'],
            include: ['validator/es/lib/isEmail', 'shiki']
        },
        build: { cssMinify: "lightningcss", minify: "terser", assetsInlineLimit: (ASSETS_INLINE_KB_LIMIT * 1024) }
    },

    alias: { '@scripts': fileURLToPath(new URL('./scripts', import.meta.url)) },
    typescript: { tsConfig: { compilerOptions: { types: TS_TYPES }}}
});