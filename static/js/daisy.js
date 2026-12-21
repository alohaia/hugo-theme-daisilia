// set and get cookie
function setCookie(cname, cvalue, exdays) {
  var d = new Date();
  d.setTime(d.getTime() + (exdays * 24 * 60 * 60 * 1000));
  var expires = "expires=" + d.toGMTString();
  document.cookie = cname + "=" + cvalue + "; " + expires;
}

function getCookie(cname) {
  var name = cname + "=";
  var ca = document.cookie.split(';');
  for(var i = 0; i < ca.length; i++)
  {
    var c = ca[i].trim();
    if (c.indexOf(name) == 0) return c.substring(name.length, c.length);
  }
  return "";
}

function cssColor(name) {
    // Colours live in the "define colors" block of root.css. Use a probe
    // element so light-dark()/var() are resolved to a concrete rgb() value.
    const probe = document.createElement('span');
    probe.style.color = `var(${name})`;
    probe.style.display = 'none';
    (document.body || document.documentElement).appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color || 'currentColor';
}

function loadScript(src, type = "text/javascript",async = true) {
    var scriptEle = document.createElement('script');
    scriptEle.src = src;
    scriptEle.type = type;
    scriptEle.async = async;
    scriptEle.defer = true;

    return new Promise((resolve, reject) => {
        scriptEle.onload = e => resolve(e);
        scriptEle.onerror = e => reject(e);
        document.head.appendChild(scriptEle);
    });

}

function mermaidThemeVariables() {
    var color = function (name) { return cssColor(name); };
    // https://github.com/mermaid-js/mermaid/blob/master/packages/mermaid/src/defaultConfig.ts
    return {
        fontFamily: 'var(--font-sans)',
        fontSize: '14px',

        /* base graph */
        background: color('--main-bg'),
        primaryColor: color('--diagram-bg'),
        primaryTextColor: color('--diagram-fg'),
        primaryBorderColor: color('--diagram-border'),
        secondaryColor: color('--diagram-bg'),
        secondaryTextColor: color('--diagram-fg'),
        secondaryBorderColor: color('--diagram-border'),
        tertiaryColor: color('--diagram-bg'),
        tertiaryTextColor: color('--diagram-fg'),
        tertiaryBorderColor: color('--diagram-border'),
        mainBkg: color('--diagram-bg'),
        nodeBorder: color('--diagram-border'),
        nodeTextColor: color('--diagram-fg'),
        textColor: color('--diagram-fg'),
        titleColor: color('--diagram-fg'),
        lineColor: color('--diagram-line'),
        defaultLinkColor: color('--diagram-line'),
        edgeLabelBackground: color('--main-bg'),
        clusterBkg: color('--surface-2'),
        clusterBorder: color('--diagram-border'),

        /* sequence */
        actorBkg: color('--diagram-bg'),
        actorBorder: color('--diagram-border'),
        actorTextColor: color('--diagram-fg'),
        actorLineColor: color('--diagram-line'),
        signalColor: color('--diagram-line'),
        signalTextColor: color('--diagram-fg'),
        labelBoxBkgColor: color('--diagram-bg'),
        labelBoxBorderColor: color('--diagram-border'),
        labelBoxTextColor: color('--diagram-fg'),
        loopTextColor: color('--diagram-fg'),
        activationBkgColor: color('--diagram-bg'),
        activationBorderColor: color('--diagram-border'),
        sequenceNumberColor: color('--diagram-fg'),
        noteBkgColor: color('--surface-2'),
        noteTextColor: color('--diagram-fg'),
        noteBorderColor: color('--diagram-border'),

        /* gantt */
        sectionBkgColor: color('--diagram-bg'),
        altSectionBkgColor: color('--surface-2'),
        sectionBkgColor2: color('--surface-2'),
        taskBkgColor: color('--diagram-bg'),
        taskBorderColor: color('--diagram-border'),
        taskTextColor: color('--diagram-fg'),
        taskTextLightColor: color('--diagram-fg'),
        taskTextOutsideColor: color('--diagram-fg'),
        taskTextClickableColor: color('--diagram-fg'),
        activeTaskBkgColor: color('--diagram-bg'),
        activeTaskBorderColor: color('--accent'),
        gridColor: color('--diagram-border'),
        doneTaskBkgColor: color('--surface-2'),
        doneTaskBorderColor: color('--diagram-border'),
        critBkgColor: color('--diagram-bg'),
        critBorderColor: color('--state-danger'),
        todayLineColor: color('--state-danger'),

        /* pie */
        pieTitleTextColor: color('--diagram-fg'),
        pieSectionTextColor: color('--diagram-fg'),
        pieLegendTextColor: color('--diagram-fg'),
        pieStrokeColor: color('--diagram-border'),
        pieOuterStrokeColor: color('--diagram-border')
    };
}

