#!/usr/bin/env node
/**
 * The screenshots of the site, and the measurements that go with them.
 *
 * Headless Chrome over the DevTools protocol — no extra dependency. It writes
 * a picture of the home page and of an entry, in both languages, at 390px and
 * at 1200px, in light and in dark, into `docs/screenshots/`.
 *
 * It also measures what a stylesheet cannot prove:
 *
 * - the longest line of every page, in the font the page asks for and in
 *   Arial, so a reader on another system knows what to expect;
 * - that no page scrolls sideways at 320px;
 * - which platform font the browser really used for the English title.
 *
 * It reads the built site in `dist/`, so build it first:
 *
 *     npm run build
 *     node scripts/screenshots.mjs
 */

import { existsSync } from 'node:fs';
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { connect, findChrome, launch } from './cdp.mjs';
import { serve } from './checks.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'docs', 'screenshots');

const LANGS = ['zh', 'en'];
const WIDTHS = [390, 1200];
/**
 * The height of the picture at each width: a phone screen, and the top of a
 * desktop screen. A picture of the whole page would be over 100 KB.
 */
const HEIGHTS = { 390: 844, 1200: 620 };
const THEMES = ['light', 'dark'];
/** The pages the pictures show. */
const SHOTS = [
	{ kind: 'home', page: (lang) => `${lang}/index.html` },
	{ kind: 'entry', page: (lang) => `${lang}/what-is-an-agent/index.html` },
];
/** The narrowest screen a phone has. */
const NARROW = 320;

/**
 * What the page measures, in the page itself.
 *
 * The longest line is counted on the lines the browser really drew: the line
 * boxes of every block, and then the characters that fall into them. The two
 * counts are kept apart, because the issue sets two different limits — about
 * 38 Chinese characters and about 70 Latin letters.
 */
const MEASURE = `(() => {
	const blocks = document.querySelectorAll(
		'p, li, h1, h2, h3, h4, dd, dt, blockquote, td, th, figcaption',
	);
	const cjk = /[\\u2e80-\\u9fff\\uf900-\\ufaff\\ufe30-\\ufe4f\\uff00-\\uffef]/;
	const report = { chinese: 0, latin: 0, characters: 0, worst: '', wide: false };
	for (const block of blocks) {
		const style = getComputedStyle(block);
		const fontSize = parseFloat(style.fontSize) || 16;
		let lineHeight = parseFloat(style.lineHeight);
		if (!Number.isFinite(lineHeight)) lineHeight = fontSize * 1.2;
		if (!style.lineHeight.endsWith('px')) lineHeight = lineHeight * fontSize;
		const left = block.getBoundingClientRect().left + parseFloat(style.paddingLeft);
		const range = document.createRange();
		range.selectNodeContents(block);
		const lines = [];
		for (const rect of range.getClientRects()) {
			// A box taller than one line is the box of a block, not a line.
			if (rect.height === 0 || rect.height > lineHeight * 1.6) continue;
			// A line starts at the left edge of the text; the box of an inline
			// element inside a line starts further right.
			if (Math.abs(rect.left - left) > 1) continue;
			const last = lines[lines.length - 1];
			if (last && Math.abs(last.top - rect.top) < 1) {
				last.bottom = Math.max(last.bottom, rect.bottom);
			} else {
				lines.push({ top: rect.top, bottom: rect.bottom, chinese: 0, latin: 0, characters: 0, text: '' });
			}
		}
		if (lines.length === 0) continue;
		const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
		let node;
		while ((node = walker.nextNode())) {
			const text = node.nodeValue;
			for (let i = 0; i < text.length; i++) {
				const one = document.createRange();
				one.setStart(node, i);
				one.setEnd(node, i + 1);
				const rect = one.getBoundingClientRect();
				if (rect.height === 0) continue;
				const middle = (rect.top + rect.bottom) / 2;
				const line = lines.find((candidate) => middle >= candidate.top && middle <= candidate.bottom);
				if (!line) continue;
				line.characters++;
				if (!/\\s/.test(text[i])) {
					if (cjk.test(text[i])) line.chinese++;
					else line.latin++;
				}
				line.text += text[i];
			}
		}
		for (const line of lines) {
			if (line.latin > report.latin) {
				report.latin = line.latin;
				report.worst = line.text.trim();
			}
			if (line.chinese > report.chinese) report.chinese = line.chinese;
			if (line.characters > report.characters) report.characters = line.characters;
		}
	}
	const documentElement = document.documentElement;
	report.wide = documentElement.scrollWidth > documentElement.clientWidth;
	report.scrollWidth = documentElement.scrollWidth;
	report.clientWidth = documentElement.clientWidth;
	return report;
})()`;

