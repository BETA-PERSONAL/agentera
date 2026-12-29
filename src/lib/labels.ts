import type { Lang } from './entries';

export interface UiLabels {
	tried: string;
	triedDate: string;
	triedWith: string;
	triedCost: string;
	checked: string;
	sources: string;
	archive: string;
	related: string;
	otherLanguage: string;
	home: string;
}

/** The words the site says to the reader, in the language of the entry. */
export const UI: Record<Lang, UiLabels> = {
	zh: {
		tried: '我们试过',
		triedDate: '日期',
		triedWith: '工具',
		triedCost: '花费',
		checked: '最后确认',
		sources: '出处',
		archive: '存档',
		related: '相关条目',
		otherLanguage: 'English',
		home: '目录',
	},
	en: {
		tried: 'What we tried',
		triedDate: 'Date',
		triedWith: 'Tool',
		triedCost: 'Cost',
		checked: 'Last checked',
		sources: 'Sources',
		archive: 'Archive',
		related: 'Related entries',
		otherLanguage: '中文',
		home: 'Contents',
	},
};
