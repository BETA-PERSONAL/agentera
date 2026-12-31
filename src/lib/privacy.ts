import type { Lang } from './entries';

/**
 * The words of the privacy page, in the language of the page.
 *
 * The page says what the site collects. The sections about the choice — what
 * the reader chose, and where to change it — are only rendered when the site
 * has a Google Analytics ID, because a site without one has no choice to
 * make and no cookie to delete.
 */
export interface PrivacyText {
	title: string;
	description: string;
	/** What the site counts. */
	collectHeading: string;
	/**
	 * What Cloudflare Web Analytics records; it writes no cookie.
	 * https://developers.cloudflare.com/web-analytics/data-metrics/dimensions/
	 */
	cloudflare: string;
	/** Google Analytics, when the site has one: only after the permission. */
	googleOn: string;
	/** Google Analytics, when the site has none. */
	googleOff: string;
	/** No accounts and no forms; what a reader writes goes to GitHub. */
	noAccounts: string;
	/**
	 * What a vote keeps: the pick, the date and the time, and a hash that
	 * stands for the reader — never the address of the reader itself.
	 */
	votes: string;
	/**
	 * The language the reader picked: it is kept in the browser of the
	 * device, and it is always rendered, because the site asks for it even
	 * when it has no Google Analytics ID.
	 */
	languageChoice: string;
	choiceHeading: string;
	choiceStored: string;
	changeHeading: string;
	changeHow: string;
}

export const PRIVACY: Record<Lang, PrivacyText> = {
	zh: {
		title: '隐私说明',
		description: '本站收集什么，不收集什么。',
		collectHeading: '我们收集什么',
		cloudflare:
			'本站用 Cloudflare Web Analytics 统计访问，它不写 cookie。它记下打开的是哪一页、从哪个网站点进来、国家、浏览器、操作系统、设备类型和加载快慢，不记你是谁。',
		googleOn:
			'Google Analytics 只有在你允许之后才会加载。允许之前，本站不会向 Google 发任何一个请求。允许之后，Google 会写 cookie，用来认出同一个浏览器。这些 cookie 的名字是 _ga，或以 _ga_ 开头。',
		googleOff: '本站现在没有使用 Google Analytics。',
		noAccounts:
			'本站不设账号，不收邮箱，也没有表单。报告错误和投稿都在 GitHub 上进行，你在那里写的内容是公开的。',
		votes:
			'你给一条推荐投票时，站点记下这条推荐、投票的日期和时间，以及一个由这条推荐和你的网络地址算出的哈希值。地址本身从不记下，哈希值里带着这条推荐，所以同一个读者的两次投票彼此也看不出关系。超过三十天的投票会被删掉。',
		languageChoice:
			'你在换语言的链接上选过的语言记在这台设备的浏览器里，键名是 agentera:lang，不上传，也不到别的设备上去。下次打开首页时，站点就照着它把你送到那个语言；想换语言，点任何一个换语言的链接就行。',
		choiceHeading: '你的选择',
		choiceStored:
			'你的选择只存在你这台设备的浏览器的 localStorage 里，不上传，也不到别的设备上去。',
		changeHeading: '在哪里改',
		changeHow:
			'本页下面有一个控件，显示你现在的选择，也能改。改了马上生效。拒绝或撤回时，Google 写下的 cookie 也会一并删掉。',
	},
	en: {
		title: 'Privacy',
		description: 'What this site collects, and what it does not.',
		collectHeading: 'What we collect',
		cloudflare:
			'This site counts visits with Cloudflare Web Analytics, which sets no cookies. It records which page was opened, the site you came from, the country, the browser, the operating system, the type of device and how fast the page loaded. It does not record who you are.',
		googleOn:
			'Google Analytics is loaded only after you allow it. Until then, the site sends no request to Google at all. Once you allow it, Google sets cookies to recognise the same browser. Their names are _ga, or start with _ga_.',
		googleOff: 'This site does not use Google Analytics.',
		noAccounts:
			'There are no accounts and no forms, and the site does not ask for your email address. Mistakes are reported and entries are contributed on GitHub, where what you write is public.',
		votes:
			'When you vote for a pick, the site keeps the pick, the date and the time of the vote, and a hash made of that pick and your network address. The address itself is never kept, and the hash holds the pick, so the votes of one reader cannot be linked to each other either. A vote older than thirty days is deleted.',
		languageChoice:
			'The language you pick with a link that changes the language is kept in the browser on this device, under the key agentera:lang. It is not uploaded, and it does not follow you to another device. The next time you open the front page, the site sends you to that language; to change it, click any link that changes the language.',
		choiceHeading: 'Your choice',
		choiceStored:
			'Your choice is kept in the localStorage of the browser on this device. It is not uploaded, and it does not follow you to another device.',
		changeHeading: 'Where to change it',
		changeHow:
			'The control below shows your current choice and lets you change it. A change takes effect at once. Refusing or withdrawing also deletes the cookies Google set.',
	},
};
