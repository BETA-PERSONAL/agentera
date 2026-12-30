#!/usr/bin/env node
/**
 * The browser check of the Google Analytics consent.
 *
 * The tests of the repository can only read a built site. This script drives
 * a real browser over the DevTools protocol and watches what the site asks
 * for:
 *
 * - nothing goes to a Google host before the reader allows it;
 * - nothing goes to a Google host after a refusal, on that page or the next;
 * - after an "allow" the Google script *is* asked for — the positive control,
 *   without which "nothing was asked for" would also pass when the script is
 *   broken;
 * - a withdrawal sets the flag Google reads, deletes the `_ga` cookies, and
 *   stops the requests from the next page load;
 * - the question can be answered with the keyboard alone, does not cover the
 *   text at 320px, and reads in light and in dark;
 * - with `localStorage` unavailable the page still works, and Google
 *   Analytics stays off.
 *
 * The site is built with an ID that is not real, served on a loopback port
 * under the name of the site (`agentera.link`, mapped to 127.0.0.1 by
 * Chrome), and every Google host is blocked, so nothing leaves the machine.
 *
 *     npm run analytics-check
 */

import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { connect, findChrome, launch } from './cdp.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASTRO_BIN = path.join(ROOT, 'node_modules', '.bin', 'astro');

/** The ID the build carries. It is not a real one; Google never sees it. */
const GA_ID = 'G-TEST123456';
/** The name of the site. Chrome maps it to the loopback address. */
const SITE = 'agentera.link';

/** Every host the Google tag may talk to. */
const GOOGLE_HOSTS = [
	'*googletagmanager.com*',
	'*google-analytics.com*',
	'*analytics.google.com*',
	'*doubleclick.net*',
	'*google.com/ga*',
];

function isGoogle(url) {
	return /googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net|google\.com\/ga/.test(
		url,
	);
}

const CONTRAST = `(() => {
	const text = document.querySelector('.ga-question-text');
	const question = document.querySelector('.ga-question');
	const parse = (value) => value.match(/[\\d.]+/g).map(Number).slice(0, 3);
	const luminance = (rgb) => {
		const channels = rgb.map((channel) => {
			const s = channel / 255;
			return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
		});
		return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
	};
	const fg = luminance(parse(getComputedStyle(text).color));
	const bg = luminance(parse(getComputedStyle(question).backgroundColor));
	const lighter = Math.max(fg, bg);
	const darker = Math.min(fg, bg);
	return (lighter + 0.05) / (darker + 0.05);
})()`;

const COVER = `(() => {
	const question = document.querySelector('.ga-question').getBoundingClientRect();
	const blocks = [...document.querySelectorAll('main h1, main p, main li, header a, footer a')];
	let overlapping = 0;
	for (const block of blocks) {
		const rect = block.getBoundingClientRect();
		if (rect.width === 0 || rect.height === 0) continue;
		const touches =
			rect.top < question.bottom &&
			rect.bottom > question.top &&
			rect.left < question.right &&
			rect.right > question.left;
		if (touches) overlapping++;
	}
	const doc = document.documentElement;
	return { overlapping, wide: doc.scrollWidth > doc.clientWidth };
})()`;

/** Serve a built site on a loopback port. */
async function serve(dir) {
	const server = createServer(async (request, response) => {
		const url = new URL(request.url, 'http://localhost');
		let file = path.join(dir, decodeURIComponent(url.pathname));
		const info = await stat(file).catch(() => null);
		if (!info || info.isDirectory()) file = path.join(file, 'index.html');
		try {
			const body = await readFile(file);
			const type = file.endsWith('.html')
				? 'text/html; charset=utf-8'
				: file.endsWith('.css')
					? 'text/css; charset=utf-8'
					: file.endsWith('.js')
						? 'text/javascript; charset=utf-8'
						: file.endsWith('.xml')
							? 'application/xml'
							: file.endsWith('.svg')
								? 'image/svg+xml'
								: 'application/octet-stream';
			response.writeHead(200, { 'content-type': type });
			response.end(body);
		} catch (error) {
			response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
			response.end('not found');
		}
	});
	await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
	return { server, port: server.address().port };
}

