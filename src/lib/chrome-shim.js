(function (root) {
  'use strict';

  function asPromise(executor) {
    return new Promise(executor);
  }

  function installLocalStorageBackend() {
    const KEY = 'morphyouAppStorage';
    function readAll() {
      try {
        return JSON.parse(root.localStorage.getItem(KEY) || '{}') || {};
      } catch (err) {
        return {};
      }
    }
    function writeAll(data) {
      root.localStorage.setItem(KEY, JSON.stringify(data || {}));
    }
    return {
      async get(keys) {
        const data = readAll();
        if (keys == null) return Object.assign({}, data);
        if (typeof keys === 'string') {
          const out = {};
          if (Object.prototype.hasOwnProperty.call(data, keys)) out[keys] = data[keys];
          return out;
        }
        if (Array.isArray(keys)) {
          const out = {};
          keys.forEach(function (key) {
            if (Object.prototype.hasOwnProperty.call(data, key)) out[key] = data[key];
          });
          return out;
        }
        if (typeof keys === 'object') {
          const out = Object.assign({}, keys);
          Object.keys(keys).forEach(function (key) {
            if (Object.prototype.hasOwnProperty.call(data, key)) out[key] = data[key];
          });
          return out;
        }
        return {};
      },
      async set(items) {
        const data = readAll();
        Object.keys(items || {}).forEach(function (key) {
          data[key] = items[key];
        });
        writeAll(data);
      }
    };
  }

  function installAndroidHost() {
    if (!root.MorphYouNativeHost || typeof root.MorphYouNativeHost.postMessage !== 'function') return;
    if (root.MorphYouNative && typeof root.MorphYouNative.storageGet === 'function') return;
    const pending = {};
    let seq = 0;
    root.MorphYouNativeHost.onmessage = function (event) {
      let data = event && event.data;
      if (typeof data === 'string') {
        try { data = JSON.parse(data); } catch (err) { return; }
      }
      if (!data || !pending[data.id]) return;
      const waiter = pending[data.id];
      delete pending[data.id];
      waiter(data);
    };
    function call(method, payload) {
      return new Promise(function (resolve, reject) {
        const id = String(++seq);
        pending[id] = function (data) {
          if (data && data.error) reject(new Error(data.error));
          else resolve(data ? data.result : null);
        };
        root.MorphYouNativeHost.postMessage(JSON.stringify({ id: id, method: method, payload: payload }));
      });
    }
    root.MorphYouNative = {
      storageGet: function (keysJson) { return call('storageGet', keysJson); },
      storageSet: function (itemsJson) { return call('storageSet', itemsJson); },
      signIn: function () { return call('signIn', null); }
    };
  }

  function nativeBackend() {
    installAndroidHost();
    const nativeBridge = root.MorphYouNative;
    if (nativeBridge && typeof nativeBridge.storageGet === 'function') {
      return {
        async get(keys) {
          const raw = await Promise.resolve(nativeBridge.storageGet(typeof keys === 'string' ? keys : JSON.stringify(keys == null ? null : keys)));
          return raw ? JSON.parse(raw) : {};
        },
        async set(items) {
          await Promise.resolve(nativeBridge.storageSet(JSON.stringify(items || {})));
        }
      };
    }
    const desktop = root.morphyouDesktop;
    if (desktop && typeof desktop.storageGet === 'function') {
      return {
        async get(keys) {
          return desktop.storageGet(keys);
        },
        async set(items) {
          return desktop.storageSet(items);
        }
      };
    }
    return installLocalStorageBackend();
  }

  function install() {
    if (!root.chrome) root.chrome = {};
    const chrome = root.chrome;
    const local = chrome.storage && chrome.storage.local;
    const ready = local && typeof local.get === 'function' && typeof local.set === 'function';
    const nativeReady = Boolean(
      (root.MorphYouNative && typeof root.MorphYouNative.storageGet === 'function') ||
      (root.MorphYouNativeHost && typeof root.MorphYouNativeHost.postMessage === 'function') ||
      (root.morphyouDesktop && typeof root.morphyouDesktop.storageGet === 'function')
    );
    if (ready && chrome.storage.onChanged && typeof chrome.storage.onChanged.addListener === 'function' && (!nativeReady || chrome.__morphyouNativeBound)) {
      return true;
    }

    const backend = nativeBackend();
    const listeners = [];

    function notify(changes) {
      listeners.forEach(function (fn) {
        try { fn(changes, 'local'); } catch (err) { /* keep other listeners alive */ }
      });
    }

    chrome.storage = chrome.storage || {};
    chrome.storage.local = {
      get: function (keys, callback) {
        const promise = backend.get(keys);
        if (typeof callback === 'function') {
          promise.then(function (value) { callback(value); }, function () { callback({}); });
        }
        return promise;
      },
      set: function (items, callback) {
        const beforePromise = backend.get(Object.keys(items || {}));
        const promise = beforePromise.then(function (before) {
          return backend.set(items).then(function () {
            const changes = {};
            Object.keys(items || {}).forEach(function (key) {
              changes[key] = { oldValue: before[key], newValue: items[key] };
            });
            notify(changes);
          });
        });
        if (typeof callback === 'function') {
          promise.then(function () { callback(); }, function () { callback(); });
        }
        return promise;
      }
    };
    chrome.storage.onChanged = {
      addListener: function (fn) { listeners.push(fn); },
      removeListener: function (fn) {
        const index = listeners.indexOf(fn);
        if (index >= 0) listeners.splice(index, 1);
      }
    };
    chrome.runtime = chrome.runtime || {};
    chrome.runtime.id = chrome.runtime.id || 'morphyou-app';
    chrome.__morphyouNativeBound = nativeReady;
    return true;
  }

  root.MorphYouChromeShim = { install: install };
  install();
})(typeof globalThis !== 'undefined' ? globalThis : this);
