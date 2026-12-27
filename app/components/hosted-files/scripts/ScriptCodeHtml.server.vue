<template>
<div class="code-file-inHTML" v-html="html" data-scrollbar-indicator-teleport-dest></div>
</template>

<script setup>
/**
 * This function returns a string consisting of HTML that can be displayed to a user.
 * @param {String} code This is the actual code that should be rendered into HTML.
 * @param {".mjs" | ".js" | ".cjs" | ".c"} suffix The suffix of the code file.
 * @param {String} path The path of the webpage.
 */
async function renderCodeScript(code = "", suffix = "", path) {
    try {
        var numLines = 0;
        var highlightLang = "";
        var highlightLangBuild = null

        if(suffix.endsWith("js")) {
            highlightLang = "javascript";
            highlightLangBuild = await import("shiki/dist/langs/javascript.mjs");
        } else if(suffix.endsWith("c")) {
            highlightLang = "c";
            highlightLangBuild = await import("shiki/dist/langs/c.mjs");
        } else {
            throw new Error("Internal Error: File Suffix Not Recognized.");
        }

        const createHighlighterCore = (await import("shiki/dist/core.mjs")).createHighlighterCore;
        const createOnigurumaEngine = (await import("shiki/dist/engine-oniguruma.mjs")).createOnigurumaEngine;

        const themeMaterialOcean = (await import("shiki/dist/themes/material-theme-ocean.mjs"));
        const mainShikiHightlighterCore = await createHighlighterCore({
            themes: [themeMaterialOcean],
            langs: [highlightLangBuild],
            engine: createOnigurumaEngine(await import('shiki/wasm')) 
        });

        const html = mainShikiHightlighterCore.codeToHtml(code, {
            theme: "material-theme-ocean",
            lang: highlightLang,
            transformers: [{
                pre(node) { node.properties.id = SCRIPT_HTML_ID; },
                code(node) { node.properties.id = "mohit-scriptPage-code-inner"; },
                line(node, lineNum) {
                    transformCodeLine(this.addClassToHast, node, lineNum, path);
                    if(numLines < lineNum) { numLines = lineNum; }
                }
            }]
        });

        mainShikiHightlighterCore.dispose();
        const numLinesElement = `<script id=\"${LINE_COUNT_ID}\" type=\"application\/json\">${JSON.stringify({ lineCount: numLines })}<\/script>`;
        return { success: true, html: (html + numLinesElement), numLines }
    } catch(e) {
        console.error(e);
        return { success: false, html: `<pre id=\"${SCRIPT_HTML_ID}\"></pre>`, numLines: 0 }
    }
}

/**
 * This function transforms how the HTML code for a line looks when fully rendered.
 * @param {Function} addClassToHast This function adds a class to the line. 
 * @param {import("hast").Element} node The line element itself.
 * @param {Number} lineNum The number of said line.
 */
function transformCodeLine(addClassToHast, node, lineNum, path) {
    addClassToHast(node, "mohit-scriptPage-code-line");
    const originalChildren = node.children;

    node.properties['id'] = ("L" + String(lineNum));
    node.properties['data-mohit-code-as-text'] = extractTextFromLine(originalChildren);
    node.properties['data-mohit-code-as-link'] = (PERSONAL_WEBSITE_LINK + path.substring(1) + "/#L" + String(lineNum));

    node.children = [{
        type: 'element',
        tagName: 'span',
        properties: { className: 'mohit-scriptPage-code-line-content', },
        children: originalChildren
    }]

    node.children.unshift({
        type: "element",
        tagName: "div",
        properties: { className: "mohit-scriptPage-code-lineNum" },
        children: [
            {
                type: "element",
                tagName: "button",
                properties: {
                    className: "mohit-scriptPage-code-lineNum-innerButton",
                    title: "See Options for Line " + String(lineNum) + " Of This Code Script.",
                    dataMohitCodeLineNumber: String(lineNum)
                },
                children: [
                    { type: "text", value: String(lineNum) },
                    {
                        type: "element",
                        tagName: "div",
                        properties: { className: "mohit-scriptPage-code-lineNum-bullet" }
                    }
                ]
            },
        ]
    });
}

/**
 * This recursive function extracts all the text from a line and returns a string
 * @param {Array<import("hast").ElementContent>} children The children of the node.
 */
function extractTextFromLine(children) {
    return children.map((child) => {
        if(child.type === "text") { return child.value; }
        else if(child.children) { return extractTextFromLine(child.children); }
        else { return ""; }
    }).join("");
}

const scriptsStore = useScriptsStore();
const props = defineProps({ index: { type: Number, required: true } });

const script = scriptsStore.scripts[props.index];
const { html, success, numLines } = await renderCodeScript(script.code, script.suffix, script.path);

// This throws an error if the HTML could not be rendered properly for the script.
if(!success) { throw createError({ status: 500, message: "Could Not Render HTML For Script." }); }
</script>