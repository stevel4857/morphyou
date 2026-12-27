'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Navigation = require('./navigation');

describe('MorphYou desktop navigation', function () {
  it('keeps YouTube and Google sign-in inside the app', function () {
    assert.equal(Navigation.decideNavigation('https://www.youtube.com/'), 'allow');
    assert.equal(Navigation.decideNavigation('https://accounts.google.com/ServiceLogin'), 'allow');
    assert.equal(Navigation.decideWindowOpen('https://accounts.google.com/o/oauth2'), 'auth-popup');
    assert.equal(Navigation.shouldInjectContent('https://www.youtube.com/results?search_query=lofi'), true);
    assert.equal(Navigation.shouldInjectContent('https://accounts.google.com/ServiceLogin'), false);
  });

  it('sends unrelated sites to the system browser', function () {
    assert.equal(Navigation.decideNavigation('https://example.com/'), 'external');
    assert.equal(Navigation.decideNavigation('javascript:alert(1)'), 'deny');
    assert.equal(Navigation.decideNavigation('intent://scan/#Intent;end'), 'deny');
  });

  it('allows MorphYou storage only on YouTube pages', function () {
    assert.equal(Navigation.canUseStorage('https://www.youtube.com/watch?v=f8FHas1dmt8'), true);
    assert.equal(Navigation.canUseStorage('https://accounts.google.com/ServiceLogin'), false);
    assert.equal(Navigation.isSafeExternalUrl('https://example.com/'), true);
    assert.equal(Navigation.isSafeExternalUrl('intent://evil'), false);
  });
});
