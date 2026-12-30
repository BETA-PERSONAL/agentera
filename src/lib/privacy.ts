import type { Lang } from './entries';

/**
 * The words of the privacy page, in the language of the page.
 *
 * The page says what the site collects. Everything it says is true whether
 * or not the site has a Google Analytics ID: the sentence about Google
 * Analytics is the only one that changes, and it changes to say that Google
 * Analytics is not in use.
 */
export interface PrivacyText {
	title: string;
	description: string;
	/** What the site counts. */
	collectHeading: string;
	/** Cloudflare Web Analytics counts visits, and writes no cookie. */
	cloudflare: string;
	/** Google Analytics, when the site has one: only after the permission. */
	googleOn: string;
	/** Google Analytics, when the site has none. */
	googleOff: string;
	/** The cookies the Google tag writes, and how the choice is kept. */
	noAccounts: string;
	choiceHeading: string;
	choiceStored: string;
	changeHeading: string;
	changeHow: string;
}

export const PRIVACY: Record<Lang, PrivacyText> = {
	zh: {
		title: '隐私说明',
		description: '本站收集什么，不收集什么，以及你怎么改你的选择。',
		collectHeading: '我们收集什么',
		cloudflare:
			'Cloudflare Web Analytics 只数访问次数，用的是 cookie 以外的办法，不写 cookie。它记的是页面被打开了几次，不记你是谁。',
		googleOn:
			'Google Analytics 只有在你允许之后才会加载。允许之前，本站不会向 Google 发任何一个请求。允许之后，Google 会写 cookie，用来记住这是同一台设备上的同一次访问。这些 cookie 叫 _ga，以及以 _ga_ 开头的那些。',
		googleOff: '本站现在没有使用 Google Analytics。',
		noAccounts:
			'本站不设账号，不收邮箱，也没有任何表单——你读到的每一页都不需要填任何东西。',
		choiceHeading: '你的选择',
		choiceStored:
			'你的选择只存在你这台设备的浏览器的 localStorage 里，不上传，也不到别的设备上去。',
		changeHeading: '在哪里改',
		changeHow:
			'本页下面有一个控件，显示你现在的选择，也能改。改过以后，从下一页起就按新的选择走。撤回允许还会把 Google 写下的 cookie 删掉。',
	},
	en: {
		title: 'Privacy',
		description: 'What this site collects, what it does not, and how to change your choice.',
		collectHeading: 'What we collect',
		cloudflare:
			'Cloudflare Web Analytics counts visits without cookies. It records how many times a page was opened, not who you are.',
		googleOn:
			'Google Analytics is loaded only after you allow it. Until then, the site sends no request to Google at all. Once allowed, Google sets cookies so that it can recognise the same visit from the same device. The cookies are named _ga, and the ones whose name starts with _ga_.',
		googleOff: 'This site does not use Google Analytics.',
		noAccounts:
			'There are no accounts, no email address and no forms — nothing on this site asks you to fill anything in.',
		choiceHeading: 'Your choice',
		choiceStored:
			'Your choice is kept in the localStorage of the browser on this device. It is not uploaded, and it does not follow you to another device.',
		changeHeading: 'Where to change it',
		changeHow:
			'The control below shows the choice you made now, and lets you change it. From the next page load on, the new choice is the one that counts. Withdrawing also deletes the cookies Google wrote.',
	},
};
