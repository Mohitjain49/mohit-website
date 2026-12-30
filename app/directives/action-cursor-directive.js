export default defineNuxtPlugin((nuxtApp) => {
    const FALLBACK_CURSOR = "pointer";
    const ERROR_CURSOR = "var(--not-allowed-cursor)";
    const CURSORS = ["pointer", "wait", "var(--checkmark-cursor)", ERROR_CURSOR, ERROR_CURSOR, ERROR_CURSOR];

    /**
     * This function is ran when an element using the directive is mounted.
     * @param {HTMLButtonElement} el The HTML Element used in the directive. 
     * @param {import("vue").DirectiveBinding<Number>} binding The Binding with the directive.
     */
    function setActionButtonCursor(el, binding) {
        try {
            if(!el || (!binding.value && binding.value != 0)) { return; }
            const newCursor = ((binding.value > 2) ? ERROR_CURSOR : (CURSORS[binding.value] ?? FALLBACK_CURSOR))
            el.style.setProperty("cursor", newCursor, null);
        } catch(e) {}
    }

    // This makes a new directive that allows any element to use the pulse-loop animation when hovered over.
    nuxtApp.vueApp.directive('action-cursor', {
        mounted(el, binding) { setActionButtonCursor(el, binding); },
        updated(el, binding) { setActionButtonCursor(el, binding); }
    });
});