function initMermaid() {
    mermaid.initialize({
        startOnLoad: false,
        theme: 'base',
        themeVariables: mermaidThemeVariables()
    });
}

function rememberMermaidSource() {
    document.querySelectorAll('[data-mermaid]:not([data-processed])').forEach(function (el) {
        if (!el.dataset.mermaidSrc) {
            el.dataset.mermaidSrc = el.textContent;
        }
    });
}

async function renderMermaid() {
    rememberMermaidSource();
    initMermaid();
    console.log("render mermaid");
    await mermaid.run({
        querySelector: '[data-mermaid]:not([data-processed])'
    });
}

function resetMermaid() {
    document.querySelectorAll('[data-mermaid][data-mermaid-src]').forEach(function (el) {
        el.textContent = el.dataset.mermaidSrc;
        el.removeAttribute('data-processed');
    });
}

// Re-render diagrams when the light/dark class on <html> changes.
let mermaidThemeTimer;
if (window.MutationObserver) {
    new MutationObserver(function () {
        if (!document.querySelector('[data-mermaid]')) return;
        clearTimeout(mermaidThemeTimer);
        mermaidThemeTimer = setTimeout(async function () {
            resetMermaid();
            await renderMermaid();
        }, 120);
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
}

function renderFlowchart() {
    console.log("render flowchart");
    document
        .querySelectorAll('[data-flowchart]')
        .forEach((element, index) => {
            const code = element.textContent.trim();

            const chart = flowchart.parse(code);

            element.textContent = '';
            const id = `flowchart-${index}`
            element.id = id;

            chart.drawSVG(element, {
                'line-width': 2,
                'line-length': 50,
                'text-margin': 10,
                'font-size': 14,
                'font-color': cssColor('--diagram-fg'),
                'line-color': cssColor('--diagram-line'),
                'element-color': cssColor('--diagram-line'),
                'fill': cssColor('--diagram-bg'),
                'yes-text': 'Yes',
                'no-text': 'No',
                'arrow-end': 'block'
            });
        });
}

async function scrollToAnchor(hash) {
    if (!hash) return

    const id = decodeURIComponent(hash.slice(1))
    const target = document.getElementById(id)

    if (!target) return

    target.scrollIntoView({
        behavior: "instant",
        block: "start",
    })
}

async function initializePage() {
    const hash = window.__initialHash

    if (hash) {
        console.log("scroll to", hash)
        await scrollToAnchor(hash)

        // Restore the hash in the URL
        history.replaceState(
            null,
            "",
            location.pathname +
            location.search +
            hash
        )
    }
}

async function renderPage() {
    // Mermaid
    await renderMermaid();

    // flowchart.js
    await renderFlowchart();

    // Graphviz
    await Promise.all(
        [...document.querySelectorAll("figure.graphviz")].map(async (el) => {
            if (el.dataset.processed) return;

            const viz = new Viz();
            const dot = el.textContent;

            try {
                const svg = await viz.renderString(dot);

                const svgEl = new DOMParser()
                    .parseFromString(svg, "image/svg+xml")
                    .querySelector("svg");

                svgEl.removeAttribute("width");
                svgEl.removeAttribute("height");
                svgEl.setAttribute(
                    "preserveAspectRatio",
                    "xMidYMid meet"
                );

                el.innerHTML = "";
                el.appendChild(svgEl);
            } catch (err) {
                console.error("Failed to render Graphviz:", err);
                el.innerHTML =
                    `<pre>Render Error</pre><pre>${dot}</pre>`;
            }

            el.dataset.processed = "true";
        })
    );

    // MathJax
    if (document.getElementById("SiteContent")?.hasAttribute("has-math")) {
        if (window.MathJax?.typesetPromise) {
            MathJax.typesetClear?.();
            MathJax.texReset?.();

            await MathJax.typesetPromise();
        }
    }

    // detect broken links
    document
        .querySelectorAll(".article-content a[href^=\"#\"]")
        .forEach(function (el) {
            const id = decodeURI(el.getAttribute("href")).slice(1);

            if (!(el.dataset.mjxHref || document.getElementById(id))) {
                el.outerHTML =
                    `<span class="link-break" data-linkto="${id}">${el.innerHTML}</span>`;
            }
        });
}

async function onLoadOrRefersh() {
    await renderPage();

    // initialize page
    initializePage();
}

function switchPannel(n){
    let navs = document.getElementsByClassName("sidebar-nav-item");
    let pannels = document.getElementsByClassName("sidebar-pannel");

    for(let i = 0; i < pannels.length; i++){
        if(i == n){
            if(navs.length){
                navs[i].classList.add("active");
            }
            pannels[i].classList.add("active");
        } else {
            if(navs.length){
                navs[i].classList.remove("active");
            }
            pannels[i].classList.remove("active");
        }
    }
}

// @force: 0 to close; 1 to open
function toggleSidebar(force){
    let siteRoot = document.getElementById("SiteRoot");
    if (force === 0) {
        siteRoot.classList.remove("sidebar-active");
        setCookie("sidebarActive", "false");
    } else if (force === 1) {
        siteRoot.classList.add("sidebar-active");
        setCookie("sidebarActive", "true");
    } else {
        if (siteRoot.classList.contains("sidebar-active")) {
            siteRoot.classList.remove("sidebar-active");
            setCookie("sidebarActive", "false");
        } else {
            siteRoot.classList.add("sidebar-active");
            setCookie("sidebarActive", "true");
        }
    }
}

$("sidebar-content").ready(function(){
    function updateScrollPercent() {
        const bkt = document.getElementById("Back2top");
        const prog = document.getElementById("Back2topProgress");
        var h = document.documentElement,
            hd = document.getElementById("SiteHeader");
            st = 'scrollTop',
            sh = 'scrollHeight';
        var percent = (h[st] - hd.offsetHeight) / ((h[sh]) - h.clientHeight - hd.offsetHeight) * 100;

        if (percent <= 0) {
            bkt.style.display = "none";
        } else {
            bkt.style.display = null;
            prog.innerText = (percent < 99 ? Math.round(percent) : 100) + "%";
        }
    }
    updateScrollPercent()
    window.onscroll = function() {
        updateScrollPercent();
    }
})

// generate numbers for lists
function searchIndex(anchor) {
    let heading = document.querySelector(".heading".concat(anchor));
    if (heading && heading.hasAttribute("index")) {
        return Number(heading.getAttribute("index"))
    }
    return 0;
}
function genUlNum(ulNode, nums = [0], addTrigger = false){
    for(let i = 0; i < ulNode.childElementCount; i++){
        nums[nums.length-1] += 1;
        if (ulNode.children[i].childElementCount > 1) {
            genUlNum(ulNode.children[i].children[1], nums.concat(0), addTrigger);
        }
        if (ulNode.parentNode.id == "TableOfContents") {
            let index = searchIndex(ulNode.children[i].children[0].getAttribute("href"));
            if (index) {
                nums[nums.length-1] = index;
            }
        }
        ulNode.children[i].children[0].innerHTML =
            nums.join(".") + ". " + ulNode.children[i].children[0].innerText;
        if (addTrigger && ulNode.children[i].children[1]) {
            let triggerEl = document.createElement("i");
            triggerEl.classList.add("collapse-trigger");
            ulNode.children[i].insertBefore(triggerEl, ulNode.children[i].children[0]);
        }
        if (i == ulNode.childElementCount){
            return;
        }
    }
}

function back2Top(){
    $("html").animate({scrollTop: document.getElementById("SiteHeader").scrollHeight}, 200);
}

// add click event for .sidebar-toggle
document.getElementById("SidebarToggle").onclick = toggleSidebar;

// back to top
document.getElementById("Back2top").onclick = back2Top;

const header = document.getElementById("SiteHeader");
header.onclick = function(){
    if(document.body.clientWidth <= 750) {
        document.getElementById("SiteInner").classList.toggle("fullscreen-header");
        if(this.ontouchmove){
            this.ontouchmove = null;
        } else {
            this.ontouchmove = function(e){
                e.preventDefault();
            }
        }
    }
}

// preload
document.onreadystatechange = function(){
    if(document.readyState == 'complete') {
        $('#preload-mask').fadeOut('1000')
        document.body.style.overflowY = (typeof InstallTrigger !== 'undefined') ? 'auto' : 'overlay'; // set 'auto' for firefox

        if (getCookie("sidebarActive") == "true") {
            toggleSidebar(1);
        }
    }

    const hashEl = document.getElementById(decodeURI(document.location.hash.slice(1)));
    if (hashEl) hashEl.scrollIntoView({behavior: "instant"});
};

// on DOMContentLoaded
window.addEventListener('DOMContentLoaded', () => {
    // Track all sections that have an `id` applied
    document.querySelectorAll('.heading').forEach((section) => {
        TOCOnscrollObserver.observe(section);
    });

    onLoadOrRefersh();
});

// TOC active
const TOCOnscrollObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
        const id = entry.target.getAttribute('id');
        const el = document.querySelector(`#TableOfContents li a[href="#${id}"]`)
        if (entry.intersectionRatio > 0) {
            el.parentElement.classList.add('active')
            // TODO _ensureInView(el)
        } else {
            el.parentElement.classList.remove('active')
        }
    });
});