/** The same measurement, with every font forced to Arial. */
const MEASURE_ARIAL = `(() => {
	const style = document.createElement('style');
	style.textContent = '* { font-family: Arial !important; }';
	document.head.appendChild(style);
	return ${MEASURE};
})()`;

/**
 * The fonts the browser really used: the body of the page, and the code in
 * it. A stylesheet cannot promise that the code keeps its own font — the
 * language of the page can take it away — so the browser has to say.
 */
const FONTS = `(() => {
	const code = document.querySelector('code, pre');
	return {
		body: getComputedStyle(document.body).fontFamily,
		code: code ? getComputedStyle(code).fontFamily : null,
	};
})()`;

async function main() {
	if (!existsSync(DIST)) {
		throw new Error('no dist/ — build the site first: npm run build');
	}
	// The site is served, not opened as a file: a page that links its
	// stylesheet as a file of its own would show no styles at all from a
	// `file://` address. The other browser checks of this repository serve
	// the built site the same way.
	const { server, port } = await serve(DIST);
	const origin = `http://127.0.0.1:${port}`;
	const { bin, version } = findChrome();
	const { chrome, endpoint, profile } = await launch(bin);
	const client = await connect(endpoint);
	const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' });
	const { sessionId } = await client.send('Target.attachToTarget', { targetId, flatten: true });

	const send = (method, params) => client.send(method, params, sessionId);
	await send('Page.enable');
	await send('Runtime.enable');
	await send('DOM.enable');
	await send('CSS.enable');

	async function open(url, { width, height, theme }) {
		await send('Emulation.setDeviceMetricsOverride', {
			width,
			height,
			deviceScaleFactor: 1,
			mobile: false,
		});
		await send('Emulation.setEmulatedMedia', {
			features: [{ name: 'prefers-color-scheme', value: theme }],
		});
		const loaded = client.waitFor('Page.loadEventFired', sessionId);
		await send('Page.navigate', { url });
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

	async function shoot(file, width, height) {
		const shot = await send('Page.captureScreenshot', {
			format: 'png',
			captureBeyondViewport: false,
			clip: { x: 0, y: 0, width, height, scale: 1 },
		});
		const out = path.join(OUT, file);
		await writeFile(out, Buffer.from(shot.data, 'base64'));
		const { size: bytes } = await stat(out);
		return { file, bytes, width, height };
	}

	// Every page of the built site.
	const pages = [];
	async function walk(dir, prefix) {
		for (const item of await readdir(dir, { withFileTypes: true })) {
			if (item.isDirectory()) {
				await walk(path.join(dir, item.name), `${prefix}/${item.name}`);
			} else if (item.name === 'index.html') {
				pages.push({ name: prefix === '' ? '/' : `${prefix}/`, file: path.join(dir, item.name) });
			}
		}
	}
	await walk(DIST, '');

	// The pictures: what a reader sees when the page opens.
	await mkdir(OUT, { recursive: true });
	const shots = [];
	for (const shot of SHOTS) {
		for (const lang of LANGS) {
			for (const width of WIDTHS) {
				for (const theme of THEMES) {
					await open(`${origin}/${shot.page(lang)}`, {
						width,
						height: HEIGHTS[width],
						theme,
					});
					const file = `${shot.kind}-${lang}-${width}-${theme}.png`;
					shots.push(await shoot(file, width, HEIGHTS[width]));
				}
			}
		}
	}

	// The measurements.
	const lines = [];
	for (const page of pages) {
		await open(`${origin}${page.name}`, { width: NARROW, height: 900, theme: 'light' });
		const narrow = await evaluate(MEASURE);
		await open(`${origin}${page.name}`, { width: 1200, height: 900, theme: 'light' });
		const wide = await evaluate(MEASURE);
		// The fonts before the Arial measurement: that one puts a style into
		// the page, and the code would then read as Arial.
		const fonts = await evaluate(FONTS);
		const arial = await evaluate(MEASURE_ARIAL);
		lines.push({ page: page.name, narrow, wide, arial, fonts });
	}

	// Which platform font the browser really used for the English title.
	await open(`${origin}/en/what-is-an-agent/index.html`, {
		width: 1200,
		height: 900,
		theme: 'light',
	});
	const { root } = await send('DOM.getDocument', { depth: -1 });
	const { nodeId } = await send('DOM.querySelector', { nodeId: root.nodeId, selector: 'main h1' });
	const fonts = await send('CSS.getPlatformFontsForNode', { nodeId });

	client.close();
	const closed = new Promise((resolve) => chrome.on('exit', resolve));
	chrome.kill();
	await closed;

	// The report.
	console.log(`Chrome: ${version}`);
	console.log('');
	console.log('the pictures');
	for (const shot of shots) {
		console.log(
			`  ${shot.file.padEnd(28)} ${shot.width}x${shot.height} ${(shot.bytes / 1024).toFixed(0)} KB`,
		);
	}
	console.log('');
	console.log('the longest line: Chinese characters / Latin letters (all characters)');
	for (const line of lines) {
		console.log(
			`  ${line.page.padEnd(24)} ${String(line.wide.chinese).padStart(3)}/${String(line.wide.latin).padStart(3)}` +
				` (${String(line.wide.characters).padStart(3)})` +
				`   Arial ${String(line.arial.chinese).padStart(3)}/${String(line.arial.latin).padStart(3)}` +
				` (${String(line.arial.characters).padStart(3)})` +
				`   320px scrolls: ${line.narrow.wide ? 'YES' : 'no'}`,
		);
		console.log(`      ${line.wide.worst}`);
		if (line.fonts.code) {
			console.log(`      code in: ${line.fonts.code}`);
		}
	}
	console.log('');
	console.log('the platform font of the English title');
	for (const font of fonts.fonts) {
		console.log(`  ${font.familyName} (${font.glyphCount} glyphs)`);
	}

	const problems = [];
	for (const shot of shots) {
		if (shot.bytes > 100 * 1024) problems.push(`${shot.file} is over 100 KB`);
	}
	for (const line of lines) {
		if (line.narrow.wide) problems.push(`${line.page} scrolls sideways at ${NARROW}px`);
		// The limits of the issue: about 38 Chinese characters and about 70
		// Latin letters on a line, in the page's own font and in Arial.
		for (const [font, measured] of [
			['the page font', line.wide],
			['Arial', line.arial],
		]) {
			if (measured.chinese > 38) {
				problems.push(`${line.page} has a line of ${measured.chinese} Chinese characters (${font})`);
			}
			if (measured.latin > 70) {
				problems.push(`${line.page} has a line of ${measured.latin} Latin letters (${font})`);
			}
		}
		// The code keeps its own font: the language of the page must not
		// take it away.
		if (line.fonts.code && !/monospace/i.test(line.fonts.code)) {
			problems.push(`${line.page} renders its code in ${line.fonts.code}`);
		}
	}
	if (problems.length > 0) {
		console.log('');
		for (const problem of problems) console.log(`  PROBLEM: ${problem}`);
		process.exitCode = 1;
	}

	await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(
		() => {},
	);
	await new Promise((resolve) => server.close(resolve));
}

await main();
