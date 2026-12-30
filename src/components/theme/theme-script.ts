export const THEME_KEY = "mc-theme";

/**
 * Runs before paint to avoid a flash of the wrong theme. Black and lilac
 * (dark) is the default and is already on <html> from the server; the
 * script only switches to light when the visitor picked it.
 */
export const themeInitScript = `(function(){try{if(localStorage.getItem('${THEME_KEY}')==='light'){document.documentElement.classList.remove('dark')}}catch(e){}})();`;