// https://css-tricks.com/how-to-animate-the-details-element-using-waapi/
class Accordion {
  constructor(el) {
    this.el = el;
    this.summary = el.querySelector('summary');
    this.content = el.querySelector('.tab-content');

    this.animation = null;
    this.isClosing = false;
    this.isExpanding = false;
    this.summary.addEventListener('click', (e) => this.onClick(e));
  }

  onClick(e) {
    e.preventDefault();
    this.el.style.overflow = 'hidden';
    if (this.isClosing || !this.el.open) {
      this.open();
    } else if (this.isExpanding || this.el.open) {
      this.shrink();
    }
  }

  shrink() {
    this.isClosing = true;

    const startHeight = `${this.el.offsetHeight}px`;
    const endHeight = `${this.summary.offsetHeight}px`;

    if (this.animation) {
      this.animation.cancel();
    }

    this.animation = this.el.animate({
      height: [startHeight, endHeight]
    }, {
      duration: 200,
      easing: 'ease-out'
    });

    this.animation.onfinish = () => this.onAnimationFinish(false);
    this.animation.oncancel = () => this.isClosing = false;
  }

  open() {
    this.el.style.height = `${this.el.offsetHeight}px`;
    this.el.open = true;
    window.requestAnimationFrame(() => this.expand());
  }