async function main() {
	// The site, built with the ID.
	const outDir = await mkdtemp(path.join(tmpdir(), 'agentera-ga-dist-'));
	const cacheDir = await mkdtemp(path.join(tmpdir(), 'agentera-ga-cache-'));
	execFileSync(ASTRO_BIN, ['build'], {
		cwd: ROOT,
		env: {
			...process.env,
			AGENTERA_OUT_DIR: outDir,
			AGENTERA_CACHE_DIR: cacheDir,
			AGENTERA_GA_MEASUREMENT_ID: GA_ID,
		},
		encoding: 'utf8',
		stdio: 'pipe',
	});
	console.log(`built the site with ${GA_ID}`);

	const { server, port } = await serve(outDir);
	const origin = `http://${SITE}:${port}`;
	console.log(`serving it on ${origin}`);

	const { bin, version } = findChrome();
	const { chrome, endpoint, profile } = await launch(bin, [
		`--host-resolver-rules=MAP ${SITE} 127.0.0.1`,
	]);
	const client = await connect(endpoint);
	const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' });
	const { sessionId } = await client.send('Target.attachToTarget', { targetId, flatten: true });
	const send = (method, params) => client.send(method, params, sessionId);

	await send('Page.enable');
	await send('Runtime.enable');
	await send('Network.enable');
	await send('DOM.enable');
	// Nothing goes to Google, and nothing goes out of this machine.
	await send('Network.setBlockedURLs', { urls: GOOGLE_HOSTS });

	/** Every request the browser asked for. */
	const requests = [];
	client.on('Network.requestWillBeSent', (message) => {
		requests.push(message.params.request.url);
	});
	/** The errors the page threw. */
	const exceptions = [];
	client.on('Runtime.exceptionThrown', (message) => {
		exceptions.push(message.params.exceptionDetails.text);
	});

	const googleRequests = () => requests.filter(isGoogle);

	async function open(pathname) {
		const loaded = client.waitFor('Page.loadEventFired', sessionId);
		await send('Page.navigate', { url: `${origin}${pathname}` });
		await loaded;
	}

	async function evaluate(expression) {
		const result = await send('Runtime.evaluate', {
			expression,
			returnByValue: true,
			awaitPromise: true,
		});
		return result.result.value;
	}

	/** Wait for a request to a Google host, or give up. */
	async function waitForGoogleRequest(timeout = 5_000) {
		const deadline = Date.now() + timeout;
		while (Date.now() < deadline) {
			if (googleRequests().length > 0) return true;
			await new Promise((resolve) => setTimeout(resolve, 100));
		}
		return false;
	}

	/** Press the tab key until the wanted element has the focus. */
	async function tabTo(selector, presses = 12) {
		await evaluate('document.body.focus()');
		for (let i = 0; i < presses; i++) {
			await send('Input.dispatchKeyEvent', {
				type: 'rawKeyDown',
				key: 'Tab',
				code: 'Tab',
				windowsVirtualKeyCode: 9,
				nativeVirtualKeyCode: 9,
			});
			await send('Input.dispatchKeyEvent', {
				type: 'keyUp',
				key: 'Tab',
				code: 'Tab',
				windowsVirtualKeyCode: 9,
				nativeVirtualKeyCode: 9,
			});
			const focused = await evaluate(
				`document.activeElement ? document.activeElement.matches(${JSON.stringify(selector)}) : false`,
			);
			if (focused) return true;
		}
		return false;
	}

	/** Press enter on the element that has the focus. */
	async function pressEnter() {
		// `keyDown` with the text of the key: a raw key press moves the focus
		// but does not press a button.
		await send('Input.dispatchKeyEvent', {
			type: 'keyDown',
			key: 'Enter',
			code: 'Enter',
			windowsVirtualKeyCode: 13,
			nativeVirtualKeyCode: 13,
			text: '\r',
			unmodifiedText: '\r',
		});
		await send('Input.dispatchKeyEvent', {
			type: 'keyUp',
			key: 'Enter',
			code: 'Enter',
			windowsVirtualKeyCode: 13,
			nativeVirtualKeyCode: 13,
		});
	}

	/** Forget everything: the cookies and the choice. */
	async function forget() {
		await send('Network.clearBrowserCookies');
		await send('Storage.clearDataForOrigin', {
			origin,
			storageTypes: 'local_storage,session_storage,indexeddb,cache_storage,service_workers',
		});
		requests.length = 0;
		exceptions.length = 0;
	}

	/**
	 * Plant the cookies the Google tag would write: `_ga` and `_ga_<id>`,
	 * each of them twice — once for the host alone, and once for the domain.
	 * The domain one needs the leading dot, or Chrome makes it a host cookie
	 * as well and the two overwrite each other.
	 */
	async function plantCookies() {
		for (const name of ['_ga', '_ga_ABC123']) {
			await send('Network.setCookie', {
				name,
				value: 'GS1.1.1.1.1',
				domain: `.${SITE}`,
				path: '/',
			});
			await send('Network.setCookie', { name, value: 'GS1.1.1.1.1', url: `${origin}/` });
		}
	}

	/** The cookies of the site, each of them as `name@domain`. */
	async function cookies() {
		const found = await send('Network.getCookies', { urls: [`${origin}/`] });
		return found.cookies.map((cookie) => `${cookie.name}@${cookie.domain}`);
	}

	const checks = [];
	const check = (name, ok, detail = '') => {
		checks.push({ name, ok, detail });
		console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
	};

	// 1. Nothing goes to Google before the reader answers.
	await forget();
	await open('/zh/');
	await new Promise((resolve) => setTimeout(resolve, 300));
	check(
		'no Google request before the answer',
		googleRequests().length === 0,
		`${googleRequests().length} requests`,
	);
	const visible = await evaluate(
		`(() => { const q = document.getElementById('ga-question'); return !!q && !q.hidden; })()`,
	);
	check('the question is shown', visible === true);

	// 2. The question can be answered with the keyboard alone.
	const reached = await tabTo('.ga-question button[data-ga="allow"]');
	check('the answer can be reached with the keyboard', reached === true);
	await pressEnter();
	await new Promise((resolve) => setTimeout(resolve, 300));
	const stored = await evaluate(`window.localStorage.getItem('agentera:ga-consent')`);
	check('the answer is kept', stored === 'allow', `stored: ${stored}`);
	const asked = await waitForGoogleRequest();
	check(
		'after an allow the Google script is asked for',
		asked === true,
		`${googleRequests().length} requests`,
	);

	// 3. And on the next page too.
	requests.length = 0;
	await open('/zh/what-is-an-agent/');
	await waitForGoogleRequest();
	check(
		'and on the next page as well',
		googleRequests().length > 0,
		`${googleRequests().length} requests`,
	);

	// 4. The withdrawal: the flag, the cookies, and the next page.
	await plantCookies();
	const planted = await cookies();
	check(
		'the four Google cookies are there before the withdrawal',
		planted.length === 4 &&
			planted.includes(`_ga@${SITE}`) &&
			planted.includes(`_ga@.${SITE}`) &&
			planted.includes(`_ga_ABC123@${SITE}`) &&
			planted.includes(`_ga_ABC123@.${SITE}`),
		planted.join(', '),
	);
	await open('/zh/privacy/');
	const controlShown = await evaluate(
		`(() => { const c = document.getElementById('ga-control'); return !!c && !c.hidden; })()`,
	);
	check('the control is shown on the privacy page', controlShown === true);
	const said = await evaluate(
		`(() => { const c = document.getElementById('ga-choice'); return c ? c.textContent : ''; })()`,
	);
	check('the control says the choice', /allowed|允许/.test(said), said);
	await evaluate(`document.querySelector('[data-ga="withdraw"]').click()`);
	await new Promise((resolve) => setTimeout(resolve, 300));
	const flag = await evaluate(`window['ga-disable-${GA_ID}']`);
	check('the withdrawal sets the flag Google reads', flag === true, `flag: ${flag}`);
	const left = await cookies();
	check(
		'the withdrawal deletes the Google cookies',
		left.length === 0,
		left.join(', '),
	);
	requests.length = 0;
	await open('/zh/what-is-an-agent/');
	await new Promise((resolve) => setTimeout(resolve, 300));
	check(
		'no Google request after the withdrawal',
		googleRequests().length === 0,
		`${googleRequests().length} requests`,
	);

	// 4b. The Back button: the browser may restore the page from its cache,
	// without running the script again.
	await forget();
	await open('/zh/');
	await evaluate(`document.querySelector('[data-ga="allow"]').click()`);
	await new Promise((resolve) => setTimeout(resolve, 300));
	await evaluate(`window.__persisted = false;
		window.addEventListener('pageshow', function (event) { window.__persisted = event.persisted; });`);
	await open('/zh/privacy/');
	await evaluate(`document.querySelector('[data-ga="withdraw"]').click()`);
	await new Promise((resolve) => setTimeout(resolve, 300));
	requests.length = 0;
	await evaluate('history.back()');
	await new Promise((resolve) => setTimeout(resolve, 1000));
	const persisted = await evaluate('window.__persisted === true');
	const flagAfterBack = await evaluate(`window['ga-disable-${GA_ID}']`);
	check(
		'the browser restored the page from its cache',
		persisted === true,
		`persisted: ${persisted}`,
	);
	check(
		'the restored page stops Google Analytics',
		flagAfterBack === true,
		`flag: ${flagAfterBack}`,
	);
	const askedAfterBack = await evaluate(
		`(() => { const q = document.getElementById('ga-question'); return !!q && !q.hidden; })()`,
	);
	check('the restored page asks again', askedAfterBack === true);
	check(
		'and asks for no Google request',
		googleRequests().length === 0,
		`${googleRequests().length} requests`,
	);

	// 4c. A refusal on the privacy page is a withdrawal too.
	await forget();
	await open('/zh/');
	await evaluate(`document.querySelector('[data-ga="allow"]').click()`);
	await new Promise((resolve) => setTimeout(resolve, 300));
	await open('/zh/privacy/');
	await plantCookies();
	const plantedAgain = await cookies();
	check(
		'the four Google cookies are there again',
		plantedAgain.length === 4,
		plantedAgain.join(', '),
	);
	await evaluate(`document.querySelector('[data-ga="refuse"]').click()`);
	await new Promise((resolve) => setTimeout(resolve, 300));
	const flagAgain = await evaluate(`window['ga-disable-${GA_ID}']`);
	check(
		'the refusal on the privacy page sets the flag Google reads',
		flagAgain === true,
		`flag: ${flagAgain}`,
	);
	const leftAgain = await cookies();
	check(
		'the refusal on the privacy page deletes the Google cookies',
		leftAgain.length === 0,
		leftAgain.join(', '),
	);

	// 5. A refusal, and the page after it.
	await forget();
	await open('/zh/');
	await tabTo('.ga-question button[data-ga="refuse"]');
	await pressEnter();
	await new Promise((resolve) => setTimeout(resolve, 300));
	const refused = await evaluate(`window.localStorage.getItem('agentera:ga-consent')`);
	check('the refusal is kept', refused === 'refuse', `stored: ${refused}`);
	requests.length = 0;
	await open('/en/what-is-an-agent/');
	await new Promise((resolve) => setTimeout(resolve, 300));
	check(
		'no Google request after a refusal',
		googleRequests().length === 0,
		`${googleRequests().length} requests`,
	);

	// 6. The question does not cover the text, at 320px.
	await forget();
	await send('Emulation.setDeviceMetricsOverride', {
		width: 320,
		height: 800,
		deviceScaleFactor: 1,
		mobile: false,
	});
	await open('/zh/');
	const cover = await evaluate(COVER);
	check(
		'the question covers no text at 320px',
		cover.overlapping === 0,
		`${cover.overlapping} blocks touched`,
	);
	check('the page does not scroll sideways at 320px', cover.wide === false);

	// 7. The question reads in light and in dark.
	for (const theme of ['light', 'dark']) {
		await send('Emulation.setEmulatedMedia', {
			features: [{ name: 'prefers-color-scheme', value: theme }],
		});
		await open('/zh/');
		const contrast = await evaluate(CONTRAST);
		check(
			`the question reads in ${theme}`,
			contrast >= 4.5,
			`contrast ${contrast.toFixed(2)}:1`,
		);
	}
	await send('Emulation.setDeviceMetricsOverride', {
		width: 1200,
		height: 900,
		deviceScaleFactor: 1,
		mobile: false,
	});

	// 8. A browser that cannot keep the choice.
	await forget();
	await send('Page.addScriptToEvaluateOnNewDocument', {
		source: `Object.defineProperty(window, 'localStorage', {
			get() { throw new Error('localStorage is not available'); },
		});`,
	});
	await open('/zh/');
	await new Promise((resolve) => setTimeout(resolve, 300));
	const heading = await evaluate(`document.querySelector('main h1') ? document.querySelector('main h1').textContent : ''`);
	check('the page still works without localStorage', heading.length > 0, heading);
	check(
		'no Google request without localStorage',
		googleRequests().length === 0,
		`${googleRequests().length} requests`,
	);
	check(
		'and the page throws nothing',
		exceptions.length === 0,
		exceptions.join(', '),
	);
	await open('/zh/privacy/');
	const noStorage = await evaluate(
		`(() => { const c = document.getElementById('ga-choice'); return c ? c.textContent : ''; })()`,
	);
	check(
		'the control says the choice cannot be kept',
		noStorage.length > 0 && /cannot|不能/.test(noStorage),
		noStorage,
	);
	const actionsShown = await evaluate(
		`(() => {
			const actions = document.getElementById('ga-control-actions');
			return actions ? getComputedStyle(actions).display : 'none';
		})()`,
	);
	check(
		'the buttons are not rendered without localStorage',
		actionsShown === 'none',
		`display: ${actionsShown}`,
	);
	requests.length = 0;
	await evaluate(`document.querySelector('[data-ga="allow"]').click()`);
	await new Promise((resolve) => setTimeout(resolve, 300));
	check(
		'a forced allow asks for no Google script',
		googleRequests().length === 0,
		`${googleRequests().length} requests`,
	);
	const flagWithoutStorage = await evaluate(`window['ga-disable-${GA_ID}']`);
	check(
		'and the tag stays off',
		flagWithoutStorage === true,
		`flag: ${flagWithoutStorage}`,
	);

	// The report.
	client.close();
	const closed = new Promise((resolve) => chrome.on('exit', resolve));
	chrome.kill();
	await closed;
	await rm(outDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(
		() => {},
	);
	await rm(cacheDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(
		() => {},
	);
	await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(
		() => {},
	);
	server.close();

	console.log('');
	console.log(`Chrome: ${version}`);
	const failed = checks.filter((entry) => !entry.ok);
	console.log(`${checks.length - failed.length}/${checks.length} checks passed`);
	if (failed.length > 0) {
		for (const entry of failed) console.log(`  FAIL ${entry.name}`);
		process.exitCode = 1;
	}
}

await main();
