(function () {
  'use strict';

  var Url = globalThis.MorphYouUrl;
  var Parse = globalThis.MorphYouParse;
  var LibraryApi = globalThis.MorphYouLibrary;
  var SettingsApi = globalThis.MorphYouSettings;
  var PinsApi = globalThis.MorphYouPins;
  var Filters = globalThis.MorphYouFilters;
  var PlaybackApi = globalThis.MorphYouPlayback;
  var ChannelsApi = globalThis.MorphYouChannels;
  var Captions = globalThis.MorphYouCaptions;
  var Clickbait = globalThis.MorphYouClickbait;
  var BackupApi = globalThis.MorphYouBackup;
  var Html = globalThis.MorphYouHtml;

  if (!Url || !Parse || !LibraryApi || !SettingsApi || !PinsApi || !Filters || !PlaybackApi || !ChannelsApi || !Captions || !Clickbait || !Html) return;
  if (globalThis.__morphyouContentLoaded) return;
  globalThis.__morphyouContentLoaded = true;

  var library = LibraryApi.createLibrary(LibraryApi.createChromeStorage());
  var settingsStore = SettingsApi.createChromeSettings();
  var pinsStore = PinsApi.createPins(PinsApi.createChromeStorage());
  var playback = PlaybackApi.createPlayback(PlaybackApi.createChromeStorage());
  var channelStore = ChannelsApi.createChannelStore(ChannelsApi.createChromeStorage());

  var state = {
    settings: SettingsApi.normalize(SettingsApi.DEFAULTS),
    mode: Url.getYouTubeMode(location.href),
    query: Url.getSearchQuery(location.href),
    results: [],
    savedIds: {},
    savedCount: 0,
    categories: ['Saved'],
    pins: [],
    libraryFilter: 'Saved',
    libraryOpen: Url.wantsSavedView(location.href),
    channelsOpen: Url.wantsChannelsView(location.href),
    channelVideos: [],
    channels: [],
    lengthFilter: 'all',
    dateFilter: 'any',
    pinEditor: null,
    loopQueue: false,
    lastUrl: location.href,
    rendering: false,
    toastTimer: null,
    parseTimer: null,
    watchMeta: null,
    playback: PlaybackApi.emptyState(),
    chapters: [],
    transcript: [],
    transcriptNote: '',
    sleepTimer: null,
    videoWatchBound: false
  };

  var root = null;

  function isFirefoxExtension() {
    try {
      return typeof browser !== 'undefined' && Boolean(browser.runtime && browser.runtime.id);
    } catch (err) {
      return false;
    }
  }

  function responseFromText(result) {
    var payload = result || {};
    return {
      ok: Boolean(payload.ok),
      status: Number(payload.status) || 0,
      text: async function () {
        return payload.text || '';
      }
    };
  }

  async function extensionFetch(url, options) {
    var opts = options || {};
    if (isFirefoxExtension() && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
      var result = await chrome.runtime.sendMessage({
        type: 'morphyou:fetch',
        url: url,
        credentials: opts.credentials === 'include' ? 'include' : 'omit'
      });
      if (!result || result.error) {
        throw new Error((result && result.error) || 'Fetch failed');
      }
      return responseFromText(result);
    }
    return fetch(url, opts);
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
      '<svg viewBox="0 0 512 512" aria-hidden="true">' +
      '<rect width="512" height="512" rx="112" fill="#000"/>' +
      '<path d="M256 72 A184 184 0 0 0 256 440 Z" fill="#232329"/>' +
      '<path d="M256 72 A184 184 0 0 1 256 440 Z" fill="#e52d27"/>' +
      '<rect x="250" y="72" width="12" height="368" fill="#fff"/>' +
      '<circle cx="256" cy="256" r="184" fill="none" stroke="#fff" stroke-width="12"/>' +
      '<g transform="translate(116.00 204.00) scale(4.3333)"><path fill="#fff" d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"/></g>' +
      '<path d="M295.2 192.0 L295.2 320.0 L407.8 256.0 Z" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round"/>' +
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

  function displayVideo(video) {
    return Clickbait.applyDeClickbait(video, state.settings.deClickbait);
  }

  function applyDocumentState() {
    var html = document.documentElement;
    var mode = Url.getYouTubeMode(location.href);
    state.mode = mode;
    html.setAttribute('data-morphyou-mode', mode);
    html.classList.toggle('morphyou-on', isActive());
    html.classList.toggle('morphyou-original', !isActive());
    html.classList.toggle('morphyou-comments', Boolean(state.settings.commentsVisible));
    html.classList.toggle('morphyou-declickbait', Boolean(state.settings.deClickbait));
    html.classList.add('morphyou-ready');
    html.classList.remove('morphyou-boot');
    if (!isActive()) html.classList.remove('morphyou-on');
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

  function goSearch(query, durationFilter) {
    var q = String(query || '').trim();
    if (!q) return;
    try {
      if (durationFilter) sessionStorage.setItem('morphyouLengthFilter', durationFilter);
      else sessionStorage.removeItem('morphyouLengthFilter');
    } catch (err) {
      // Ignore storage failures; results will fall back to All.
    }
    location.assign(Url.buildSearchUrl(q));
  }

  function consumePendingLengthFilter() {
    try {
      var pending = sessionStorage.getItem('morphyouLengthFilter');
      if (!pending) return;
      sessionStorage.removeItem('morphyouLengthFilter');
      state.lengthFilter = Filters.normalizeLengthFilter(pending);
    } catch (err) {
      state.lengthFilter = 'all';
    }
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
    state.pins = await pinsStore.list();
    state.channels = await channelStore.list();
    state.playback = await playback.getState();
    if (state.playback.active) state.loopQueue = state.playback.loop;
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

  function sleepSelectHtml() {
    return (
      '<label class="my-sleep">Sleep ' +
      '<select data-action="sleep">' +
      PlaybackApi.SLEEP_OPTIONS.map(function (option) {
        return (
          '<option value="' + option.id + '"' +
          (state.playback.sleepMode === option.id ? ' selected' : '') +
          '>' + option.label + '</option>'
        );
      }).join('') +
      '</select></label>'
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
          '<button class="my-icon-btn" data-action="add-channel" type="button">+ Channel</button>' +
          '<button class="my-icon-btn" data-action="chapters" type="button">' +
          (state.settings.chaptersOpen ? 'Hide notes' : 'Chapters') +
          '</button>' +
          '<button class="my-icon-btn" data-action="comments" type="button">' +
          (state.settings.commentsVisible ? 'Hide comments' : 'Comments') +
          '</button>' +
          (state.playback.active
            ? '<button class="my-icon-btn" data-action="queue-prev" type="button">Prev</button>' +
              '<button class="my-icon-btn" data-action="queue-next" type="button">Next</button>' +
              '<button class="my-icon-btn' + (state.playback.loop ? ' is-saved' : '') + '" data-action="queue-loop" type="button">' +
              (state.playback.loop ? 'Loop on' : 'Loop') +
              '</button>' +
              sleepSelectHtml()
            : '')
        : '') +
      '<button class="my-icon-btn" data-action="channels" type="button"><span class="my-label">My Channels</span><span class="my-label-short">Channels</span></button>' +
      '<button class="my-icon-btn" data-action="library" type="button"><span class="my-label">Saved</span> <span class="my-count">' +
      state.savedCount +
      '</span></button>' +
      '<button class="my-icon-btn" data-action="declickbait" type="button">' +
      (state.settings.deClickbait ? 'Calm titles on' : 'De-clickbait') +
      '</button>' +
      '<button class="my-icon-btn" data-action="original" type="button"><span class="my-label">Original YouTube</span><span class="my-label-short">YouTube</span></button>' +
      (isAppShell()
        ? '<button class="my-icon-btn" data-action="signin" type="button"><span class="my-label">Sign in</span><span class="my-label-short">Sign in</span></button>'
        : '') +
      '</div>' +
      '</div>'
    );
  }

  function isAppShell() {
    return Boolean(globalThis.morphyouDesktop || globalThis.MorphYouNative || globalThis.MorphYouNativeHost || globalThis.morphyouApp);
  }

  function cardHtml(video, options) {
    var opts = options || {};
    var shown = displayVideo(video);
    var saved = Boolean(state.savedIds[video.id]);
    var meta = [shown.channel, shown.views, shown.age].filter(Boolean).join(' • ');
    return (
      '<article class="my-card" data-id="' + escapeHtml(video.id) + '" data-channel-url="' + escapeHtml(video.channelUrl || '') + '" data-channel="' + escapeHtml(video.channel || '') + '">' +
      '<a class="my-thumb" href="' + escapeHtml(video.url) + '" data-action="play">' +
      '<img src="' + escapeHtml(shown.thumbnail) + '" alt="" loading="lazy" />' +
      (video.duration ? '<span class="my-duration">' + escapeHtml(video.duration) + '</span>' : '') +
      '</a>' +
      '<h2><a href="' + escapeHtml(video.url) + '" data-action="play">' + escapeHtml(shown.title) + '</a></h2>' +
      '<div class="my-meta">' + escapeHtml(meta) + '</div>' +
      '<div class="my-card-actions">' +
      (opts.library
        ? '<button class="my-remove" data-action="remove" type="button">Remove</button>' +
          '<select class="my-select" data-action="move">' +
          state.categories.map(function (category) {
            return (
              '<option value="' + escapeHtml(category) + '"' +
              (category === video.category ? ' selected' : '') +
              '>' + escapeHtml(category) + '</option>'
            );
          }).join('') +
          '</select>'
        : '<button class="my-save' + (saved ? ' is-saved' : '') + '" data-action="save" type="button">' +
          (saved ? 'Saved' : 'Save') +
          '</button>' +
          (video.channelUrl || video.channel
            ? '<button class="my-save" data-action="add-channel-card" type="button">+ Channel</button>'
            : '')) +
      '</div>' +
      '</article>'
    );
  }

  function pinLengthOptions(selected) {
    return PinsApi.LENGTH_FILTERS.map(function (id) {
      var label = id === 'under5' ? 'Under 5m' : id === '5to20' ? '5–20m' : id === '20plus' ? '20m+' : 'All';
      return '<option value="' + id + '"' + (selected === id ? ' selected' : '') + '>' + label + '</option>';
    }).join('');
  }

  function pinEditorHtml() {
    if (!state.pinEditor) return '';
    var pin = state.pinEditor;
    return (
      '<form class="my-pin-editor" data-pin-form>' +
      '<input name="label" maxlength="32" placeholder="Label" value="' + escapeHtml(pin.label || '') + '" />' +
      '<input name="query" maxlength="120" placeholder="YouTube search query" value="' + escapeHtml(pin.query || '') + '" />' +
      '<select name="durationFilter">' + pinLengthOptions(pin.durationFilter || 'all') + '</select>' +
      '<button class="my-btn" type="submit">' + (pin.id ? 'Save' : 'Add') + '</button>' +
      '<button class="my-btn" data-action="cancel-pin" type="button">Cancel</button>' +
      '</form>'
    );
  }

  function pinsHtml() {
    return (
      '<div class="my-pins">' +
      state.pins.map(function (pin) {
        return (
          '<span class="my-pin">' +
          '<button class="my-chip" data-action="run-pin" data-pin-id="' + escapeHtml(pin.id) + '" type="button">' +
          escapeHtml(pin.label) +
          '</button>' +
          '<button class="my-pin-edit" data-action="edit-pin" data-pin-id="' + escapeHtml(pin.id) + '" type="button" aria-label="Edit pin">Edit</button>' +
          '<button class="my-pin-remove" data-action="remove-pin" data-pin-id="' + escapeHtml(pin.id) + '" type="button" aria-label="Remove pin">×</button>' +
          '</span>'
        );
      }).join('') +
      '<button class="my-chip" data-action="add-pin" type="button">+ Add</button>' +
      '</div>' +
      pinEditorHtml()
    );
  }

  function filterPillsHtml() {
    var length = Filters.LENGTH_FILTERS.map(function (item) {
      return (
        '<button class="my-chip' + (state.lengthFilter === item.id ? ' is-active' : '') + '" data-action="length-filter" data-filter="' +
        item.id + '" type="button">' + item.label + '</button>'
      );
    }).join('');
    var date = Filters.DATE_FILTERS.map(function (item) {
      return (
        '<button class="my-chip' + (state.dateFilter === item.id ? ' is-active' : '') + '" data-action="date-filter" data-filter="' +
        item.id + '" type="button">' + item.label + '</button>'
      );
    }).join('');
    return '<div class="my-filters"><div class="my-chips">' + length + '</div><div class="my-chips">' + date + '</div></div>';
  }

  function visibleResults() {
    return Filters.filterVideos(state.results, { length: state.lengthFilter, date: state.dateFilter });
  }

  function renderHome() {
    ensureRoot();
    Html.setHtml(root,
      '<section class="my-home">' +
      '<div class="my-brand">' +
      '<div class="my-logo">' + logoSvg() + '</div>' +
      '<div class="my-wordmark">Morph<span>You</span></div>' +
      '<p class="my-tagline">Search first. Watch what you meant to watch.</p>' +
      '</div>' +
      searchFormHtml('home', '', true) +
      pinsHtml() +
      '<div class="my-home-actions">' +
      '<button class="my-btn" data-action="library" type="button">Saved <span class="my-count">' +
      state.savedCount +
      '</span></button>' +
      '<button class="my-btn" data-action="channels" type="button">My Channels</button>' +
      (isAppShell() ? '<button class="my-btn" data-action="signin" type="button">Sign in</button>' : '') +
      '</div>' +
      '<div class="my-footer">' +
      '<button class="my-toggle" data-action="original" type="button">Original YouTube</button>' +
      '</div>' +
      '</section>');
    focusHomeSearch();
  }

  function renderResults() {
    ensureRoot();
    var videos = visibleResults();
    var cards = videos.map(function (video) {
      return cardHtml(video);
    }).join('');
    var pinned = state.pins.some(function (pin) {
      return String(pin.query || '').toLowerCase() === String(state.query || '').toLowerCase();
    });
    Html.setHtml(root,
      topBarHtml() +
      '<section class="my-results">' +
      '<div class="my-results-body">' +
      '<div class="my-results-head">' +
      '<div>' +
      '<h1>' + (state.query ? 'Results for “' + escapeHtml(state.query) + '”' : 'Search results') + '</h1>' +
      '<p>' + (state.results.length ? videos.length + ' videos' : 'Looking for videos…') + '</p>' +
      '</div>' +
      (state.query
        ? '<button class="my-btn" data-action="pin-search" type="button">' + (pinned ? 'Pinned' : '+ Pin this search') + '</button>'
        : '') +
      '</div>' +
      filterPillsHtml() +
      (videos.length
        ? '<div class="my-grid">' + cards + '</div>'
        : '<div class="my-empty-state">' + (state.results.length ? 'No videos match these filters.' : 'Looking for videos…') + '</div>') +
      '</div>' +
      '</section>');
    bindResultsScroll();
  }

  async function renderLibrary() {
    ensureRoot();
    var videos = await library.listVideos(state.libraryFilter === 'All' ? 'All' : state.libraryFilter);
    var chips = ['All'].concat(state.categories).map(function (category) {
      return (
        '<button class="my-chip' + (state.libraryFilter === category ? ' is-active' : '') + '" data-action="filter" data-category="' +
        escapeHtml(category) + '" type="button">' + escapeHtml(category) + '</button>'
      );
    }).join('');
    var cards = videos.map(function (video) {
      return cardHtml(video, { library: true });
    }).join('');
    Html.setHtml(root,
      topBarHtml() +
      '<section class="my-library">' +
      '<div class="my-library-body">' +
      '<div class="my-library-head">' +
      '<div>' +
      '<h1>Saved</h1>' +
      '<p>' + videos.length + ' video' + (videos.length === 1 ? '' : 's') + ' in ' + escapeHtml(state.libraryFilter) + '</p>' +
      '</div>' +
      '<div class="my-home-actions">' +
      '<button class="my-btn my-btn-primary" data-action="play-all" type="button"' + (videos.length ? '' : ' disabled') + '>Play All</button>' +
      '<button class="my-btn" data-action="shuffle" type="button"' + (videos.length ? '' : ' disabled') + '>Shuffle</button>' +
      '<button class="my-btn' + (state.loopQueue ? ' my-btn-primary' : '') + '" data-action="toggle-loop" type="button">' +
      (state.loopQueue ? 'Loop on' : 'Loop') +
      '</button>' +
      sleepSelectHtml() +
      '<button class="my-btn" data-action="export-library" type="button">Export</button>' +
      '<button class="my-btn" data-action="import-library" type="button">Import</button>' +
      '<input class="my-file" data-import-file type="file" accept="application/json,.json" hidden />' +
      '<button class="my-btn" data-action="close-library" type="button">Close</button>' +
      '</div>' +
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
      '</section>');
  }

  async function renderChannels() {
    ensureRoot();
    var channelChips = state.channels.map(function (channel) {
      return (
        '<span class="my-pin">' +
        '<span class="my-chip">' + escapeHtml(channel.title && channel.title.indexOf('http') !== 0 ? channel.title : (channel.handle || channel.id || channel.title)) + '</span>' +
        '<button class="my-pin-remove" data-action="remove-channel" data-channel-id="' + escapeHtml(channel.id || channel.handle || channel.url) + '" type="button">×</button>' +
        '</span>'
      );
    }).join('');
    var cards = state.channelVideos.map(function (video) {
      return cardHtml(video);
    }).join('');
    Html.setHtml(root,
      topBarHtml() +
      '<section class="my-library">' +
      '<div class="my-library-body">' +
      '<div class="my-library-head">' +
      '<div>' +
      '<h1>My Channels</h1>' +
      '<p>Recent uploads in chronological order. No Shorts, no recommendations.</p>' +
      '</div>' +
      '<button class="my-btn" data-action="close-channels" type="button">Close</button>' +
      '</div>' +
      '<form class="my-new-cat" data-channel-form>' +
      '<input name="channel" maxlength="120" placeholder="Channel URL, @handle, or UC id" />' +
      '<button class="my-btn" type="submit">Add channel</button>' +
      '</form>' +
      '<div class="my-pins">' + (channelChips || '<span class="my-empty">No channels yet.</span>') + '</div>' +
      (state.channelVideos.length
        ? '<div class="my-grid">' + cards + '</div>'
        : '<div class="my-empty-state">Add a channel to see its latest uploads here.</div>') +
      '</div>' +
      '</section>');
  }

  function drawerHtml() {
    if (!state.settings.chaptersOpen) return '';
    var chapters = state.chapters.length
      ? '<ol class="my-chapter-list">' + state.chapters.map(function (chapter) {
        return (
          '<li><button type="button" data-action="seek" data-start="' + chapter.start + '"><span>' +
          escapeHtml(chapter.label) + '</span> ' + escapeHtml(chapter.title) + '</button></li>'
        );
      }).join('') + '</ol>'
      : '<p class="my-empty">No chapters found for this video.</p>';
    var transcript = state.transcript.length
      ? '<div class="my-transcript">' + state.transcript.map(function (line) {
        return (
          '<button type="button" data-action="seek" data-start="' + line.start + '"><span>' +
          escapeHtml(Captions.formatTimestamp(line.start)) + '</span> ' + escapeHtml(line.text) + '</button>'
        );
      }).join('') + '</div>'
      : '<p class="my-empty">' + escapeHtml(state.transcriptNote || 'No captions are available for this video.') + '</p>';
    return (
      '<aside class="my-drawer">' +
      '<div class="my-drawer-head"><strong>Chapters & transcript</strong>' +
      '<button class="my-icon-btn" data-action="chapters" type="button">Close</button></div>' +
      '<h2>Chapters</h2>' + chapters +
      '<h2>Transcript</h2>' + transcript +
      '</aside>'
    );
  }

  function syncTopbarOffset() {
    var bar = root && root.querySelector('.my-topbar, .my-watch-bar');
    var height = bar ? Math.ceil(bar.getBoundingClientRect().height) : 64;
    document.documentElement.style.setProperty('--my-topbar', height + 'px');
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(function () {
        var nextBar = root && root.querySelector('.my-topbar, .my-watch-bar');
        var nextHeight = nextBar ? Math.ceil(nextBar.getBoundingClientRect().height) : 64;
        document.documentElement.style.setProperty('--my-topbar', nextHeight + 'px');
      });
    }
  }

  function renderWatch() {
    ensureRoot();
    var video = state.watchMeta;
    var saved = video && state.savedIds[video.id];
    Html.setHtml(root, topBarHtml({
      watch: true,
      back: true,
      saved: saved
    }) + drawerHtml());
    applyWatchTitle();
    bindWatchPlayback();
    syncTopbarOffset();
  }

  function applyWatchTitle() {
    if (!state.settings.deClickbait) return;
    var titleEl = document.querySelector('h1.ytd-watch-metadata yt-formatted-string, h1 yt-formatted-string, h1');
    if (!titleEl) return;
    var next = Clickbait.normalizeTitle(titleEl.textContent);
    if (next && titleEl.textContent !== next) titleEl.textContent = next;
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

  function firstText(selectors) {
    for (var i = 0; i < selectors.length; i++) {
      var nodes = document.querySelectorAll(selectors[i]);
      for (var j = 0; j < nodes.length; j++) {
        var text = String(nodes[j].textContent || '').replace(/\s+/g, ' ').trim();
        if (text) return { text: text, node: nodes[j] };
      }
    }
    return { text: '', node: null };
  }

  function metaContent(selector) {
    var el = document.querySelector(selector);
    return el ? String(el.getAttribute('content') || '').trim() : '';
  }

  function playerDetailsFromPage() {
    try {
      if (globalThis.ytInitialPlayerResponse && globalThis.ytInitialPlayerResponse.videoDetails) {
        return globalThis.ytInitialPlayerResponse.videoDetails;
      }
    } catch (err) {
      // Isolated extension worlds cannot read page JS variables.
    }
    return Parse.videoDetailsFromHtml(pageScriptText(), Url.getVideoId(location.href));
  }

  function currentWatchMeta() {
    var id = Url.getVideoId(location.href);
    if (!id) return null;
    var titleHit = firstText([
      'h1.ytd-watch-metadata yt-formatted-string',
      'h1 yt-formatted-string',
      'h1.ytd-watch-metadata',
      '#title h1',
      'h1.title',
      'yt-formatted-string.ytd-watch-metadata'
    ]);
    var channelHit = firstText([
      'ytd-channel-name a',
      '#owner #channel-name a',
      'ytd-video-owner-renderer a',
      '#channel-name a',
      '#upload-info #channel-name a',
      'yt-formatted-string.ytd-channel-name a'
    ]);
    var details = playerDetailsFromPage() || {};
    var durationEl = document.querySelector('.ytp-time-duration');
    var title = titleHit.text || details.title || metaContent('meta[name="title"]') || metaContent('meta[property="og:title"]') || document.title.replace(/ - YouTube$/, '');
    var channel = channelHit.text || details.author || metaContent('link[itemprop="name"]') || '';
    var channelUrl = channelHit.node ? channelHit.node.getAttribute('href') : (details.channelId ? '/channel/' + details.channelId : '');
    return Parse.normalizeVideo({
      id: id,
      title: title,
      channel: channel,
      channelUrl: channelUrl,
      duration: durationEl ? durationEl.textContent : '',
      thumbnail: Url.thumbnailFor(id),
      url: Url.buildWatchUrl(id)
    });
  }

  function currentChannelCandidate() {
    var meta = state.watchMeta || currentWatchMeta() || {};
    var html = document.documentElement.innerHTML;
    var id = ChannelsApi.extractChannelId(meta.channelUrl) || ChannelsApi.extractChannelId(html);
    return ChannelsApi.normalizeChannel({
      id: id,
      title: meta.channel,
      url: meta.channelUrl,
      handle: ChannelsApi.extractHandle(meta.channelUrl)
    });
  }

  function pageDescriptionText() {
    var desc = document.querySelector('#description-inline-expander, ytd-text-inline-expander, #description, ytd-watch-metadata');
    return desc ? desc.innerText : '';
  }

  function pageScriptText() {
    return Array.prototype.map.call(document.scripts || [], function (script) {
      return script.textContent || '';
    }).join('\n') + '\n' + document.documentElement.innerHTML;
  }

  function captionTracksFromPage() {
    var tracks = Captions.parseCaptionTracksFromHtml(pageScriptText());
    if (tracks.length) return tracks;
    try {
      var player = globalThis.ytInitialPlayerResponse;
      tracks = Captions.parseCaptionTracksFromPlayer(player);
      if (tracks.length) return tracks;
    } catch (err) {
      tracks = [];
    }
    var html = pageScriptText();
    var marker = html.indexOf('ytInitialPlayerResponse');
    if (marker !== -1) {
      tracks = Captions.parseCaptionTracksFromHtml(html.slice(marker, marker + 250000));
    }
    return tracks;
  }

  async function fetchTranscriptForTrack(track, statuses) {
    var urls = Captions.captionFetchUrls(track);
    for (var i = 0; i < urls.length; i++) {
      try {
        var response = await extensionFetch(urls[i], { credentials: 'include' });
        if (statuses) statuses.push(response.status);
        var payload = await response.text();
        if (!response.ok || !String(payload || '').trim()) continue;
        var lines = Captions.parseTranscriptPayload(payload);
        if (lines.length) return lines;
      } catch (err) {
        // Try the next caption format.
      }
    }
    return [];
  }

  function chaptersFromPage() {
    var markers = Array.prototype.map.call(document.querySelectorAll('ytd-macro-markers-list-item-renderer'), function (el) {
      return el.innerText || '';
    });
    var fromMarkers = Captions.parseChaptersFromMarkers(markers);
    var seen = {};
    fromMarkers = fromMarkers.filter(function (chapter) {
      var key = chapter.start + '|' + chapter.title;
      if (seen[key]) return false;
      seen[key] = true;
      return true;
    });
    if (fromMarkers.length) return fromMarkers;
    return Captions.parseChapters(pageDescriptionText());
  }

  function transcriptFromDom() {
    var modern = Array.prototype.map.call(document.querySelectorAll('transcript-segment-view-model'), function (el) {
      var timeEl = el.querySelector('.ytwTranscriptSegmentViewModelTimestamp');
      var textEl = el.querySelector('[role="text"], .ytAttributedStringHost');
      return {
        start: Captions.timestampToSeconds(timeEl ? timeEl.textContent : '0:00'),
        text: (textEl ? textEl.textContent : '').trim()
      };
    }).filter(function (line) {
      return Boolean(line.text);
    });
    if (modern.length) return modern;
    return Array.prototype.map.call(document.querySelectorAll('ytd-transcript-segment-renderer'), function (el) {
      var timeEl = el.querySelector('.segment-timestamp, [class*="timestamp"]');
      var textEl = el.querySelector('.segment-text, yt-formatted-string');
      return {
        start: Captions.timestampToSeconds(timeEl ? timeEl.textContent : '0:00'),
        text: (textEl ? textEl.textContent : el.innerText || '').trim()
      };
    }).filter(function (line) {
      return Boolean(line.text);
    });
  }

  function transcriptControlLabel(el) {
    return String((el && (el.getAttribute('aria-label') || el.innerText || el.textContent)) || '').replace(/\s+/g, ' ').trim();
  }

  function isVisibleControl(el) {
    if (!el || !el.getBoundingClientRect) return false;
    var box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  }

  function findTranscriptButton() {
    var nodes = document.querySelectorAll('button, ytd-button-renderer, yt-button-shape, tp-yt-paper-button, a');
    var hiddenMatch = null;
    for (var i = 0; i < nodes.length; i++) {
      var label = transcriptControlLabel(nodes[i]);
      if (!/show transcript|open transcript/i.test(label)) continue;
      if (isVisibleControl(nodes[i])) return nodes[i];
      if (!hiddenMatch) hiddenMatch = nodes[i];
    }
    return hiddenMatch || document.querySelector('ytd-video-description-transcript-section-renderer button, [target-id="engagement-panel-searchable-transcript"] button');
  }

  function expandWatchDescription() {
    var expand = document.querySelector('ytd-text-inline-expander #expand, tp-yt-paper-button#expand, #description-inline-expander #expand, #expand');
    if (expand) expand.click();
  }

  function transcriptButtons() {
    var nodes = document.querySelectorAll('button, ytd-button-renderer button, yt-button-shape button, tp-yt-paper-button');
    var visible = [];
    var hidden = [];
    Array.prototype.forEach.call(nodes, function (el) {
      if (!/show transcript|open transcript/i.test(transcriptControlLabel(el))) return;
      if (isVisibleControl(el)) visible.push(el);
      else hidden.push(el);
    });
    return visible.concat(hidden);
  }

  function closeYouTubeTranscriptPanel() {
    var panel = document.querySelector('ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"]');
    if (!panel) return;
    var close = panel.querySelector('#visibility-button button, button[aria-label*="Close" i], #close-button button');
    if (close) close.click();
  }

  async function transcriptFromYouTubePanel() {
    var lines = transcriptFromDom();
    if (lines.length) return lines;
    expandWatchDescription();
    await new Promise(function (resolve) { setTimeout(resolve, 700); });
    var buttons = transcriptButtons();
    if (!buttons.length) {
      expandWatchDescription();
      await new Promise(function (resolve) { setTimeout(resolve, 700); });
      buttons = transcriptButtons();
    }
    for (var b = 0; b < buttons.length; b++) {
      buttons[b].click();
      for (var i = 0; i < 20; i++) {
        await new Promise(function (resolve) { setTimeout(resolve, 300); });
        lines = transcriptFromDom();
        if (lines.length) {
          closeYouTubeTranscriptPanel();
          return lines;
        }
      }
    }
    closeYouTubeTranscriptPanel();
    return [];
  }

  async function loadWatchNotes() {
    state.chapters = chaptersFromPage();
    if (!state.chapters.length) {
      await new Promise(function (resolve) { setTimeout(resolve, 700); });
      state.chapters = chaptersFromPage();
    }
    state.transcript = transcriptFromDom();
    state.transcriptNote = '';
    if (state.transcript.length) return;

    var tracks = captionTracksFromPage();
    var track = Captions.pickCaptionTrack(tracks, 'en');
    var statuses = [];
    if (!track) {
      try {
        var videoId = Url.getVideoId(location.href);
        var listResponse = await extensionFetch('https://www.youtube.com/api/timedtext?type=list&v=' + encodeURIComponent(videoId), { credentials: 'include' });
        statuses.push(listResponse.status);
        var listXml = await listResponse.text();
        var langMatch = listXml.match(/lang_code="([^"]+)"/);
        if (langMatch) {
          track = {
            baseUrl: 'https://www.youtube.com/api/timedtext?v=' + encodeURIComponent(videoId) + '&lang=' + encodeURIComponent(langMatch[1]),
            languageCode: langMatch[1]
          };
          tracks = [track];
        }
      } catch (err) {
        track = null;
      }
    }
    if (track) {
      var ordered = [track].concat(tracks.filter(function (item) { return item !== track; }));
      for (var i = 0; i < ordered.length; i++) {
        state.transcript = await fetchTranscriptForTrack(ordered[i], statuses);
        if (state.transcript.length) return;
      }
    }

    state.transcript = await transcriptFromYouTubePanel();
    if (state.transcript.length) return;

    if (!track && !findTranscriptButton()) {
      state.transcriptNote = statuses.indexOf(429) !== -1 || statuses.indexOf(403) !== -1
        ? Captions.transcriptFailureNote(statuses)
        : 'No captions are available for this video.';
      return;
    }
    state.transcriptNote = Captions.transcriptFailureNote(statuses);
  }

  async function exportLibraryFile() {
    if (!BackupApi) {
      showToast('Export is unavailable');
      return;
    }
    var backup = await BackupApi.readChromeSnapshot();
    var blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = BackupApi.filename();
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showToast('Library exported');
  }

  async function importLibraryFile(file) {
    if (!BackupApi || !file) return;
    var text = await file.text();
    var parsed = BackupApi.parseBackup(text);
    await BackupApi.writeChromeSnapshot(parsed);
    await refreshLibraryCache();
    showToast('Library imported');
    await render();
  }

  function startSignIn() {
    if (globalThis.morphyouDesktop && typeof globalThis.morphyouDesktop.signIn === 'function') {
      globalThis.morphyouDesktop.signIn();
      return;
    }
    if (globalThis.MorphYouNative && typeof globalThis.MorphYouNative.signIn === 'function') {
      Promise.resolve(globalThis.MorphYouNative.signIn()).catch(function () {});
      return;
    }
    location.assign('https://accounts.google.com/ServiceLogin?service=youtube&continue=' + encodeURIComponent('https://www.youtube.com/'));
  }

  async function resolveChannelId(channel) {
    if (channel.id) return channel;
    var target = channel.url || (channel.handle ? 'https://www.youtube.com/@' + channel.handle : '');
    if (!target) return channel;
    try {
      var response = await extensionFetch(target, { credentials: 'omit' });
      var html = await response.text();
      channel.id = ChannelsApi.extractChannelId(html);
      if (!channel.title || channel.title === 'Channel') {
        var titleMatch = html.match(/<title>([^<]+)<\/title>/i);
        if (titleMatch) channel.title = titleMatch[1].replace(/ - YouTube$/, '').trim();
      }
    } catch (err) {
      // Keep the unresolved channel; RSS simply will not load without an id.
    }
    return channel;
  }

  async function loadChannelFeeds() {
    var lists = [];
    for (var i = 0; i < state.channels.length; i++) {
      var channel = await resolveChannelId(Object.assign({}, state.channels[i]));
      if (channel.id && channel.id !== state.channels[i].id) {
        await channelStore.add(channel);
      }
      if (!channel.id) continue;
      try {
        var response = await extensionFetch(ChannelsApi.rssUrl(channel.id), { credentials: 'omit' });
        var xml = await response.text();
        var parsed = ChannelsApi.parseChannelRss(xml);
        if (parsed.channelTitle && (!channel.title || channel.title.indexOf('http') === 0 || channel.title === channel.id)) {
          channel.title = parsed.channelTitle;
          await channelStore.add(channel);
        }
        lists.push(parsed.videos.map(function (video) {
          video.age = video.published ? new Date(video.published).toLocaleDateString() : '';
          return video;
        }));
      } catch (err) {
        // Skip a channel if its public RSS feed cannot be read.
      }
    }
    state.channels = await channelStore.list();
    state.channelVideos = ChannelsApi.mergeChronological(lists);
  }

  function parseResults() {
    state.results = Parse.extractSearchResults(document);
    state.query = Url.getSearchQuery(location.href);
  }

  function scheduleParse() {
    clearTimeout(state.parseTimer);
    state.parseTimer = setTimeout(function () {
      if (!isActive()) return;
      if (state.libraryOpen || state.channelsOpen) return;
      if (state.mode === 'results') {
        var before = state.results.map(function (item) { return item.id; }).join(',');
        parseResults();
        var after = state.results.map(function (item) { return item.id; }).join(',');
        if (before !== after) renderResults();
      } else if (state.mode === 'watch') {
        var meta = currentWatchMeta();
        var changed = !state.watchMeta || !meta || state.watchMeta.title !== meta.title || state.watchMeta.id !== meta.id;
        state.watchMeta = meta;
        if (state.settings.chaptersOpen && !state.chapters.length) {
          loadWatchNotes().then(function () {
            if (state.chapters.length || state.transcript.length) renderWatch();
          });
        }
        if (changed) renderWatch();
        applyWatchTitle();
      }
    }, 180);
  }

  function pausePlayer() {
    var video = document.querySelector('video');
    if (video) video.pause();
  }

  function armSleepWatcher() {
    clearInterval(state.sleepTimer);
    state.sleepTimer = setInterval(async function () {
      state.playback = await playback.getState();
      if (PlaybackApi.isSleepExpired(state.playback)) {
        pausePlayer();
        await playback.setSleepMode('off');
        state.playback = await playback.getState();
        showToast('Sleep timer paused playback');
      }
    }, 1000);
  }

  function bindWatchPlayback() {
    var video = document.querySelector('video');
    if (!video || video.dataset.morphyouBound === '1') return;
    video.dataset.morphyouBound = '1';
    video.addEventListener('ended', async function () {
      state.playback = await playback.getState();
      if (state.playback.sleepMode === 'end') {
        pausePlayer();
        showToast('Sleep timer stopped at the end of the video');
        return;
      }
      if (!state.playback.active) return;
      var next = await playback.nextVideo(Url.getVideoId(location.href));
      if (next) goWatch(next.url);
      else showToast('Play All finished');
    });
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
        syncTopbarOffset();
        return;
      }
      if (state.channelsOpen) {
        await loadChannelFeeds();
        await renderChannels();
        syncTopbarOffset();
        return;
      }
      if (state.mode === 'home') {
        renderHome();
      } else if (state.mode === 'results') {
        consumePendingLengthFilter();
        parseResults();
        renderResults();
        scheduleParse();
      } else if (state.mode === 'watch') {
        state.watchMeta = currentWatchMeta();
        if (state.playback.active) await playback.setIndexForVideo(state.watchMeta && state.watchMeta.id);
        if (state.settings.chaptersOpen) await loadWatchNotes();
        renderWatch();
        scheduleParse();
        armSleepWatcher();
      } else {
        ensureRoot();
        Html.setHtml(root, topBarHtml());
      }
      syncTopbarOffset();
    } finally {
      state.rendering = false;
    }
  }

  async function setOriginal(on) {
    state.settings = await settingsStore.set({ originalYouTube: Boolean(on) });
    state.libraryOpen = false;
    state.channelsOpen = false;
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

  async function addChannelFrom(candidate) {
    var channel = await resolveChannelId(ChannelsApi.normalizeChannel(candidate));
    if (!channel.id && !channel.handle && !channel.url) {
      showToast('Could not find that channel');
      return;
    }
    await channelStore.add(channel);
    showToast('Added to My Channels');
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
      video = state.results.find(function (item) { return item.id === videoId; }) ||
        state.channelVideos.find(function (item) { return item.id === videoId; }) ||
        null;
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
      state.channelsOpen = false;
      render();
    } else if (action === 'close-library') {
      event.preventDefault();
      state.libraryOpen = false;
      render();
    } else if (action === 'channels') {
      event.preventDefault();
      state.channelsOpen = true;
      state.libraryOpen = false;
      render();
    } else if (action === 'close-channels') {
      event.preventDefault();
      state.channelsOpen = false;
      render();
    } else if (action === 'original') {
      event.preventDefault();
      setOriginal(true);
    } else if (action === 'signin') {
      event.preventDefault();
      startSignIn();
    } else if (action === 'export-library') {
      event.preventDefault();
      exportLibraryFile();
    } else if (action === 'import-library') {
      event.preventDefault();
      var picker = root.querySelector('[data-import-file]');
      if (picker) picker.click();
    } else if (action === 'comments') {
      event.preventDefault();
      settingsStore.set({ commentsVisible: !state.settings.commentsVisible }).then(function (next) {
        state.settings = next;
        render();
      });
    } else if (action === 'declickbait') {
      event.preventDefault();
      settingsStore.set({ deClickbait: !state.settings.deClickbait }).then(function (next) {
        state.settings = next;
        render();
      });
    } else if (action === 'chapters') {
      event.preventDefault();
      settingsStore.set({ chaptersOpen: !state.settings.chaptersOpen }).then(function (next) {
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
      state.channelsOpen = false;
    } else if (action === 'run-pin') {
      event.preventDefault();
      pinsStore.get(actionEl.getAttribute('data-pin-id')).then(function (pin) {
        if (pin) goSearch(pin.query, pin.durationFilter);
      });
    } else if (action === 'remove-pin') {
      event.preventDefault();
      pinsStore.remove(actionEl.getAttribute('data-pin-id')).then(function () {
        state.pinEditor = null;
        return render();
      });
    } else if (action === 'edit-pin') {
      event.preventDefault();
      pinsStore.get(actionEl.getAttribute('data-pin-id')).then(function (pin) {
        state.pinEditor = pin;
        return render();
      });
    } else if (action === 'add-pin') {
      event.preventDefault();
      state.pinEditor = { id: '', label: '', query: '', durationFilter: 'all' };
      render();
    } else if (action === 'cancel-pin') {
      event.preventDefault();
      state.pinEditor = null;
      render();
    } else if (action === 'pin-search') {
      event.preventDefault();
      pinsStore.toggle(state.query, {
        label: state.query,
        durationFilter: PinsApi.normalizeLengthFilter(state.lengthFilter)
      }).then(function (result) {
        showToast(result.pinned ? 'Search pinned' : 'Pin removed');
        return render();
      });
    } else if (action === 'length-filter') {
      event.preventDefault();
      state.lengthFilter = actionEl.getAttribute('data-filter') || 'all';
      renderResults();
    } else if (action === 'date-filter') {
      event.preventDefault();
      state.dateFilter = actionEl.getAttribute('data-filter') || 'any';
      renderResults();
    } else if (action === 'play-all' || action === 'shuffle') {
      event.preventDefault();
      library.listVideos(state.libraryFilter === 'All' ? 'All' : state.libraryFilter).then(function (videos) {
        return playback.startQueue(videos, state.libraryFilter, {
          shuffle: action === 'shuffle',
          loop: state.loopQueue
        }).then(function (started) {
          if (started.queue[0]) goWatch(started.queue[0].url);
        });
      });
    } else if (action === 'toggle-loop') {
      event.preventDefault();
      state.loopQueue = !state.loopQueue;
      playback.setLoop(state.loopQueue).then(function () {
        return render();
      });
    } else if (action === 'queue-prev') {
      event.preventDefault();
      playback.prevVideo(Url.getVideoId(location.href)).then(function (prev) {
        if (prev) goWatch(prev.url);
      });
    } else if (action === 'queue-next') {
      event.preventDefault();
      playback.nextVideo(Url.getVideoId(location.href)).then(function (next) {
        if (next) goWatch(next.url);
        else showToast('Queue finished');
      });
    } else if (action === 'queue-loop') {
      event.preventDefault();
      playback.setLoop(!state.playback.loop).then(function (next) {
        state.playback = next;
        state.loopQueue = next.loop;
        return render();
      });
    } else if (action === 'add-channel') {
      event.preventDefault();
      addChannelFrom(currentChannelCandidate());
    } else if (action === 'add-channel-card' && card) {
      event.preventDefault();
      addChannelFrom({
        title: card.getAttribute('data-channel'),
        url: card.getAttribute('data-channel-url')
      });
    } else if (action === 'remove-channel') {
      event.preventDefault();
      var key = actionEl.getAttribute('data-channel-id');
      channelStore.remove({ id: key, handle: key, url: key }).then(function () {
        return render();
      });
    } else if (action === 'seek') {
      event.preventDefault();
      var start = Number(actionEl.getAttribute('data-start')) || 0;
      var player = document.querySelector('video');
      if (player) {
        player.currentTime = start;
        player.play();
      }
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
      library.createCategory(field && field.value).then(function (created) {
        state.libraryFilter = created;
        return render();
      });
    } else if (form.matches('[data-pin-form]')) {
      event.preventDefault();
      var label = form.querySelector('[name="label"]').value;
      var query = form.querySelector('[name="query"]').value;
      var durationFilter = form.querySelector('[name="durationFilter"]').value;
      var editingId = state.pinEditor && state.pinEditor.id;
      var save = editingId
        ? pinsStore.update(editingId, { label: label, query: query, durationFilter: durationFilter })
        : pinsStore.add({ label: label, query: query, durationFilter: durationFilter });
      save.then(function () {
        state.pinEditor = null;
        showToast(editingId ? 'Pin updated' : 'Pin added');
        return render();
      });
    } else if (form.matches('[data-channel-form]')) {
      event.preventDefault();
      var channelField = form.querySelector('input[name="channel"]');
      var raw = channelField && channelField.value;
      addChannelFrom({
        url: raw,
        id: ChannelsApi.extractChannelId(raw),
        handle: ChannelsApi.extractHandle(raw),
        title: raw
      });
    }
  }

  function onRootChange(event) {
    var target = event.target;
    if (target.matches('select[data-action="move"]')) {
      var card = target.closest('.my-card');
      if (!card) return;
      library.moveVideo(card.getAttribute('data-id'), target.value).then(function () {
        return render();
      });
    } else if (target.matches('select[data-action="sleep"]')) {
      playback.setSleepMode(target.value).then(function (next) {
        state.playback = next;
        showToast(next.sleepMode === 'off' ? 'Sleep timer off' : 'Sleep timer set');
      });
    }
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
      if (event.target.matches('[data-import-file]')) {
        var file = event.target.files && event.target.files[0];
        importLibraryFile(file).catch(function (err) {
          showToast(err && err.message ? err.message : 'Could not import that file');
        });
        event.target.value = '';
        return;
      }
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
      if (event.key === 'Escape' && (state.libraryOpen || state.channelsOpen || state.settings.chaptersOpen)) {
        state.libraryOpen = false;
        state.channelsOpen = false;
        if (state.settings.chaptersOpen) {
          settingsStore.set({ chaptersOpen: false }).then(function (next) {
            state.settings = next;
            render();
          });
        } else {
          render();
        }
      }
    });
  }

  function onNavigate() {
    var href = location.href;
    if (href === state.lastUrl && !state.libraryOpen && !state.channelsOpen) {
      scheduleParse();
      return;
    }
    state.lastUrl = href;
    state.libraryOpen = Url.wantsSavedView(href);
    state.channelsOpen = Url.wantsChannelsView(href);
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
    armSleepWatcher();
    await render();

    document.addEventListener('yt-navigate-finish', onNavigate);
    document.addEventListener('yt-navigate-start', function () {
      if (!isActive()) return;
      document.documentElement.classList.add('morphyou-boot');
      document.documentElement.classList.remove('morphyou-ready');
    });
    window.addEventListener('popstate', onNavigate);
    window.addEventListener('hashchange', onNavigate);
    window.addEventListener('resize', function () {
      if (isActive()) syncTopbarOffset();
    });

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
        if (changes.morphyouLibrary || changes.morphyouPins || changes.morphyouChannels) {
          refreshLibraryCache().then(function () {
            if (state.libraryOpen || state.channelsOpen || state.mode === 'home') render();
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