  expand() {
    this.isExpanding = true;
    const startHeight = `${this.el.offsetHeight}px`;
    const endHeight = `${this.summary.offsetHeight + this.content.offsetHeight}px`;

    if (this.animation) {
      this.animation.cancel();
    }

    this.animation = this.el.animate({
      height: [startHeight, endHeight]
    }, {
      duration: 200,
      easing: 'ease-out'
    });
    this.animation.onfinish = () => this.onAnimationFinish(true);
    this.animation.oncancel = () => this.isExpanding = false;
  }

  onAnimationFinish(open) {
    this.el.open = open;
    this.animation = null;
    this.isClosing = false;
    this.isExpanding = false;
    this.el.style.height = this.el.style.overflow = '';
  }
}

// HoverSummary
const summaryContentEl = document.createElement("div");
summaryContentEl.classList.add("hide");
summaryContentEl.id = "HoverSummary";
document.body.appendChild(summaryContentEl);

const HOVER_SUMMARY_MARGIN = 5;
const INNER_BORDER = 32 + HOVER_SUMMARY_MARGIN;  // 16px * 2
const USE_TEXT_ANCHOR = true;

var summaries = {};
fetch("/index.json").then((e)=>{e.json().then((jsonData)=>{
    for (page of jsonData) {
        summaries[page.permalink.toLowerCase()] = {
            "title": page.title,
            "summary": page.summary,
            "tags": page.tags
        };
    }
})});

