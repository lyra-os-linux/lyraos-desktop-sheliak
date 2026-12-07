/**
 * Win+Shift+T helpers without GNOME imports, so they can be tested in node:
 * which tesseract languages to use and how to clean what it reads.
 */

/** Tesseract language data for the locales the Lyra image ships. */
const TESSERACT: Record<string, string> = {pt: 'por', en: 'eng', es: 'spa'};

/**
 * Languages for `tesseract -l`: the user's language first, then English,
 * among those installed (`tesseract --list-langs`). Empty when none is.
 * `locales` comes from GLib.get_language_names(), e.g. ['pt_BR.UTF-8', 'pt_BR', 'pt', 'C'].
 */
export function chooseLanguages(installed: readonly string[], locales: readonly string[]): string {
    const available = new Set(installed.map(item => item.trim()).filter(Boolean));
    const wanted = [...locales.map(locale => TESSERACT[locale.split(/[_.@-]/)[0].toLowerCase()]), 'eng'];
    const chosen = [...new Set(wanted.filter((code): code is string => !!code && available.has(code)))];
    if (!chosen.length) {
        const fallback = [...available].find(code => code !== 'osd' && code !== 'equ');
        if (fallback) chosen.push(fallback);
    }
    return chosen.join('+');
}

/** `tesseract --list-langs` output: a header line, then one code per line. */
export function parseLanguages(output: string): string[] {
    return output.split('\n').slice(1).map(line => line.trim()).filter(Boolean);
}

/** Tesseract text ready for the clipboard: no form feed, trailing spaces or runs of blank lines. */
export function cleanText(raw: string): string {
    return raw.replace(/\f/g, '\n')
        .split('\n').map(line => line.replace(/\s+$/, '')).join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

export interface Area {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

/** The rectangle between two pointer positions, in whole pixels. */
export function areaBetween(startX: number, startY: number, endX: number, endY: number): Area {
    const x = Math.round(Math.min(startX, endX));
    const y = Math.round(Math.min(startY, endY));
    return {x, y, width: Math.round(Math.max(startX, endX)) - x, height: Math.round(Math.max(startY, endY)) - y};
}
