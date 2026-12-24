import VueParticles from "@tsparticles/vue3";

export default defineNuxtPlugin((nuxtApp) => {
    nuxtApp.vueApp.use(VueParticles, { init: async(engine) => {
        const tsparticlePlugins = await Promise.all([
            import('@tsparticles/plugin-hex-color'),
            import('@tsparticles/plugin-rgb-color'),
            import('@tsparticles/plugin-move'),
            import('@tsparticles/shape-image'),
            import('@tsparticles/updater-paint'),
            import('@tsparticles/updater-opacity'),
            import('@tsparticles/updater-size'),
            import('@tsparticles/updater-out-modes'),
        ]);

        await Promise.all([
            tsparticlePlugins[0].loadHexColorPlugin(engine), tsparticlePlugins[1].loadRgbColorPlugin(engine),
            tsparticlePlugins[2].loadMovePlugin(engine), tsparticlePlugins[3].loadImageShape(engine),
            tsparticlePlugins[4].loadPaintUpdater(engine), tsparticlePlugins[5].loadOpacityUpdater(engine),
            tsparticlePlugins[6].loadSizeUpdater(engine), tsparticlePlugins[7].loadOutModesUpdater(engine),
        ]);
    }});
});