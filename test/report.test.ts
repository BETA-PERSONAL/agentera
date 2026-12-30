import { describe, expect, it } from 'vitest';

import { MAX_QUOTE, quote, reportBody, reportUrl } from '../src/lib/report';

const PAGE = 'https://agentera.link/zh/context-window/';

describe('the quotation', () => {
	it('starts every line with the mark of a quotation', () => {
		expect(quote('第一行\n第二行')).toBe('> 第一行\n> 第二行');
	});

	it('keeps the characters that would break an address', () => {
		expect(quote('a & b # c ` d < e')).toBe('> a & b # c ` d < e');
	});

	it('cuts at 300 characters, and ends with an ellipsis', () => {
		expect(quote('字'.repeat(400))).toBe(`> ${'字'.repeat(MAX_QUOTE)}…`);
	});

	it('cuts at code points, so an emoji is never half', () => {
		// The emoji is the 300th code point. A cut at UTF-16 units would
		// leave half of it behind, and `encodeURIComponent` throws on a lone
		// surrogate: the button would open nothing.
		const cut = quote(`${'字'.repeat(299)}😀tail`);
		expect(cut).toBe(`> ${'字'.repeat(299)}😀…`);
		expect(() => encodeURIComponent(cut)).not.toThrow();
	});
});

describe('the body of the issue', () => {
	it('carries the address of the page and the text the reader selected', () => {
		expect(reportBody('zh', PAGE, '选中的那段话')).toBe(
			`页面: ${PAGE}\n\n引文:\n> 选中的那段话\n\n哪里不对:\n`,
		);
	});

	it('leaves the quotation out when the reader selected nothing', () => {
		expect(reportBody('zh', PAGE)).toBe(`页面: ${PAGE}\n\n哪里不对:\n`);
	});

	it('says it in the language of the page', () => {
		expect(reportBody('en', PAGE, 'a sentence')).toContain('Quotation:');
		expect(reportBody('en', PAGE, 'a sentence')).toContain('What is wrong:');
	});
});

describe('the address of the issue', () => {
	it('is an issue of the repository, with the address of the page in the title', () => {
		const url = new URL(reportUrl('zh', PAGE));
		expect(url.origin + url.pathname).toBe(
			'https://github.com/BETA-PERSONAL/agentera/issues/new',
		);
		expect(url.searchParams.get('title')).toBe(`报告错误: ${PAGE}`);
	});

	it('carries the quotation in the body', () => {
		const url = new URL(reportUrl('zh', PAGE, '第一行\n第二行'));
		expect(url.searchParams.get('body')).toContain('> 第一行\n> 第二行');
	});

	it('keeps the characters that would break an address', () => {
		const url = new URL(reportUrl('en', PAGE, 'a & b # c ` d < e'));
		expect(url.searchParams.get('body')).toContain('> a & b # c ` d < e');
		// A `#` in the text must not become the fragment of the address.
		expect(url.hash).toBe('');
	});

	it('cuts the quotation, so the address stays short', () => {
		const url = reportUrl('en', PAGE, '字'.repeat(4000));
		const body = new URL(url).searchParams.get('body') ?? '';
		// The quotation holds 300 code points and the mark of the cut.
		expect(body).toContain('字'.repeat(MAX_QUOTE));
		expect(body).not.toContain('字'.repeat(MAX_QUOTE + 1));
		expect(url.length).toBeLessThan(4000);
	});
});
