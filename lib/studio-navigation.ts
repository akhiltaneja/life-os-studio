export const STUDIO_HOME_URL = "/";
export const studioRouteUrl = (route: string) => `${STUDIO_HOME_URL}#${route}`;
export const STUDIO_SETTINGS_URL = studioRouteUrl("settings");
