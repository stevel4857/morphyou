const fs = require('fs');
const path = require('path');

class MorphYouStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = this.read();
  }

  read() {
    try {
      return JSON.parse(fs.readFileSync(this.filePath, 'utf8')) || {};
    } catch (err) {
      return {};
    }
  }

  persist() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2));
  }

  get(keys) {
    if (keys == null) return Object.assign({}, this.data);
    if (typeof keys === 'string') {
      const out = {};
      if (Object.prototype.hasOwnProperty.call(this.data, keys)) out[keys] = this.data[keys];
      return out;
    }
    if (Array.isArray(keys)) {
      const out = {};
      keys.forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(this.data, key)) out[key] = this.data[key];
      });
      return out;
    }
    if (typeof keys === 'object') {
      const out = Object.assign({}, keys);
      Object.keys(keys).forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(this.data, key)) out[key] = this.data[key];
      });
      return out;
    }
    return {};
  }

  set(items) {
    const changes = {};
    Object.keys(items || {}).forEach((key) => {
      changes[key] = { oldValue: this.data[key], newValue: items[key] };
      this.data[key] = items[key];
    });
    this.persist();
    return changes;
  }
}

module.exports = { MorphYouStore };
