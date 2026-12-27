(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.MorphYouHtml = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VOID_TAGS = {
    area: true, base: true, br: true, col: true, embed: true, hr: true,
    img: true, input: true, link: true, meta: true, source: true, track: true, wbr: true
  };
  const SVG_TAGS = {
    svg: true, path: true, rect: true, circle: true, g: true, line: true,
    polyline: true, polygon: true, ellipse: true
  };
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function decodeEntities(value) {
    return String(value || '')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');
  }

  function parseAttributes(source) {
    const attrs = [];
    const re = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
    let match;
    while ((match = re.exec(source))) {
      attrs.push({
        name: match[1],
        value: decodeEntities(match[2] != null ? match[2] : match[3] != null ? match[3] : match[4] != null ? match[4] : '')
      });
    }
    return attrs;
  }

  function createNode(doc, tag) {
    if (SVG_TAGS[tag]) return doc.createElementNS(SVG_NS, tag);
    return doc.createElement(tag);
  }

  function appendHtml(parent, html) {
    const doc = parent.ownerDocument || document;
    const source = String(html == null ? '' : html);
    const stack = [parent];
    const re = /<!--[\s\S]*?-->|<\/?([A-Za-z][\w:-]*)([^>]*)\/?>|[^<]+/g;
    let match;
    while ((match = re.exec(source))) {
      const token = match[0];
      const current = stack[stack.length - 1];
      if (token.slice(0, 4) === '<!--') continue;
      if (token.charAt(0) !== '<') {
        current.appendChild(doc.createTextNode(decodeEntities(token)));
        continue;
      }
      const tag = String(match[1] || '').toLowerCase();
      if (!tag || tag === 'script' || tag === 'style') continue;
      if (token.charAt(1) === '/') {
        if (stack.length > 1) stack.pop();
        continue;
      }
      const node = createNode(doc, tag);
      parseAttributes(match[2] || '').forEach(function (attr) {
        if (!attr.name || attr.name.indexOf('on') === 0) return;
        node.setAttribute(attr.name, attr.value);
      });
      current.appendChild(node);
      const selfClosing = /\/>$/.test(token) || VOID_TAGS[tag];
      if (!selfClosing) stack.push(node);
    }
    return parent;
  }

  function setHtml(element, html) {
    if (!element) return element;
    while (element.firstChild) element.removeChild(element.firstChild);
    return appendHtml(element, html);
  }

  return {
    setHtml: setHtml,
    appendHtml: appendHtml
  };
});
