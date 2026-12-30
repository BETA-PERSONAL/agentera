import type { Lang } from './entries';

export interface UiLabels {
	tried: string;
	triedDate: string;
	triedWith: string;
	triedCost: string;
	triedOn: string;
	checked: string;
	sources: string;
	sourceCount: (count: number) => string;
	archive: string;
	related: string;
	otherLanguage: string;
	/** What the language home says before the entries: one or two sentences. */
	intro: string;
	/** The title of the language home, for the browser tab and search results. */
	homeTitle: string;
	about: string;
	rss: string;
	github: string;
	reportMistake: string;
	license: string;
	footerNav: string;
	/** The link to the privacy page, in the footer and in the question. */
	privacy: string;
	/**
	 * The question the site asks once, before it may load Google Analytics.
	 * It is asked in the language of the page.
	 */
	gaQuestion: string;
	/** The two answers. They weigh the same: neither is the better one. */
	gaAllow: string;
	gaRefuse: string;
	/** What the control on the privacy page says. */
	gaCurrentChoice: string;
	gaChoiceNone: string;
	gaChoiceAllowed: string;
	gaChoiceRefused: string;
	gaWithdraw: string;
	/** What the control says when the browser cannot keep the choice. */
	gaNoStorage: string;
}

/** The words the site says to the reader, in the language of the entry. */
export const UI: Record<Lang, UiLabels> = {
	zh: {
		tried: '我们试过',
		triedDate: '日期',
		triedWith: '工具',
		triedCost: '花费',
		triedOn: '试过',
		checked: '最后确认',
		sources: '出处',
		sourceCount: (count) => `${count} 个出处`,
		archive: '存档',
		related: '相关条目',
		otherLanguage: 'English',
		intro:
			'给刚认识 AI 和 agent 的人的百科全书。写到的都亲手试过，每篇都有出处，每篇都注明最后核对的日期。',
		homeTitle: '给新手的 AI 与 agent 百科',
		about: '关于本站',
		rss: 'RSS 订阅',
		github: 'GitHub 仓库',
		reportMistake: '报告错误',
		license: '文字许可',
		footerNav: '页脚',
		privacy: '隐私说明',
		gaQuestion: '本站想用 Google Analytics 统计访问量。它会写 cookie，允许吗？',
		gaAllow: '允许',
		gaRefuse: '拒绝',
		gaCurrentChoice: '现在的选择：',
		gaChoiceNone: '还没有选择',
		gaChoiceAllowed: '已允许 Google Analytics',
		gaChoiceRefused: '已拒绝',
		gaWithdraw: '撤回允许',
		gaNoStorage: '这个浏览器不能保存你的选择，所以 Google Analytics 没有开启。',
	},
	en: {
		tried: 'What we tried',
		triedDate: 'Date',
		triedWith: 'Tool',
		triedCost: 'Cost',
		triedOn: 'Tried',
		checked: 'Last checked',
		sources: 'Sources',
		sourceCount: (count) => `${count} ${count === 1 ? 'source' : 'sources'}`,
		archive: 'Archive',
		related: 'Related entries',
		otherLanguage: '中文',
		intro:
			'An encyclopedia of AI and agents for people who are new to them. Every entry was tried first-hand, links to its source, and shows the day it was last checked.',
		homeTitle: 'AI and agents, explained for newcomers',
		about: 'About',
		rss: 'RSS feed',
		github: 'GitHub repository',
		reportMistake: 'Report a mistake',
		license: 'Text license',
		footerNav: 'Footer',
		privacy: 'Privacy',
		gaQuestion:
			'This site would like to use Google Analytics to count visits. It sets a cookie. Do you allow it?',
		gaAllow: 'Allow',
		gaRefuse: 'Refuse',
		gaCurrentChoice: 'Your choice now: ',
		gaChoiceNone: 'not chosen yet',
		gaChoiceAllowed: 'Google Analytics is allowed',
		gaChoiceRefused: 'refused',
		gaWithdraw: 'Withdraw',
		gaNoStorage:
			'This browser cannot keep your choice, so Google Analytics stays off.',
	},
};
