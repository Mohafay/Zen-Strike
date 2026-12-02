import {Config} from '@remotion/cli/config';

Config.setEntryPoint('src/index.ts');
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
Config.setOverwriteOutput(true);

// Opt-in settings for restricted machines (see scripts/chromium.ts).
if (process.env.REMOTION_BROWSER) Config.setBrowserExecutable(process.env.REMOTION_BROWSER);
if (process.env.REMOTION_CHROME_PROXY) {
  Config.setChromiumFlags({'proxy-server': process.env.REMOTION_CHROME_PROXY, 'proxy-bypass-list': 'localhost;127.0.0.1'});
}
