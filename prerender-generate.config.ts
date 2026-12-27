import { JSDOM } from "jsdom";
import type { PrerenderRoute } from "nitropack";

const SCRIPT_ROUTES = ['/aws-deploy-script', '/unix-shell', '/upgrade-script', '/threadpool', '/use-docker-script'];
const SCRIPT_PAGE_CLIENT_ATTRIBUTES = ['data-mohit-code-as-text', 'data-mohit-code-as-link', 'data-mohit-code-line-number'];

/**
 * This function is run by the Nitro "prerender:generate" hook. It edits the final prerender output for certain HTML Pages.
 * @param route The route that might need to be updated.
 */
export default async function editGeneratedPrerenderContent(route: PrerenderRoute) {
    const contents = (route.contents || "");
    if(contents === "") { return; }

    const fileName = (route.fileName || "");
    if((fileName === "") || !fileName.endsWith('.html')) { return; }
    if(-1 == SCRIPT_ROUTES.findIndex((item) => { return fileName.startsWith(item); })) { return; }

    const contentsDOM = new JSDOM(contents);
    const root = contentsDOM.window.document;

    // This removes certain attributes from the HTML File for an element that are only necessary for when the Client is rendered.
    for(let i = 0; i < SCRIPT_PAGE_CLIENT_ATTRIBUTES.length; i++) {
        const clientAttribute = SCRIPT_PAGE_CLIENT_ATTRIBUTES[i];
        if(!clientAttribute) { continue; }
        root.querySelectorAll('[' + clientAttribute + ']').forEach((el) => { el.removeAttribute(clientAttribute); });
    }

    // This removes the "focus bullets" for the code line numbers.
    root.querySelectorAll('.mohit-scriptPage-code-lineNum-bullet').forEach((el) => { el.remove(); });

    // This serializes the updated DOM for the prerendered content.
    const updatedContents = contentsDOM.serialize();
    contentsDOM.window.close();
    route.contents = updatedContents;
}