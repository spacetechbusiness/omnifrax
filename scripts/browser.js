// A real browser for the end-to-end tests and for making the pictures on the site. It uses a Chrome or Edge that is
// already on the computer (playwright-core downloads none), or the one named in OMNIFRAX_BROWSER.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PLACES = {
  win32: [`${process.env['PROGRAMFILES(X86)'] || 'C:/Program Files (x86)'}/Microsoft/Edge/Application/msedge.exe`, `${process.env.PROGRAMFILES || 'C:/Program Files'}/Microsoft/Edge/Application/msedge.exe`,
    `${process.env.PROGRAMFILES || 'C:/Program Files'}/Google/Chrome/Application/chrome.exe`, `${process.env['PROGRAMFILES(X86)'] || 'C:/Program Files (x86)'}/Google/Chrome/Application/chrome.exe`, `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`],
  darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Chromium.app/Contents/MacOS/Chromium'],
  linux: ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge', '/snap/bin/chromium'],
};

/** The path of a Chrome or Edge on this computer, or null. */
export function findBrowser() {
  if (process.env.OMNIFRAX_BROWSER) return existsSync(process.env.OMNIFRAX_BROWSER) ? process.env.OMNIFRAX_BROWSER : null;
  return (PLACES[process.platform] || PLACES.linux).find((p) => p && !p.startsWith('undefined') && existsSync(p)) || null;
}

/** Why the browser tests can't run here, or false when they can. */
export async function cannotRun() {
  try { await import('playwright-core'); } catch { return 'npm install first: playwright-core is a dev dependency'; }
  return findBrowser() ? false : 'no Chrome or Edge found: set OMNIFRAX_BROWSER to one';
}

export async function launch() {
  const { chromium } = await import('playwright-core');
  return chromium.launch({ executablePath: findBrowser(), headless: !process.env.HEADED, args: ['--no-first-run', '--disable-features=Translate,msEdgeSidebarV2'] });
}

/** The devices the tests and pictures use. Phones are emulated: Chrome's engine with the phone's screen, touch and name. */
export async function profiles() {
  const { devices } = await import('playwright-core');
  const phone = (d) => { const { defaultBrowserType, ...rest } = devices[d]; return rest; };
  return {
    desktop: { viewport: { width: 1280, height: 800 } },
    iphone: phone('iPhone 13'),
    android: phone('Pixel 7'),
    // A 600 by 600 display, the size of the display in Meta's glasses. A small square window counts as glasses.
    glasses: { viewport: { width: 600, height: 600 } },
    // A headset browser's name makes Omnifrax draw floating panels.
    headset: { viewport: { width: 1280, height: 720 }, hasTouch: true, userAgent: 'Mozilla/5.0 (X11; Linux x86_64; Quest 3) AppleWebKit/537.36 (KHTML, like Gecko) OculusBrowser/37.0 SamsungBrowser/4.0 Chrome/130.0.0.0 VR Safari/537.36' },
  };
}

/** Starts a program and waits for it to print its address. Gives { url, log, stop }. */
export async function serve(args, { cwd, env = process.env, ready = /http:\/\/localhost:\d+/, seconds = 15 } = {}) {
  const child = spawn(process.execPath, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = ''; child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
  for (let i = 0; i < seconds * 10 && !ready.test(log) && child.exitCode === null; i++) await new Promise((r) => setTimeout(r, 100));
  const url = /http:\/\/localhost:\d+/.exec(log)?.[0];
  if (!url || !ready.test(log)) { child.kill(); throw new Error(`It did not start:\n${log}`); }
  return { url, log: () => log, stop: () => new Promise((r) => { if (child.exitCode !== null) return r(); child.once('exit', r); child.kill(); }) };
}

/** The studio server from bin/omnifrax.js, serving docs/ on a free port. */
export const startStudio = () => serve([fileURLToPath(new URL('../bin/omnifrax.js', import.meta.url)), 'studio', '0']);
