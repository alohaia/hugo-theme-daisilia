// https://gohugo.io/functions/css/chromastyles/
const mq_dark = window.matchMedia('(prefers-color-scheme: dark)');
const root = document.documentElement;
const fieldset = document.getElementById('theme-switcher');

const getStoredTheme = () => {
        let theme = null;
        try {
                theme = localStorage.getItem('theme');
        } catch (err) {
                // localStorage may be unavailable in privacy modes.
        }
        return theme === 'light' || theme === 'dark' || theme === 'system'
                ? theme
                : 'system';
};

const applyTheme = (theme) => {
        theme = theme ?? getStoredTheme();

        const is_dark = theme === 'dark' || (theme === 'system' && mq_dark.matches);
        root.classList.toggle('dark', is_dark);
        root.classList.toggle('light', theme === 'light' || (theme === 'system' && !mq_dark.matches));

        // custom to trigger other changes
        window.dispatchEvent(new CustomEvent('themechange', { detail: { is_dark } }));
};

const initialTheme = getStoredTheme();
applyTheme(initialTheme);
if (fieldset) {
        const initialRadio = fieldset.querySelector(
                `input[name="theme"][value="${initialTheme}"]`
        );
        if (initialRadio) initialRadio.checked = true;
}

// Keep class in sync with system preference when no manual override is set.
mq_dark.addEventListener('change', () => {
        if (getStoredTheme() === 'system') {
                applyTheme('system');
        }
});

if (fieldset) {
        fieldset.addEventListener('change', (e) => {
                const next = e.target.value;
                try {
                        localStorage.setItem('theme', next);
                } catch (err) {
                        // Ignore storage failures; the theme still applies to this page.
                }
                applyTheme(next);
        });
}


// https://github.com/giscus/giscus/issues/1200
const GISCUS_ORIGIN = 'https://giscus.app';
const getGiscusTheme = () =>
        root.classList.contains('dark') ? 'noborder_dark' : 'noborder_light';

const sendGiscusTheme = () => {
        const iframe = document.querySelector('iframe.giscus-frame');
        if (!iframe || !iframe.contentWindow) return;
        iframe.contentWindow.postMessage(
                { giscus: { setConfig: { theme: getGiscusTheme() } } },
                GISCUS_ORIGIN
        );
};

// Giscus may report messages before and after its iframe is ready, and the
// site theme can change while the iframe is still loading.  Every message is
// answered with the current theme so a missed early update is recovered.
window.addEventListener('message', (e) => {
        if (e.origin !== GISCUS_ORIGIN) return;
        sendGiscusTheme();
});

const commentRoot = document.querySelector('.site-comment');
const syncGiscusOnIframe = () => {
        if (!commentRoot) return;
        const iframe = commentRoot.querySelector('iframe.giscus-frame');
        if (!iframe) return;
        if (!iframe.dataset.giscusThemeBound) {
                iframe.dataset.giscusThemeBound = '1';
                iframe.addEventListener('load', sendGiscusTheme);
        }
        sendGiscusTheme();
};
if (commentRoot) {
        new MutationObserver(syncGiscusOnIframe).observe(commentRoot, {
                childList: true,
                subtree: true,
        });
}
syncGiscusOnIframe();

// Keep giscus in sync with global theme changes.
window.addEventListener('themechange', sendGiscusTheme);
