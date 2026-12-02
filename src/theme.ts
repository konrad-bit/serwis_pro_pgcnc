import { AppConfig } from './types';

export interface ColorScheme {
  primary: string;       // e.g. 'bg-blue-600 hover:bg-blue-700'
  primaryText: string;   // e.g. 'text-blue-600'
  primaryBg: string;     // e.g. 'bg-blue-50'
  primaryBorder: string; // e.g. 'border-blue-200'
  primaryRing: string;   // e.g. 'focus:ring-blue-500/20'
  accent: string;        // e.g. 'text-blue-700'
  badge: string;         // e.g. 'bg-blue-100 text-blue-800'
  gradientTo: string;    // e.g. 'from-blue-50 to-indigo-50'
  darkCard?: string;
}

export const colorPresets: Record<string, ColorScheme> = {
  blue: {
    primary: 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white',
    primaryText: 'text-blue-600',
    primaryBg: 'bg-blue-50',
    primaryBorder: 'border-blue-200',
    primaryRing: 'focus:ring-blue-500/20',
    accent: 'text-blue-700',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    gradientTo: 'from-blue-500/5 to-indigo-500/5'
  },
  emerald: {
    primary: 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white',
    primaryText: 'text-emerald-600',
    primaryBg: 'bg-emerald-50',
    primaryBorder: 'border-emerald-200',
    primaryRing: 'focus:ring-emerald-500/20',
    accent: 'text-emerald-700',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    gradientTo: 'from-emerald-500/5 to-teal-500/5'
  },
  indigo: {
    primary: 'bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white',
    primaryText: 'text-indigo-600',
    primaryBg: 'bg-indigo-50',
    primaryBorder: 'border-indigo-200',
    primaryRing: 'focus:ring-indigo-500/20',
    accent: 'text-indigo-700',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    gradientTo: 'from-indigo-500/5 to-violet-500/5'
  },
  violet: {
    primary: 'bg-violet-600 hover:bg-violet-700 active:bg-violet-800 text-white',
    primaryText: 'text-violet-600',
    primaryBg: 'bg-violet-50',
    primaryBorder: 'border-violet-200',
    primaryRing: 'focus:ring-violet-500/20',
    accent: 'text-violet-700',
    badge: 'bg-violet-50 text-violet-700 border-violet-200',
    gradientTo: 'from-violet-500/5 to-fuchsia-500/5'
  },
  amber: {
    primary: 'bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white',
    primaryText: 'text-amber-600',
    primaryBg: 'bg-amber-50',
    primaryBorder: 'border-amber-200',
    primaryRing: 'focus:ring-amber-500/20',
    accent: 'text-amber-700',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    gradientTo: 'from-amber-500/5 to-yellow-500/5'
  },
  rose: {
    primary: 'bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white',
    primaryText: 'text-rose-600',
    primaryBg: 'bg-rose-50',
    primaryBorder: 'border-rose-200',
    primaryRing: 'focus:ring-rose-500/20',
    accent: 'text-rose-700',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    gradientTo: 'from-rose-500/5 to-red-500/5'
  },
  'slate-dark': {
    primary: 'bg-slate-800 hover:bg-slate-900 active:bg-black text-white border border-slate-700',
    primaryText: 'text-slate-800',
    primaryBg: 'bg-slate-100',
    primaryBorder: 'border-slate-300',
    primaryRing: 'focus:ring-slate-500/20',
    accent: 'text-slate-900',
    badge: 'bg-slate-100 text-slate-800 border-slate-300',
    gradientTo: 'from-slate-700/5 to-slate-800/5'
  }
};

export function getTheme(config: AppConfig | undefined): ColorScheme {
  const color = config?.primaryColor || 'blue';
  return colorPresets[color] || colorPresets['blue'];
}

export function getThemeStyleClasses(config: AppConfig | undefined) {
  const style = config?.themeStyle || 'modern';
  switch (style) {
    case 'classic':
      return {
        card: 'bg-white border border-slate-200 rounded-lg shadow-sm',
        button: 'rounded-md font-medium tracking-wide',
        input: 'rounded-md border-slate-300 focus:ring-1',
        badge: 'rounded-md border'
      };
    case 'neo-brutalism':
      return {
        card: 'bg-white border-2 border-black rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]',
        button: 'rounded-none border-2 border-black font-black tracking-tight uppercase hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] transition-all',
        input: 'rounded-none border-2 border-black focus:ring-0 focus:border-black',
        badge: 'rounded-none border-2 border-black font-extrabold text-[10px]'
      };
    case 'slate-dark':
      return {
        card: 'bg-slate-900 border border-slate-800 rounded-xl shadow-xl text-slate-100',
        button: 'rounded-lg font-bold tracking-tight',
        input: 'rounded-lg border-slate-800 bg-slate-950 focus:ring-2 text-white',
        badge: 'rounded-full border border-slate-800 bg-slate-900 text-slate-300'
      };
    case 'modern':
    default:
      return {
        card: 'bg-white border border-slate-200 rounded-xl shadow-sm hover:shadow-md/5 transition-all duration-300',
        button: 'rounded-lg font-bold tracking-tight transition-all duration-200 active:scale-[0.98]',
        input: 'rounded-lg border-slate-200 bg-white focus:ring-2 focus:ring-offset-0 focus:outline-none focus:border-transparent transition-all',
        badge: 'rounded-full border'
      };
  }
}
