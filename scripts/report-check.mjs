#!/usr/bin/env node
/**
 * The browser check of the button that reports the text the reader selected.
 *
 * The tests of the repository can only read a built site. This script drives
 * a real browser over the DevTools protocol and proves what a reader meets:
 *
 * - the button appears when the reader selects text inside the article, in
 *   both languages, on an entry, on the About page and on the privacy page;
 * - it stays away for a selection that starts or ends outside the article,
 *   and for a selection of white space only, and it goes away when the
 *   selection is cleared;
 * - the address it opens carries the address of the page and the selected
 *   text as a Markdown quotation — Chinese text, several lines, and the
 *   characters that would break an address;
 * - a selection over 300 characters is cut;
 * - the button is pressed with a pointer, with a finger and with the
 *   keyboard, and the text stays selected while the keyboard does it;
 * - the page asks for nothing and stores nothing before the click;
 * - at 320px and 390px the button covers no text, the page does not scroll
 *   sideways, and the button reads in light and in dark.
 *
 * The site is served on a loopback port under the name of the site
 * (`agentera.link`, mapped to 127.0.0.1 by Chrome), and the new tab is
 * caught before it opens, so nothing leaves the machine.
 *
 *     npm run report-check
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

/** The name of the site. Chrome maps it to the loopback address. */
const SITE = 'agentera.link';

/**
 * The helpers the check uses in the page: making a selection, reading the
 * button, and catching the tab the button opens.
 */
const HELPERS = `
	window.__opened = [];
	window.open = function (url) {
		window.__opened.push(url);
		return null;
	};
	window.__agentera = {
		/** Select the text between two text nodes of an element. */
		select(selector, fromNode, fromOffset, toNode, toOffset) {
			const element = document.querySelector(selector);
			if (!element) return null;
			const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
			const nodes = [];
			while (walker.nextNode()) nodes.push(walker.currentNode);
			const range = document.createRange();
			const from = nodes[fromNode];
			const to = nodes[toNode];
			range.setStart(from, Math.min(fromOffset, from.nodeValue.length));
			range.setEnd(to, Math.min(toOffset, to.nodeValue.length));
			const selection = window.getSelection();
			selection.removeAllRanges();
			selection.addRange(range);
			return selection.toString();
		},
		/** Select from the start of one element to the end of another. */
		between(selector, fromIndex, toIndex) {
			const elements = document.querySelectorAll(selector);
			if (elements.length === 0) return null;
			const from = elements[fromIndex];
			const to = elements[toIndex];
			const range = document.createRange();
			range.setStart(from, 0);
			range.setEnd(to, to.childNodes.length);
			const selection = window.getSelection();
			selection.removeAllRanges();
			selection.addRange(range);
			return selection.toString();
		},
		/** Select a single space, the text a reader can select and mean nothing. */
		space(selector) {
			const element = document.querySelector(selector);
			if (!element) return null;
			const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
			while (walker.nextNode()) {
				const node = walker.currentNode;
				const at = node.nodeValue.indexOf(' ');
				if (at === -1) continue;
				const range = document.createRange();
				range.setStart(node, at);
				range.setEnd(node, at + 1);
				const selection = window.getSelection();
				selection.removeAllRanges();
				selection.addRange(range);
				return selection.toString();
			}
			return null;
		},
		clear() {
			window.getSelection().removeAllRanges();
		},
		/** Whether the button is on the page. */
		shown() {
			const button = document.getElementById('report-selection');
			return button ? !button.hidden : null;
		},
		/** The text of the selection, as the browser still holds it. */
		selected() {
			const selection = window.getSelection();
			return selection ? selection.toString() : '';
		},
		/** The addresses the button opened. */
		opened() {
			return window.__opened.slice();
		},
	};
`;

/** The contrast of the button, as the browser paints it. */
const CONTRAST = `(() => {
	const button = document.getElementById('report-selection');
	const parse = (value) => value.match(/[\\d.]+/g).map(Number).slice(0, 3);
	const luminance = (rgb) => {
		const channels = rgb.map((channel) => {
			const s = channel / 255;
			return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
		});
		return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
	};
	const fg = luminance(parse(getComputedStyle(button).color));
	const bg = luminance(parse(getComputedStyle(button).backgroundColor));
	const lighter = Math.max(fg, bg);
	const darker = Math.min(fg, bg);
	return (lighter + 0.05) / (darker + 0.05);
})()`;

