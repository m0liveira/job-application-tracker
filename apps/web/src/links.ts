const REPO = 'https://github.com/m0liveira/job-application-tracker';

export const REPO_URL = REPO;
export const SETUP_GUIDE_URL = `${REPO}#setup`;
export const UPDATE_STEPS_URL = `${REPO}#updating-the-script`;
export const RELEASES_URL = `${REPO}/releases/latest`;
export const ISSUES_URL = `${REPO}/issues`;
export const APPS_SCRIPT_GUIDE_URL = `${REPO}/tree/main/apps/apps-script#readme`;

/**
 * The public template's "Make a copy" link (https://docs.google.com/spreadsheets/d/<ID>/copy).
 * TODO(maintainer): set it once the template sheet exists; until then the home page shows the
 * blank-sheet route (paste Code.gs from the latest release and run setupOrRepair).
 */
export const TEMPLATE_SHEET_URL: string | null = null;
