const HOME_URL = 'https://www.youtube.com/';
const SIGN_IN_URL = 'https://accounts.google.com/ServiceLogin?service=youtube&continue=' + encodeURIComponent(HOME_URL);

const ALLOWED_HOSTS = [
  'youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'googlevideo.com',
  'ytimg.com',
  'ggpht.com',
  'google.com',
  'googleusercontent.com',
  'gstatic.com',
  'googleapis.com',
  'google.co',
  'youtube.googleapis.com'
];

function hostnameOf(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch (err) {
    return '';
  }
}

function hostAllowed(hostname) {
  const host = String(hostname || '').toLowerCase();
  if (!host) return false;
  return ALLOWED_HOSTS.some(function (allowed) {
    return host === allowed || host.endsWith('.' + allowed);
  });
}

function isYouTubeUrl(url) {
  const host = hostnameOf(url);
  return host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be';
}

function isGoogleAuthUrl(url) {
  const host = hostnameOf(url);
  return host === 'accounts.google.com' || host.endsWith('.google.com') && /accounts|signin|oauth/i.test(url);
}

function shouldInjectContent(url) {
  if (!isYouTubeUrl(url)) return false;
  try {
    const parsed = new URL(url);
    if (/accounts\.google\.com$/i.test(parsed.hostname)) return false;
    return true;
  } catch (err) {
    return false;
  }
}

function isSafeExternalUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch (err) {
    return false;
  }
}

function decideNavigation(url) {
  if (!url || url === 'about:blank') return 'allow';
  if (url.startsWith('https://') || url.startsWith('http://')) {
    return hostAllowed(hostnameOf(url)) ? 'allow' : 'external';
  }
  return 'deny';
}

function canUseStorage(url) {
  return isYouTubeUrl(url);
}

function decideWindowOpen(url) {
  const decision = decideNavigation(url);
  if (decision === 'allow' && isGoogleAuthUrl(url)) return 'auth-popup';
  if (decision === 'allow') return 'allow';
  return decision;
}

module.exports = {
  HOME_URL,
  SIGN_IN_URL,
  hostnameOf,
  hostAllowed,
  isYouTubeUrl,
  isGoogleAuthUrl,
  shouldInjectContent,
  decideNavigation,
  decideWindowOpen,
  isSafeExternalUrl,
  canUseStorage
};
