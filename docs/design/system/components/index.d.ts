/** Helpers exposed as window.SuperpowerChat by components/bundle.js. Components themselves are CSS classes in components/bundle.css (prefix spc-). */
export type IconName =
  | 'home' | 'compass' | 'chart' | 'user' | 'send' | 'heart' | 'bell' | 'search' | 'plus' | 'chat'
  | 'sliders' | 'wallet' | 'bolt' | 'check' | 'x' | 'chevron' | 'back' | 'sun' | 'moon' | 'alert' | 'info' | 'users';

export interface Tier { tier: 1 | 2 | 3 | 4 | 5 | 6 | 7; min: number }

export declare function icon(name: IconName, size?: number): string;
/** Replaces the contents of every [data-icon] element with the matching 24px stroke icon. */
export declare function mountIcons(root?: ParentNode): void;
/** 50000 -> "Rp50.000" */
export declare function formatIDR(n: number): string;
/** 1500000 -> "Rp1,5jt", 25000 -> "Rp25rb" */
export declare function formatCompact(n: number): string;
export declare const tiers: Tier[];
/** Super Chat tier (1-7) for an amount in rupiah; 0 below the first tier. */
export declare function tierFor(amount: number): number;

declare global {
  interface Window {
    SuperpowerChat: {
      icon: typeof icon; mountIcons: typeof mountIcons; formatIDR: typeof formatIDR;
      formatCompact: typeof formatCompact; tiers: Tier[]; tierFor: typeof tierFor;
    };
  }
}