/** The button, the selection, and whether the page scrolls sideways. */
const GEOMETRY = `(() => {
	const button = document.getElementById('report-selection').getBoundingClientRect();
	const range = window.getSelection().getRangeAt(0).getBoundingClientRect();
	const doc = document.documentElement;
	const touches =
		button.left < range.right &&
		button.right > range.left &&
		button.top < range.bottom &&
		button.bottom > range.top;
	return {
		touches,
		wide: doc.scrollWidth > doc.clientWidth,
		button: { top: button.top, bottom: button.bottom, left: button.left, right: button.right },
		range: { top: range.top, bottom: range.bottom, left: range.left, right: range.right },
	};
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
	// The site, as it is published.
	const outDir = await mkdtemp(path.join(tmpdir(), 'agentera-report-dist-'));
	const cacheDir = await mkdtemp(path.join(tmpdir(), 'agentera-report-cache-'));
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
	// The helpers of the check, in every page.
	await send('Page.addScriptToEvaluateOnNewDocument', { source: HELPERS });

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

	const checks = [];
	const check = (name, ok, detail = '') => {
		checks.push({ name, ok, detail });
		console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
	};

	async function open(pathname) {
		const loaded = client.waitFor('Page.loadEventFired', sessionId);
		await send('Page.navigate', { url: `${origin}${pathname}` });
		await loaded;
		await new Promise((resolve) => setTimeout(resolve, 100));
	}

	async function evaluate(expression) {
		const result = await send('Runtime.evaluate', {
			expression,
			returnByValue: true,
			awaitPromise: true,
		});
		return result.result.value;
	}

	/** Make a selection in the page and wait for the page to notice it. */
	async function select(selector, fromNode, fromOffset, toNode, toOffset) {
		const text = await evaluate(
			`window.__agentera.select(${JSON.stringify(selector)}, ${fromNode}, ${fromOffset}, ${toNode}, ${toOffset})`,
		);
		await new Promise((resolve) => setTimeout(resolve, 100));
		return text;
	}

	/** The button on the page, and whether it shows. */
	const shown = () => evaluate('window.__agentera.shown()');

	/** The address the button opened, and the parts of it. */
	async function opened() {
		const list = await evaluate('window.__agentera.opened()');
		const address = list[list.length - 1];
		if (!address) return null;
		const url = new URL(address);
		return {
			address,
			title: url.searchParams.get('title'),
			body: url.searchParams.get('body') ?? '',
			hash: url.hash,
		};
	}

	/** Where the button is, in the page. */
	const buttonBox = () =>
		evaluate(`(() => {
			const rect = document.getElementById('report-selection').getBoundingClientRect();
			return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
		})()`);

	/** Press the button with a pointer. */
	async function pressPointer() {
		const box = await buttonBox();
		await send('Input.dispatchMouseEvent', {
			type: 'mousePressed',
			x: box.x,
			y: box.y,
			button: 'left',
			clickCount: 1,
		});
		await send('Input.dispatchMouseEvent', {
			type: 'mouseReleased',
			x: box.x,
			y: box.y,
			button: 'left',
			clickCount: 1,
		});
		await new Promise((resolve) => setTimeout(resolve, 200));
	}

	/** Tap the button with a finger. */
	async function tapTouch() {
		const box = await buttonBox();
		await send('Input.dispatchTouchEvent', {
			type: 'touchStart',
			touchPoints: [{ x: box.x, y: box.y, id: 1 }],
		});
		await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
		await new Promise((resolve) => setTimeout(resolve, 200));
	}

	/** Press the tab key until the wanted element has the focus. */
	async function tabTo(selector, presses = 60) {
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
		await new Promise((resolve) => setTimeout(resolve, 200));
	}

	/** What the browser keeps, so nothing is compared with nothing. */
	const storage = () =>
		evaluate(`JSON.stringify({
			local: Object.entries(window.localStorage),
			session: Object.entries(window.sessionStorage),
			cookie: document.cookie,
		})`);

	// 1. The button appears where the reader reads.
	for (const pathname of [
		'/zh/what-is-an-agent/',
		'/en/what-is-an-agent/',
		'/zh/about/',
		'/en/about/',
		'/zh/privacy/',
		'/en/privacy/',
	]) {
		await open(pathname);
		const chosen = await select('main', 0, 0, 0, 6);
		check(`the button appears on ${pathname}`, (await shown()) === true, `selected: ${chosen}`);
	}

	// 2. And it stays away when the selection is not in the article.
	await open('/zh/what-is-an-agent/');
	await select('footer', 0, 0, 0, 4);
	check('a selection outside the article shows no button', (await shown()) === false);
	await select('main', 0, 0, 0, 6);
	const outside = await select('main', 0, 0, 0, 6);
	await evaluate(
		`(() => {
			const element = document.querySelector('footer');
			const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
			const nodes = [];
			while (walker.nextNode()) nodes.push(walker.currentNode);
			const range = document.createRange();
			range.setStart(document.querySelector('main').firstChild, 0);
			range.setEnd(nodes[0], 4);
			const selection = window.getSelection();
			selection.removeAllRanges();
			selection.addRange(range);
		})()`,
	);
	await new Promise((resolve) => setTimeout(resolve, 100));
	check(
		'a selection that ends outside the article shows no button',
		(await shown()) === false,
		`selected: ${outside}`,
	);

	// 3. A selection of white space only shows no button either.
	await open('/zh/what-is-an-agent/');
	const space = await evaluate(`window.__agentera.space('main')`);
	await new Promise((resolve) => setTimeout(resolve, 100));
	check('a selection of white space shows no button', (await shown()) === false, `selected: ${space}`);

	// 4. And the button goes away when the selection goes.
	await open('/zh/what-is-an-agent/');
	await select('main', 0, 0, 0, 6);
	const before = await shown();
	await evaluate('window.__agentera.clear()');
	await new Promise((resolve) => setTimeout(resolve, 100));
	check('the button goes away with the selection', before === true && (await shown()) === false);

	// 5. The address the button opens.
	await open('/zh/what-is-an-agent/');
	await select('main article', 0, 0, 1, 12);
	await pressPointer();
	const issue = await opened();
	check('the button opens an issue', issue !== null, issue ? issue.address : 'nothing opened');
	check(
		'the title carries the address of the page',
		issue?.title === '报告错误: https://agentera.link/zh/what-is-an-agent/',
		issue?.title ?? '',
	);
	check(
		'the body carries the address of the page',
		(issue?.body ?? '').includes('页面: https://agentera.link/zh/what-is-an-agent/'),
	);
	check(
		'the body carries the selected text as a quotation',
		(issue?.body ?? '').includes('> '),
		(issue?.body ?? '').split('\n')[3] ?? '',
	);
	check(
		'the body asks what is wrong',
		(issue?.body ?? '').includes('哪里不对:'),
	);

	// 6. Several lines, and the characters that would break an address.
	await open('/zh/what-is-an-agent/');
	const several = await evaluate(`window.__agentera.between('main article p', 0, 1)`);
	await new Promise((resolve) => setTimeout(resolve, 100));
	check('the selection holds several lines', (several ?? '').includes('\n'), `${several}`);
	await pressPointer();
	const lines = await opened();
	check(
		'every line of the quotation starts with the mark',
		(lines?.body ?? '')
			.split('\n')
			.filter((line) => line.startsWith('> '))
			.length >= 2,
		lines?.body ?? '',
	);

	await open('/zh/what-is-an-agent/');
	const tricky = 'a & b # c ` d < e';
	await evaluate(
		`(() => { document.querySelector('main article p').textContent = ${JSON.stringify(tricky)}; })()`,
	);
	await select('main article p', 0, 0, 0, tricky.length);
	await pressPointer();
	const broken = await opened();
	check(
		'the characters that would break an address survive',
		(broken?.body ?? '').includes(`> ${tricky}`),
		broken?.body ?? '',
	);
	check('and the address has no fragment', broken?.hash === '', broken?.hash ?? '');

	// 7. A long selection is cut.
	await open('/zh/what-is-an-agent/');
	await evaluate(
		`(() => { document.querySelector('main article p').textContent = '字'.repeat(400); })()`,
	);
	await select('main article p', 0, 0, 0, 400);
	await pressPointer();
	const cut = await opened();
	const quotation = (cut?.body ?? '').split('\n')[3] ?? '';
	check('a long selection is cut at 300 characters', quotation.length === 303, `${quotation.length}`);
	check('and the cut ends with an ellipsis', quotation.endsWith('…'), quotation.slice(-4));

	// 8. The keyboard.
	await open('/zh/what-is-an-agent/');
	await select('main article', 0, 0, 0, 6);
	const reached = await tabTo('#report-selection');
	check('the keyboard reaches the button', reached === true);
	const still = await evaluate('window.__agentera.selected()');
	check('the text stays selected while the keyboard moves', still.length > 0, `${still}`);
	await pressEnter();
	const keyboard = await opened();
	check('the keyboard opens the issue', keyboard !== null, keyboard ? keyboard.address : 'nothing');
	check(
		'and the issue carries the selected text',
		(keyboard?.body ?? '').includes('> '),
	);

	// 9. The button stays between the press and the click, for a browser that
	// clears the selection when the reader presses it.
	await open('/zh/what-is-an-agent/');
	await select('main article', 0, 0, 0, 6);
	const box = await buttonBox();
	await send('Input.dispatchMouseEvent', {
		type: 'mousePressed',
		x: box.x,
		y: box.y,
		button: 'left',
		clickCount: 1,
	});
	await evaluate('window.__agentera.clear()');
	await new Promise((resolve) => setTimeout(resolve, 100));
	const stillThere = await shown();
	await send('Input.dispatchMouseEvent', {
		type: 'mouseReleased',
		x: box.x,
		y: box.y,
		button: 'left',
		clickCount: 1,
	});
	await new Promise((resolve) => setTimeout(resolve, 200));
	const cleared = await opened();
	check('the button stays while it is pressed', stillThere === true);
	check(
		'and the press still opens the issue',
		cleared !== null && (cleared.body ?? '').includes('> '),
		cleared ? cleared.address : 'nothing opened',
	);

	// 10. A finger.
	await send('Emulation.setDeviceMetricsOverride', {
		width: 390,
		height: 844,
		deviceScaleFactor: 3,
		mobile: true,
	});
	await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
	await open('/zh/what-is-an-agent/');
	await select('main article', 0, 0, 0, 6);
	await tapTouch();
	const touched = await opened();
	check('a tap opens the issue', touched !== null, touched ? touched.address : 'nothing opened');
	check(
		'and it carries the selected text',
		(touched?.body ?? '').includes('> '),
	);

	// 11. The page asks for nothing, and stores nothing, before the click.
	await send('Emulation.setTouchEmulationEnabled', { enabled: false });
	await send('Emulation.setDeviceMetricsOverride', {
		width: 1200,
		height: 900,
		deviceScaleFactor: 1,
		mobile: false,
	});
	await open('/zh/what-is-an-agent/');
	await new Promise((resolve) => setTimeout(resolve, 300));
	const stored = await storage();
	requests.length = 0;
	await select('main article', 0, 0, 0, 6);
	await new Promise((resolve) => setTimeout(resolve, 500));
	check(
		'the page asks for nothing while the reader selects',
		requests.length === 0,
		requests.join(', '),
	);
	check('and it stores nothing', (await storage()) === stored, await storage());

	// 12. The button, on a narrow phone.
	for (const width of [320, 390]) {
		await send('Emulation.setDeviceMetricsOverride', {
			width,
			height: 640,
			deviceScaleFactor: 1,
			mobile: false,
		});
		await open('/zh/what-is-an-agent/');
		await evaluate(
			`(() => { document.querySelector('main article p').scrollIntoView({ block: 'center' }); })()`,
		);
		await select('main article p', 0, 0, 0, 6);
		const geometry = await evaluate(GEOMETRY);
		check(
			`the button covers no text at ${width}px`,
			geometry.touches === false,
			`button ${JSON.stringify(geometry.button)}, text ${JSON.stringify(geometry.range)}`,
		);
		check(`the page does not scroll sideways at ${width}px`, geometry.wide === false);
	}

	// 13. The button reads in light and in dark.
	for (const theme of ['light', 'dark']) {
		await send('Emulation.setEmulatedMedia', {
			features: [{ name: 'prefers-color-scheme', value: theme }],
		});
		await open('/zh/what-is-an-agent/');
		const contrast = await evaluate(CONTRAST);
		check(
			`the button reads in ${theme}`,
			contrast >= 4.5,
			`contrast ${contrast.toFixed(2)}:1`,
		);
	}

	check('the page throws nothing', exceptions.length === 0, exceptions.join(', '));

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
