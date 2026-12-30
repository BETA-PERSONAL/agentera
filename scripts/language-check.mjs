#!/usr/bin/env node
/**
 * The browser check of the language of the reader.
 *
 * The tests of the repository can only read a built site. This script drives
 * a real browser over the DevTools protocol and watches what the site does
 * with the language of the reader:
 *
 * - a browser that asks for Chinese lands on `/zh/`, and one that asks for
 *   English on `/en/`;
 * - a browser that asks for a language the site has, further down its list,
 *   lands on that one: `fr, en` goes to `/en/`;
 * - a browser that asks for neither stays on the front page, where both
 *   languages are on offer;
 * - the language the reader picks by hand, in the header of a language page
 *   or in the links of the front page, is kept, and the front page goes
 *   there from then on, whatever the browser asks for;
 * - a kept value that is neither `zh` nor `en` is no choice at all;
 * - a browser that cannot keep the choice still lands on the right language,
 *   and the page throws nothing;
 * - a browser with no JavaScript stays on the front page, where both
 *   languages are on offer.
 *
 * The languages of the browser are set by a script that runs before every
 * page of the browser: it reads them from the fragment of the address, so
 * that the check can ask for any list of languages it likes. One case reads
 * the language the browser really has. Every page is opened on a fresh page,
 * because a change of the fragment alone makes no new page, and the script
 * would not run again.
 *
 * The site is served on a loopback port under the name of the site
 * (`agentera.link`, mapped to 127.0.0.1 by Chrome), so nothing leaves the
 * machine.
 *
 *     npm run language-check
 */

import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { connect, findChrome, launch } from './cdp.mjs';
import { serve } from './checks.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASTRO_BIN = path.join(ROOT, 'node_modules', '.bin', 'astro');

/** The name of the site. Chrome maps it to the loopback address. */
const SITE = 'agentera.link';

/** Where the choice of the reader is kept. */
const KEY = 'agentera:lang';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The script that gives the browser the languages of the reader. It runs
 * before every page, and reads the list from the fragment of the address:
 * `/` with `#zh-CN,zh` is a browser that asks for Chinese first.
 */
const LANGUAGES = `(() => {
	const hash = location.hash.replace(/^#/, '');
	if (!hash) return;
	const tags = hash
		.split(',')
		.map((tag) => tag.trim())
		.filter(Boolean);
	if (tags.length === 0) return;
	Object.defineProperty(navigator, 'languages', {
		get: () => tags,
		configurable: true,
	});
	Object.defineProperty(navigator, 'language', {
		get: () => tags[0],
		configurable: true,
	});
})();`;

