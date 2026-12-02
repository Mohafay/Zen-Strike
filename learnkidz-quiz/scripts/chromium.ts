// Browser settings for rendering. Both are opt-in through environment variables and
// only needed on restricted machines (e.g. a cloud container behind an HTTPS proxy):
//   REMOTION_BROWSER       path to an installed Chrome Headless Shell (skips the download)
//   REMOTION_CHROME_PROXY  proxy URL Chromium should use to fetch Google Fonts
export const browserExecutable = process.env.REMOTION_BROWSER ?? null;
export const chromiumOptions = process.env.REMOTION_CHROME_PROXY
  ? {flags: {'proxy-server': process.env.REMOTION_CHROME_PROXY, 'proxy-bypass-list': 'localhost;127.0.0.1'}}
  : {};
