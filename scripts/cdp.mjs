#!/usr/bin/env node
/**
 * The Chrome DevTools client the browser checks of this repo use.
 *
 * Headless Chrome over the DevTools protocol — no extra dependency. It finds
 * a Chrome, starts it, and talks to it: one WebSocket, requests in, events
 * out.
 */

import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** The Chrome on this machine, and its version. */
export function findChrome() {
	const candidates = [
		process.env.CHROME_PATH,
		'google-chrome',
		'chromium',
		'chromium-browser',
		'/usr/bin/google-chrome',
		'/usr/bin/chromium',
	].filter(Boolean);
	for (const candidate of candidates) {
		const found = spawnSync(candidate, ['--version'], { encoding: 'utf8' });
		if (found.status === 0) {
			return { bin: candidate, version: found.stdout.trim() };
		}
	}
	throw new Error(
		'no Chrome found: set CHROME_PATH to a Chrome or Chromium binary, or install one',
	);
}

/** A small DevTools client: one WebSocket, requests in, events out. */
export async function connect(url) {
	const ws = new WebSocket(url);
	const pending = new Map();
	const waiters = new Map();
	const listeners = new Map();
	let nextId = 1;

	ws.addEventListener('message', (event) => {
		const message = JSON.parse(event.data);
		const waiting = message.id ? pending.get(message.id) : undefined;
		if (!waiting) {
			const set = waiters.get(message.method);
			if (set) for (const waiter of [...set]) waiter(message);
			const subscribed = listeners.get(message.method);
			if (subscribed) for (const listener of [...subscribed]) listener(message);
			return;
		}
		pending.delete(message.id);
		if (message.error) {
			waiting.reject(new Error(`${message.error.message}`));
		} else {
			waiting.resolve(message.result);
		}
	});

	await new Promise((resolve, reject) => {
		ws.addEventListener('open', resolve, { once: true });
		ws.addEventListener('error', () => reject(new Error('the browser closed the connection')), {
			once: true,
		});
	});

	return {
		send(method, params = {}, sessionId) {
			const id = nextId++;
			const message = { id, method, params };
			if (sessionId) message.sessionId = sessionId;
			ws.send(JSON.stringify(message));
			return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
		},
		waitFor(method, sessionId, timeout = 30_000) {
			return new Promise((resolve, reject) => {
				const timer = setTimeout(() => reject(new Error(`${method} timed out`)), timeout);
				const waiter = (message) => {
					if (message.sessionId !== sessionId) return;
					clearTimeout(timer);
					waiters.get(method)?.delete(waiter);
					resolve(message.params);
				};
				if (!waiters.has(method)) waiters.set(method, new Set());
				waiters.get(method).add(waiter);
			});
		},
		/** Listen to every event of a method; the returned function stops it. */
		on(method, listener) {
			if (!listeners.has(method)) listeners.set(method, new Set());
			listeners.get(method).add(listener);
			return () => listeners.get(method)?.delete(listener);
		},
		close() {
			ws.close();
		},
	};
}

/**
 * Launch Chrome and wait for it to say where its DevTools endpoint is.
 *
 * The extra arguments are the flags Chrome needs for this job: no sandbox in
 * a container, no first run, and the rules that send a name to a loopback
 * address.
 */
export async function launch(bin, extraArgs = []) {
	const profile = await mkdtemp(path.join(tmpdir(), 'agentera-chrome-'));
	const chrome = spawn(
		bin,
		[
			'--headless=new',
			'--remote-debugging-port=0',
			`--user-data-dir=${profile}`,
			'--no-sandbox',
			'--disable-gpu',
			'--disable-dev-shm-usage',
			'--hide-scrollbars',
			// Grey antialiasing instead of the subpixel one: the pictures then
			// hold far fewer colours, and a PNG of a text page stays small.
			'--disable-lcd-text',
			'--disable-font-subpixel-positioning',
			'--force-color-profile=srgb',
			'--no-first-run',
			'--no-default-browser-check',
			...extraArgs,
			'about:blank',
		],
		{ stdio: ['ignore', 'pipe', 'pipe'] },
	);

	// A script that throws or is stopped never reaches its own cleanup, and
	// Chrome does not end with its parent. A signal skips the exit handlers
	// unless it is turned into an exit.
	process.once('exit', () => chrome.kill());
	for (const [signal, code] of [['SIGHUP', 129], ['SIGINT', 130], ['SIGTERM', 143]]) {
		process.once(signal, () => process.exit(code));
	}

	const endpoint = await new Promise((resolve, reject) => {
		let buffer = '';
		chrome.stderr.on('data', (chunk) => {
			buffer += chunk.toString();
			const found = /DevTools listening on (ws:\/\/\S+)/.exec(buffer);
			if (found) resolve(found[1]);
		});
		chrome.on('exit', (code) => reject(new Error(`Chrome exited with ${code}`)));
		setTimeout(() => reject(new Error('Chrome did not report a DevTools endpoint')), 30_000);
	});

	return { chrome, endpoint, profile };
}
