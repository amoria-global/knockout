'use client';
import { useLanguage } from '../../providers/LanguageProvider';

/** One of the three languages of the site, as the key of a list of words. */
export function useL(): 'en' | 'fr' | 'es' { const l = useLanguage().locale.slice(0, 2); return l === 'fr' || l === 'es' ? l : 'en'; }
