(function () {
  'use strict';

  var Url = globalThis.MorphYouUrl;
  var Parse = globalThis.MorphYouParse;
  var LibraryApi = globalThis.MorphYouLibrary;
  var SettingsApi = globalThis.MorphYouSettings;

  if (!Url || !Parse || !LibraryApi || !SettingsApi) return;

  var library = LibraryApi.createLibrary(LibraryApi.createChromeStorage());
  var settingsStore = SettingsApi.createChromeSettings();

  var state = {
    settings: SettingsApi.normalize(SettingsApi.DEFAULTS),
    mode: Url.getYouTubeMode(location.href),
    query: Url.getSearchQuery(location.href),
    results: [],
    savedIds: {},
    savedCount: 0,
    categories: ['Saved'],
    libraryFilter: 'Saved',
    libraryOpen: Url.wantsSavedView(location.href),
    lastUrl: location.href,
    rendering: false,
    toastTimer: null,
    parseTimer: null,
    watchMeta: null
  };

  var root = null;

  function $(selector, scope) {
    return (scope || document).querySelector(selector);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function logoSvg() {
    return (
      '<svg viewBox="0 0 128 128" aria-hidden="true">' +
      '<rect width="128" height="128" rx="28" fill="#111318"/>' +
      '<circle cx="56" cy="56" r="26" fill="none" stroke="#8ab4f8" stroke-width="8"/>' +
      '<path d="M76 76 L102 102" fill="none" stroke="#8ab4f8" stroke-width="8" stroke-linecap="round"/>' +
      '<path d="M48 44.5v23L68.5 56 48 44.5z" fill="#f1f3f4"/>' +
      '</svg>'
    );
  }

  function searchIcon() {
    return (
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
      '<circle cx="11" cy="11" r="7" stroke="#9aa0a6" stroke-width="2"/>' +
      '<path d="M20 20l-3.5-3.5" stroke="#9aa0a6" stroke-width="2" stroke-linecap="round"/>' +
      '</svg>'
    );
  }

  function isActive() {
    return SettingsApi.isMorphYouActive(state.settings);
  }

  function applyDocumentState() {
    var html = document.documentElement;
    var mode = Url.getYouTubeMode(location.href);
    state.mode = mode;
    html.setAttribute('data-morphyou-mode', mode);
    html.classList.toggle('morphyou-on', isActive());
    html.classList.toggle('morphyou-original', !isActive());
    html.classList.toggle('morphyou-comments', Boolean(state.settings.commentsVisible));
    html.classList.add('morphyou-ready');
    html.classList.remove('morphyou-boot');
    if (!isActive()) {
      html.classList.remove('morphyou-on');
    }
  }

  function ensureRoot() {
    root = document.getElementById('morphyou-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'morphyou-root';
      (document.body || document.documentElement).appendChild(root);
    }
    return root;
  }

  function destroyRoot() {
    var existing = document.getElementById('morphyou-root');
    if (existing) existing.remove();
    root = null;
  }

  function ensureRestoreChip() {
    var chip = document.getElementById('morphyou-restore');
    if (isActive()) {
      if (chip) chip.remove();
      return;
    }
    if (!document.body) return;
    if (!chip) {
      chip = document.createElement('button');
      chip.id = 'morphyou-restore';
      chip.type = 'button';
      chip.textContent = 'Back to MorphYou';
      chip.addEventListener('click', function () {
        setOriginal(false).then(function () {
          return settingsStore.set({ enabled: true, originalYouTube: false });
        }).then(function (next) {
          state.settings = next;
          return render();
        });
      });
      document.body.appendChild(chip);
    }
  }

  function showToast(message) {
    ensureRoot();
    var toast = root.querySelector('.my-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'my-toast';
      root.appendChild(toast);
    }
    toast.textContent = message;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      if (toast && toast.parentNode) toast.parentNode.removeChild(toast);
    }, 1800);
  }

  function goHome() {
    location.assign(Url.buildHomeUrl());
  }

  function goSearch(query) {
    var q = String(query || '').trim();
    if (!q) return;
    location.assign(Url.buildSearchUrl(q));
  }

  function goWatch(url) {
    location.assign(url);
  }

  async function refreshLibraryCache() {
    var videos = await library.listVideos('All');
    var ids = {};
    videos.forEach(function (video) {
      ids[video.id] = true;
    });
    state.savedIds = ids;
    state.savedCount = videos.length;
    state.categories = await library.listCategories();
  }

  function searchFormHtml(id, value, autofocus) {
    return (
      '<form class="my-search" data-search-form="' + id + '">' +
      searchIcon() +
      '<input type="search" name="q" placeholder="Search videos" autocomplete="off" spellcheck="false" value="' +
      escapeHtml(value || '') +
      '"' +
      (autofocus ? ' autofocus' : '') +
      ' />' +
      '<button type="submit">Search</button>' +
      '</form>'
    );
  }

  function topBarHtml(options) {
    var opts = options || {};
    return (
      '<div class="' + (opts.watch ? 'my-watch-bar' : 'my-topbar') + '">' +
      (opts.back
        ? '<button class="my-icon-btn" data-action="back" type="button">Back</button>'
        : '<button class="my-brand-btn" data-action="home" type="button" aria-label="MorphYou home">' +
          logoSvg() +
          '<strong>Morph<span>You</span></strong>' +
          '</button>') +
      searchFormHtml(opts.watch ? 'watch' : 'top', state.query, false) +
      '<div class="my-top-actions">' +
      (opts.watch
        ? '<button class="my-icon-btn my-watch-save' + (opts.saved ? ' is-saved' : '') + '" data-action="save-watch" type="button">' +
          (opts.saved ? 'Saved' : 'Save') +
          '</button>' +
          '<button class="my-icon-btn" data-action="comments" type="button">' +
          (state.settings.commentsVisible ? 'Hide comments' : 'Comments') +
          '</button>'
        : '') +
      '<button class="my-icon-btn" data-action="library" type="button"><span class="my-label">Saved</span> <span class="my-count">' +
      state.savedCount +
      '</span></button>' +
      '<button class="my-icon-btn" data-action="original" type="button"><span class="my-label">Original YouTube</span><span class="my-label-short">YouTube</span></button>' +
      '</div>' +
      '</div>'
    );
  }

  function cardHtml(video, options) {
    var opts = options || {};
    var saved = Boolean(state.savedIds[video.id]);
    var meta = [video.channel, video.views, video.age].filter(Boolean).join(' • ');
    return (
      '<article class="my-card" data-id="' + escapeHtml(video.id) + '">' +
      '<a class="my-thumb" href="' + escapeHtml(video.url) + '" data-action="play">' +
      '<img src="' + escapeHtml(video.thumbnail) + '" alt="" loading="lazy" />' +
      (video.duration ? '<span class="my-duration">' + escapeHtml(video.duration) + '</span>' : '') +
      '</a>' +
      '<h2><a href="' + escapeHtml(video.url) + '" data-action="play">' + escapeHtml(video.title) + '</a></h2>' +
      '<div class="my-meta">' + escapeHtml(meta) + '</div>' +
      '<div class="my-card-actions">' +
      (opts.library
        ? '<button class="my-remove" data-action="remove" type="button">Remove</button>' +
          '<select class="my-select" data-action="move">' +
          state.categories
            .map(function (category) {
              return (
                '<option value="' +
                escapeHtml(category) +
                '"' +
                (category === video.category ? ' selected' : '') +
                '>' +
                escapeHtml(category) +
                '</option>'
              );
            })
            .join('') +
          '</select>'
        : '<button class="my-save' + (saved ? ' is-saved' : '') + '" data-action="save" type="button">' +
          (saved ? 'Saved' : 'Save') +
          '</button>') +
      '</div>' +
      '</article>'
    );
  }

  function renderHome() {
    ensureRoot();
    root.innerHTML =
      '<section class="my-home">' +
      '<div class="my-brand">' +
      '<div class="my-logo">' + logoSvg() + '</div>' +
      '<div class="my-wordmark">Morph<span>You</span></div>' +
      '<p class="my-tagline">Search first. Watch what you meant to watch.</p>' +
      '</div>' +
      searchFormHtml('home', '', true) +
      '<div class="my-home-actions">' +
      '<button class="my-btn" data-action="library" type="button">Saved <span class="my-count">' +
      state.savedCount +
      '</span></button>' +
      '</div>' +
      '<div class="my-footer">' +
      '<button class="my-toggle" data-action="original" type="button">Original YouTube</button>' +
      '</div>' +
      '</section>';
    focusHomeSearch();
  }

  function renderResults() {
    ensureRoot();
    var cards = state.results.map(function (video) {
      return cardHtml(video);
    }).join('');
    root.innerHTML =
      topBarHtml() +
      '<section class="my-results">' +
      '<div class="my-results-body">' +
      '<div class="my-results-head">' +
      '<div>' +
      '<h1>' + (state.query ? 'Results for “' + escapeHtml(state.query) + '”' : 'Search results') + '</h1>' +
      '<p>' + (state.results.length ? state.results.length + ' videos' : 'Looking for videos…') + '</p>' +
      '</div>' +
      '</div>' +
      (state.results.length
        ? '<div class="my-grid">' + cards + '</div>'
        : '<div class="my-empty-state">Looking for videos…</div>') +
      '</div>' +
      '</section>';
    bindResultsScroll();
  }

  async function renderLibrary() {
    ensureRoot();
    var videos = await library.listVideos(state.libraryFilter === 'All' ? 'All' : state.libraryFilter);
    var chips = ['All'].concat(state.categories).map(function (category) {
      return (
        '<button class="my-chip' + (state.libraryFilter === category ? ' is-active' : '') + '" data-action="filter" data-category="' +
        escapeHtml(category) +
        '" type="button">' +
        escapeHtml(category) +
        '</button>'
      );
    }).join('');
    var cards = videos.map(function (video) {
      return cardHtml(video, { library: true });
    }).join('');
    root.innerHTML =
      topBarHtml() +
      '<section class="my-library">' +
      '<div class="my-library-body">' +
      '<div class="my-library-head">' +
      '<div>' +
      '<h1>Saved</h1>' +
      '<p>' + videos.length + ' video' + (videos.length === 1 ? '' : 's') + ' in ' + escapeHtml(state.libraryFilter) + '</p>' +
      '</div>' +
      '<button class="my-btn" data-action="close-library" type="button">Close</button>' +
      '</div>' +
      '<div class="my-chips">' + chips + '</div>' +
      '<form class="my-new-cat" data-category-form>' +
      '<input name="category" maxlength="40" placeholder="New category" />' +
      '<button class="my-btn" type="submit">Create</button>' +
      '</form>' +
      (videos.length
        ? '<div class="my-grid">' + cards + '</div>'
        : '<div class="my-empty-state">Nothing saved here yet. Save a video from search or playback.</div>') +
      '</div>' +
      '</section>';
  }

  function renderWatch() {
    ensureRoot();
    var video = state.watchMeta;
    var saved = video && state.savedIds[video.id];
    root.innerHTML = topBarHtml({
      watch: true,
      back: true,
      saved: saved
    });
  }

  function focusHomeSearch() {
    var input = root && root.querySelector('.my-home input[name="q"]');
    if (!input) return;
    setTimeout(function () {
      input.focus();
      input.select();
    }, 30);
  }

  function bindResultsScroll() {
    var pane = root && root.querySelector('.my-results');
    if (!pane) return;
    pane.addEventListener('scroll', function () {
      if (pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 800) {
        window.scrollTo(0, document.documentElement.scrollHeight);
        scheduleParse();
      }
    });
  }

  function currentWatchMeta() {
    var id = Url.getVideoId(location.href);
    if (!id) return null;
    var titleEl = document.querySelector('h1.ytd-watch-metadata yt-formatted-string, h1 yt-formatted-string, h1.title, h1');
    var channelEl = document.querySelector('ytd-channel-name a, #owner #channel-name a, ytd-video-owner-renderer a, #channel-name a');
    var durationEl = document.querySelector('.ytp-time-duration');
    return Parse.normalizeVideo({
      id: id,
      title: titleEl ? titleEl.textContent : document.title.replace(/ - YouTube$/, ''),
      channel: channelEl ? channelEl.textContent : '',
      duration: durationEl ? durationEl.textContent : '',
      thumbnail: Url.thumbnailFor(id),
      url: Url.buildWatchUrl(id)
    });
  }

  function parseResults() {
    state.results = Parse.extractSearchResults(document);
    state.query = Url.getSearchQuery(location.href);
  }

  function scheduleParse() {
    clearTimeout(state.parseTimer);
    state.parseTimer = setTimeout(function () {
      if (!isActive()) return;
      if (state.libraryOpen) return;
      if (state.mode === 'results') {
        var before = state.results.map(function (item) { return item.id; }).join(',');
        parseResults();
        var after = state.results.map(function (item) { return item.id; }).join(',');
        if (before !== after) renderResults();
      } else if (state.mode === 'watch') {
        var meta = currentWatchMeta();
        var changed = !state.watchMeta || !meta || state.watchMeta.title !== meta.title || state.watchMeta.id !== meta.id;
        state.watchMeta = meta;
        if (changed) renderWatch();
      }
    }, 180);
  }

  async function render() {
    if (state.rendering) return;
    state.rendering = true;
    try {
      applyDocumentState();
      if (!isActive()) {
        destroyRoot();
        ensureRestoreChip();
        return;
      }
      ensureRestoreChip();
      if (!document.body) {
        document.addEventListener('DOMContentLoaded', function onReady() {
          document.removeEventListener('DOMContentLoaded', onReady);
          render();
        });
        return;
      }
      await refreshLibraryCache();
      state.query = Url.getSearchQuery(location.href);
      if (state.libraryOpen) {
        await renderLibrary();
        return;
      }
      if (state.mode === 'home') {
        renderHome();
      } else if (state.mode === 'results') {
        parseResults();
        renderResults();
        scheduleParse();
      } else if (state.mode === 'watch') {
        state.watchMeta = currentWatchMeta();
        renderWatch();
        scheduleParse();
      } else {
        ensureRoot();
        root.innerHTML = topBarHtml();
      }
    } finally {
      state.rendering = false;
    }
  }

  async function setOriginal(on) {
    state.settings = await settingsStore.set({ originalYouTube: Boolean(on) });
    state.libraryOpen = false;
    await render();
    showToast(on ? 'Original YouTube restored' : 'MorphYou is back');
  }

  async function handleSave(video) {
    if (!video || !video.id) return;
    var result = await library.toggleSave(video, 'Saved');
    await refreshLibraryCache();
    showToast(result.saved ? 'Saved to library' : 'Removed from library');
    await render();
  }

  function onRootClick(event) {
    var actionEl = event.target.closest('[data-action]');
    if (!actionEl || !root.contains(actionEl)) return;
    var action = actionEl.getAttribute('data-action');
    var card = event.target.closest('.my-card');
    var videoId = card ? card.getAttribute('data-id') : '';
    var video = null;
    if (videoId) {
      video = state.results.find(function (item) { return item.id === videoId; }) || null;
    }

    if (action === 'home') {
      event.preventDefault();
      goHome();
    } else if (action === 'back') {
      event.preventDefault();
      if (history.length > 1) history.back();
      else goHome();
    } else if (action === 'library') {
      event.preventDefault();
      state.libraryOpen = true;
      render();
    } else if (action === 'close-library') {
      event.preventDefault();
      state.libraryOpen = false;
      render();
    } else if (action === 'original') {
      event.preventDefault();
      setOriginal(true);
    } else if (action === 'comments') {
      event.preventDefault();
      settingsStore.set({ commentsVisible: !state.settings.commentsVisible }).then(function (next) {
        state.settings = next;
        render();
      });
    } else if (action === 'save' && card) {
      event.preventDefault();
      if (!video) {
        library.getVideo(videoId).then(function (saved) {
          handleSave(saved || { id: videoId, title: card.querySelector('h2') ? card.querySelector('h2').textContent : '', url: Url.buildWatchUrl(videoId), thumbnail: Url.thumbnailFor(videoId) });
        });
      } else {
        handleSave(video);
      }
    } else if (action === 'save-watch') {
      event.preventDefault();
      handleSave(state.watchMeta || currentWatchMeta());
    } else if (action === 'remove' && videoId) {
      event.preventDefault();
      library.removeVideo(videoId).then(function () {
        return refreshLibraryCache();
      }).then(function () {
        showToast('Removed from library');
        return render();
      });
    } else if (action === 'filter') {
      event.preventDefault();
      state.libraryFilter = actionEl.getAttribute('data-category') || 'Saved';
      render();
    } else if (action === 'play') {
      state.libraryOpen = false;
    }
  }

  function onRootSubmit(event) {
    var form = event.target;
    if (form.matches('[data-search-form]')) {
      event.preventDefault();
      var input = form.querySelector('input[name="q"]');
      goSearch(input && input.value);
    } else if (form.matches('[data-category-form]')) {
      event.preventDefault();
      var field = form.querySelector('input[name="category"]');
      var name = field && field.value;
      library.createCategory(name).then(function (created) {
        state.libraryFilter = created;
        return render();
      });
    }
  }

  function onRootChange(event) {
    var select = event.target;
    if (!select.matches('select[data-action="move"]')) return;
    var card = select.closest('.my-card');
    if (!card) return;
    library.moveVideo(card.getAttribute('data-id'), select.value).then(function () {
      return render();
    });
  }

  function bindRootEvents() {
    document.addEventListener('click', function (event) {
      if (!root || !root.contains(event.target)) return;
      onRootClick(event);
    });
    document.addEventListener('submit', function (event) {
      if (!root || !root.contains(event.target)) return;
      onRootSubmit(event);
    });
    document.addEventListener('change', function (event) {
      if (!root || !root.contains(event.target)) return;
      onRootChange(event);
    });
    document.addEventListener('keydown', function (event) {
      if (!isActive()) return;
      if (event.key === '/' && document.activeElement && document.activeElement.tagName !== 'INPUT') {
        var input = root && root.querySelector('input[name="q"]');
        if (input) {
          event.preventDefault();
          input.focus();
        }
      }
      if (event.key === 'Escape' && state.libraryOpen) {
        state.libraryOpen = false;
        render();
      }
    });
  }

  function onNavigate() {
    var href = location.href;
    if (href === state.lastUrl && !state.libraryOpen) {
      scheduleParse();
      return;
    }
    state.lastUrl = href;
    state.libraryOpen = Url.wantsSavedView(href);
    state.mode = Url.getYouTubeMode(href);
    state.query = Url.getSearchQuery(href);
    state.results = [];
    state.watchMeta = null;
    applyDocumentState();
    render();
  }

  function watchFullscreen() {
    var update = function () {
      var fs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      document.documentElement.classList.toggle('morphyou-fullscreen', fs);
    };
    document.addEventListener('fullscreenchange', update);
    document.addEventListener('webkitfullscreenchange', update);
  }

  async function boot() {
    state.settings = await settingsStore.get();
    applyDocumentState();
    bindRootEvents();
    watchFullscreen();
    await render();

    document.addEventListener('yt-navigate-finish', onNavigate);
    document.addEventListener('yt-navigate-start', function () {
      if (!isActive()) return;
      document.documentElement.classList.add('morphyou-boot');
      document.documentElement.classList.remove('morphyou-ready');
    });
    window.addEventListener('popstate', onNavigate);

    var observer = new MutationObserver(function (mutations) {
      if (!isActive()) return;
      var external = mutations.some(function (mutation) {
        var node = mutation.target;
        return !(node && node.closest && (node.closest('#morphyou-root') || node.id === 'morphyou-root' || node.id === 'morphyou-restore'));
      });
      if (!external) return;
      if (!document.getElementById('morphyou-root') && document.body) {
        render();
      }
      scheduleParse();
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });

    setInterval(function () {
      if (location.href !== state.lastUrl) onNavigate();
    }, 400);

    if (chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener(function (changes, area) {
        if (area !== 'local') return;
        if (changes.morphyouSettings) {
          state.settings = SettingsApi.normalize(changes.morphyouSettings.newValue);
          render();
        }
        if (changes.morphyouLibrary) {
          refreshLibraryCache().then(function () {
            if (state.libraryOpen) render();
          });
        }
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
