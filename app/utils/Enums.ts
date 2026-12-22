export enum HideOverflow {
    SHARE_POPUP,
    GOOGLE_DRIVE_PICKER,
    WEBSITE_MENU,
    LOADING_DOCUMENT,
    EXPERIENCE_PAGE,
    LENGTH
}

export enum HideCursor {
    WEBSITE_COVER,
    LENGTH
}

export enum DisableUserSelect {
    FS_SCROLL_BAR,
    SCRIPT_SCROLL_BAR,
    WEBSITE_MENU_EVENT_ACTIONS,
    WEBSITE_COVER,
    LENGTH
}

export enum LockScroll {
    AUTOSCROLL_IN_PROGRESS,
    LOADING_DOCUMENT,
    FS_SCROLL_BAR,
    SCRIPT_SCROLL_BAR,
    WEBSITE_MENU_EVENT_ACTIONS,
    LENGTH
}

export const NO_MENU = -1;
export const NAVIGATION_MENU = 0;
export const COMPASS_MENU = 1;
export const SCRIPTS_MENU = 2;
export const DOCUMENT_MENU = 3;
export const RESUME_MENU = 3.2;
export const DOCUMENT_METADATA_MENU = 3.3;