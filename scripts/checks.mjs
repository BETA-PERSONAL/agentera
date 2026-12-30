#!/usr/bin/env node
/**
 * The parts the browser checks of this repository share.
 *
 * `scripts/cdp.mjs` is the browser client; this is the rest: serving a built
 * site on a loopback port, pressing the keys of the keyboard, and the
 * contrast of the text of an element against the surface it sits on.
 */

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

/** Serve a built site on a loopback port. */
export async function serve(dir) {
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

/**
 * Press the tab key until the wanted element has the focus.
 *
 * `send` and `evaluate` are the two halves of the browser: the first sends
 * a key, the second reads the page.
 */
export async function tabTo(send, evaluate, selector, presses = 60) {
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
export async function pressEnter(send) {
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

/**
 * The contrast of the text of an element against the surface it sits on, as
 * the browser paints it. The expression runs in the page.
 */
export function contrastExpression(textSelector, surfaceSelector) {
	return `(() => {
	const text = document.querySelector(${JSON.stringify(textSelector)});
	const surface = document.querySelector(${JSON.stringify(surfaceSelector)});
	const parse = (value) => value.match(/[\\d.]+/g).map(Number).slice(0, 3);
	const luminance = (rgb) => {
		const channels = rgb.map((channel) => {
			const s = channel / 255;
			return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
		});
		return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
	};
	const fg = luminance(parse(getComputedStyle(text).color));
	const bg = luminance(parse(getComputedStyle(surface).backgroundColor));
	const lighter = Math.max(fg, bg);
	const darker = Math.min(fg, bg);
	return (lighter + 0.05) / (darker + 0.05);
})()`;
}