function offsetToBody(e, side) {
    return e.getBoundingClientRect()[side] - document.body.getBoundingClientRect()[side];
}

// messages
(function(){
    fetch("/data/messages.json").then((e)=>{e.json().then((jsonData)=>{
        var messages = {};
        for (i in jsonData) {
            messages[i.replace(/\s+/g, "-")] = jsonData[i];
        }
        var messageListEl = document.getElementById("MessageList");
        var confirmedMessages = getCookie("confirmedMessages").split(",");

        // display messages
        var messageHTML = "";
        for (id in messages) {
            if (!confirmedMessages.includes(id)) {
                messageHTML +=
`<div id="message-${id}" class="site-message-item ${messages[id].type ? messages[id].type : 'default' }">
    <div class="site-message-close" role="button">X</div>
    ${messages[id].title ? '<h1 class="site-message-title">' + messages[id].title + '</h1>' : ''}
    <p class="site-message-content">${messages[id].content}</p>
</div>`;
            }
        }
        messageListEl.innerHTML = messageHTML;

        document.querySelectorAll(".site-message-close").forEach(function(currentValue) {
            currentValue.onclick = function() {
                var closedMessage = this.parentElement.id.replace(/^message-/, getCookie("confirmedMessages") != "" ? "," : "");
                setCookie("confirmedMessages", getCookie("confirmedMessages") + closedMessage, 14);
                this.parentElement.style.display = "none"
            }
        })
    })});
})()


function updateSeriesList() {
    document.querySelectorAll(".series-title.now, .series-item.now").forEach(function (el) {
        el.classList.remove("now");
    });
    if (window.location.pathname.split("/")[1] == "series" && window.location.pathname.split("/")[2]) {
        document.querySelectorAll(".series-title, .series-item").forEach(function (el) {
            if(decodeURI(el.getAttribute("href")) == decodeURI(window.location.pathname)) {
                el.classList.add("now");
            }
        })

    }
}

function initSeriesList() {
    // numbering
    let series = document.querySelector(".series-list");
    if(series && !series.classList.contains("numbered")){
        series.classList.add("numbered");
        genUlNum(series, [0], true);
    }
    // collapsable series-list
    document.querySelectorAll(".collapse-trigger").forEach(function (el) {
        el.addEventListener('click', function() {
            this.parentElement.classList.toggle("collapsed");
        });
    })

    updateSeriesList();
}

$(".series-content").ready(function(){
    initSeriesList();
})
