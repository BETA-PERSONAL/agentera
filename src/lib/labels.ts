import type { Lang } from './entries';

export interface UiLabels {
	improveText: string;
	checked: string;
	sources: string;
	sourceCount: (count: number) => string;
	archive: string;
	related: string;
	otherLanguage: string;
	/** The heading of the topics on the home page. */
	topics: string;
	/** The label of the topic of an entry. */
	topic: string;
	/** The heading of the pages a topic puts in front. */
	startHere: string;
	/** The heading of the other pages of a topic. */
	otherPages: string;
	/** The heading of the picks of a topic that are on no page. */
	loosePicks: string;
	/** The heading of the latest additions on the home page. */
	latest: string;
	/** The day something was added to the site. */
	added: string;
	/** The link to the next list page of a topic. */
	more: string;
	/** Which list page of a topic this is. */
	pageOf: (page: number) => string;
	/** The works an entry recommends. */
	picks: string;
	/** The number of picks, in the facts line. */
	pickCount: (count: number) => string;
	/** The heading of a note: our own interest in the work. */
	stake: string;
	/** The link to a translation of the work. */
	translation: string;
	/** How long the work takes to read. */
	minutes: (count: number) => string;
	/** The language the work itself is written in. */
	workLanguage: (language: string) => string;
	/** What the language home says before the entries: one or two sentences. */
	intro: string;
	/** The title of the language home, for the browser tab and search results. */
	homeTitle: string;
	about: string;
	rss: string;
	github: string;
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
		improveText: '改进这段（需要 GitHub 账号）',
		checked: '最后确认',
		sources: '出处',
		sourceCount: (count) => `${count} 个出处`,
		archive: '存档',
		related: '相关条目',
		otherLanguage: 'English',
		topics: '主题',
		topic: '主题',
		startHere: '从这里开始',
		otherPages: '其他页面',
		loosePicks: '还没有页面的推荐',
		latest: '最新加入',
		added: '加入日期',
		more: '更多',
		pageOf: (page) => `第 ${page} 页`,
		picks: '推荐',
		pickCount: (count) => `${count} 个推荐`,
		stake: '我们和它的关系',
		translation: '译本',
		minutes: (count) => `${count} 分钟`,
		workLanguage: (language) =>
			language === 'zh' ? '中文' : language === 'en' ? '英文' : language,
		intro:
			'给想用好 agent、想更懂 agent 的人的百科全书。每篇都有出处，每篇都注明最后核对的日期。',
		homeTitle: '说得明白的 AI 与 agent 百科',
		about: '关于本站',
		rss: 'RSS 订阅',
		github: 'GitHub 仓库',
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
		improveText: 'Improve this text (GitHub account required)',
		checked: 'Last checked',
		sources: 'Sources',
		sourceCount: (count) => `${count} ${count === 1 ? 'source' : 'sources'}`,
		archive: 'Archive',
		picks: 'Picks',
		pickCount: (count) => `${count} ${count === 1 ? 'pick' : 'picks'}`,
		stake: 'Our stake',
		translation: 'Translation',
		minutes: (count) => `${count} min`,
		workLanguage: (language) =>
			language === 'zh' ? 'Chinese' : language === 'en' ? 'English' : language,
		related: 'Related entries',
		otherLanguage: '中文',
		topics: 'Topics',
		topic: 'Topic',
		startHere: 'Start here',
		otherPages: 'Other pages',
		loosePicks: 'Picks on no page',
		latest: 'Latest additions',
		added: 'Added',
		more: 'More',
		pageOf: (page) => `Page ${page}`,
		intro:
			'An encyclopedia of AI and agents for people who want to use agents better or know them better. Every entry links to its source and shows the day it was last checked.',
		homeTitle: 'AI and agents, explained plainly',
		about: 'About',
		rss: 'RSS feed',
		github: 'GitHub repository',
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

/** The words of the vote, in the language of the page. */
export interface VoteLabels {
	/** The label of the button that votes for a pick. */
	vote: string;
	/** The number of votes of a pick. */
	voteCount: (count: number) => string;
	/** The heading of the list of the most liked picks on the home page. */
	mostLiked: string;
}

/**
 * The words of the vote.
 *
 * They are apart from the other words of the site, because the browser needs
 * only these ones: the page asks for no script file, and the reader gets no
 * more script than the vote needs.
 */
export const VOTE_LABELS: Record<Lang, VoteLabels> = {
	zh: {
		vote: '赞',
		voteCount: (count) => `${count} 票`,
		mostLiked: '最近最受欢迎',
	},
	en: {
		vote: 'Vote',
		voteCount: (count) => `${count} ${count === 1 ? 'vote' : 'votes'}`,
		mostLiked: 'Most liked lately',
	},
};