async function main() {
	const outDir = await mkdtemp(path.join(tmpdir(), 'agentera-lang-dist-'));
	const cacheDir = await mkdtemp(path.join(tmpdir(), 'agentera-lang-cache-'));
	execFileSync(ASTRO_BIN, ['build'], {
		cwd: ROOT,
		env: {
			...process.env,
			AGENTERA_OUT_DIR: outDir,
			AGENTERA_CACHE_DIR: cacheDir,
			AGENTERA_GA_MEASUREMENT_ID: '',
		},
		encoding: 'utf8',
		stdio: 'pipe',
	});
	console.log('built the site');

	const { server, port } = await serve(outDir);
	const origin = `http://${SITE}:${port}`;
	console.log(`serving it on ${origin}`);

	const { bin, version } = findChrome();
	// The browser is a Chinese browser: the check reads the language of a
	// browser that really has one, and not only of a list the check made up.
	process.env.LANG = 'zh_CN.UTF-8';
	process.env.LANGUAGE = 'zh_CN';
	process.env.LC_ALL = 'zh_CN.UTF-8';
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

	/** The errors the page threw. */
	const exceptions = [];
	client.on('Runtime.exceptionThrown', (message) => {
		exceptions.push(message.params.exceptionDetails.text);
	});

	// The languages of the browser, before every page.
	await send('Page.addScriptToEvaluateOnNewDocument', { source: LANGUAGES });

	async function evaluate(expression) {
		try {
			const result = await send('Runtime.evaluate', {
				expression,
				returnByValue: true,
				awaitPromise: true,
			});
			return result.result.value;
		} catch (error) {
			// The page is on its way somewhere; the answer comes later.
			return null;
		}
	}

	/** The path of the page the browser is on. */
	async function pathNow() {
		return await evaluate('window.location.pathname');
	}

	/** Wait until the browser is on the path, and say where it ended up. */
	async function waitForPath(expected, timeout = 5_000) {
		const deadline = Date.now() + timeout;
		let seen = null;
		while (Date.now() < deadline) {
			seen = await pathNow();
			if (seen === expected) return seen;
			await sleep(100);
		}
		return seen;
	}

	/** Open a page of the site, on a fresh page. */
	async function open(pathname) {
		// A fresh page every time: the script that gives the browser its
		// languages runs when a page is made, and a change of the fragment
		// alone makes none.
		await send('Page.navigate', { url: 'about:blank' });
		await sleep(300);
		await send('Page.navigate', { url: `${origin}${pathname}` });
		await sleep(300);
	}

	/** Forget everything the browser kept. */
	async function forget() {
		await send('Network.clearBrowserCookies');
		await send('Storage.clearDataForOrigin', {
			origin,
			storageTypes: 'local_storage,session_storage,indexeddb,cache_storage,service_workers',
		});
		exceptions.length = 0;
	}

	const checks = [];
	const check = (name, ok, detail = '') => {
		checks.push({ name, ok, detail });
		console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
	};

	// 1. The language the browser asks for.
	await forget();
	await open('/#zh-CN,zh');
	const inChinese = await waitForPath('/zh/');
	check('a browser that asks for Chinese lands on /zh/', inChinese === '/zh/', `path: ${inChinese}`);

	await forget();
	await open('/#en-US,en');
	const inEnglish = await waitForPath('/en/');
	check('a browser that asks for English lands on /en/', inEnglish === '/en/', `path: ${inEnglish}`);

	// 2. The language of the browser itself, not a list made up by the check.
	await forget();
	await open('/');
	const real = await waitForPath('/zh/');
	const asked = await evaluate('navigator.language');
	check(
		'the language of the browser itself sends the reader to /zh/',
		real === '/zh/' && String(asked).toLowerCase().startsWith('zh'),
		`path: ${real}, language: ${asked}`,
	);

	// 3. A list with a language the site has, further down.
	await forget();
	await open('/#fr-FR,en-US');
	const mixed = await waitForPath('/en/');
	check('a browser that asks for fr, en lands on /en/', mixed === '/en/', `path: ${mixed}`);

	// 4. A language the site has not.
	await forget();
	await open('/#fr-FR');
	const unknown = await waitForPath('/');
	const both = await evaluate(
		`(() => {
			const links = [...document.querySelectorAll('main a')].map((a) => a.getAttribute('href'));
			return links.includes('/zh/') && links.includes('/en/');
		})()`,
	);
	check('a browser that asks for neither stays on the front page', unknown === '/', `path: ${unknown}`);
	check('and both languages are on offer there', both === true);

	// 5. The choice the reader makes by hand, in the header of a language page.
	await forget();
	await open('/#zh-CN,zh');
	const onChinesePage = await waitForPath('/zh/');
	check(
		'the header link is clicked on the Chinese page',
		onChinesePage === '/zh/',
		`path: ${onChinesePage}`,
	);
	await evaluate(`document.querySelector('.site-switch a').click()`);
	await sleep(300);
	const kept = await evaluate(`window.localStorage.getItem('${KEY}')`);
	check('the language the reader clicks is kept', kept === 'en', `kept: ${kept}`);
	await open('/#zh-CN,zh');
	const remembered = await waitForPath('/en/');
	check(
		'the front page goes to the language the reader chose',
		remembered === '/en/',
		`path: ${remembered}`,
	);

	// 6. The choice the reader makes by hand, in the links of the front page.
	await forget();
	await open('/#fr-FR');
	const onFrontPage = await waitForPath('/');
	check(
		'the front page is there to click on',
		onFrontPage === '/',
		`path: ${onFrontPage}`,
	);
	await evaluate(`document.querySelector('main a[data-lang="en"]').click()`);
	await sleep(300);
	const keptOnFrontPage = await evaluate(`window.localStorage.getItem('${KEY}')`);
	check(
		'the language the reader clicks on the front page is kept',
		keptOnFrontPage === 'en',
		`kept: ${keptOnFrontPage}`,
	);
	// The browser asks for Chinese now: the choice of the reader is stronger.
	await open('/#zh-CN,zh');
	const frontPageRemembered = await waitForPath('/en/');
	check(
		'the front page goes to the language the reader chose there',
		frontPageRemembered === '/en/',
		`path: ${frontPageRemembered}`,
	);

	// 7. A kept value that is no language of the site.
	await forget();
	await open('/#zh-CN,zh');
	await evaluate(`window.localStorage.setItem('${KEY}', 'de')`);
	await open('/#zh-CN,zh');
	const ignored = await waitForPath('/zh/');
	check(
		'a kept value that is neither zh nor en is no choice',
		ignored === '/zh/',
		`path: ${ignored}`,
	);

	// 8. A browser that cannot keep the choice.
	await send('Page.addScriptToEvaluateOnNewDocument', {
		source: `Object.defineProperty(window, 'localStorage', {
			get() { throw new Error('localStorage is not available'); },
			configurable: true,
		});`,
	});
	await forget();
	await open('/#zh-CN,zh');
	const withoutStorage = await waitForPath('/zh/');
	check(
		'a browser that cannot keep the choice still lands on /zh/',
		withoutStorage === '/zh/',
		`path: ${withoutStorage}`,
	);
	check('and the page throws nothing', exceptions.length === 0, exceptions.join(', '));

	// 9. A browser with no JavaScript.
	await send('Emulation.setScriptExecutionDisabled', { value: true });
	await open('/#zh-CN,zh');
	const noScript = await waitForPath('/');
	check('a browser with no JavaScript stays on the front page', noScript === '/', `path: ${noScript}`);
	await send('Emulation.setScriptExecutionDisabled', { value: false });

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
