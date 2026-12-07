/**
 * Catalog of the everyday keyboard shortcuts shown by Super+F1, without GNOME
 * imports so it can be tested in node. The extension reads the current value
 * of each key from gsettings when the window opens; missing schemas, missing
 * keys and empty values are left out.
 */

export type Translate = (text: string) => string;

const WM = 'org.gnome.desktop.wm.keybindings';
const SHELL = 'org.gnome.shell.keybindings';
const MUTTER = 'org.gnome.mutter.keybindings';
const MEDIA = 'org.gnome.settings-daemon.plugins.media-keys';
export const SHELIAK_SCHEMA = 'org.gnome.shell.extensions.sheliak';

export interface CatalogEntry {
    readonly label: string;
    readonly schema: string;
    readonly key: string;
    /** Lyra component that must be enabled for the shortcut to work. */
    readonly extension?: string;
    /** A numbered series: the keys are `key-1` to `key-<count>`, as switch-to-application-N. */
    readonly count?: number;
}

export interface CatalogGroup {
    readonly title: string;
    readonly entries: readonly CatalogEntry[];
}

export interface Shortcut {
    readonly label: string;
    readonly accelerators: readonly string[];
}

export interface ShortcutGroup {
    readonly title: string;
    readonly shortcuts: readonly Shortcut[];
}

export interface CustomShortcut {
    readonly name: string;
    readonly binding: string;
    /** Last part of the dconf path, as `lyra-terminal`. */
    readonly id?: string;
}

const entry = (label: string, schema: string, key: string, extension?: string): CatalogEntry =>
    ({label, schema, key, extension});
const series = (label: string, schema: string, key: string, count: number): CatalogEntry =>
    ({label, schema, key, count});

/**
 * Custom shortcuts the Lyra image creates (lyraos-desktop, dconf `local`),
 * by id: the name the image gives them and the translated label shown in
 * System. Renamed by the user, they stay under Custom with the user's name.
 */
function lyraCustom(_: Translate): Record<string, {name: string; label: string}> {
    return {
        'lyra-task-manager': {name: 'Vega Monitor', label: _('Open the task manager')},
        'lyra-terminal': {name: 'Terminal', label: _('Open the terminal')},
        'lyra-emoji': {name: 'Emoji', label: _('Pick an emoji')},
        'lyra-about': {name: 'About this computer', label: _('About this computer')},
        'lyra-accessibility': {name: 'Accessibility', label: _('Open the accessibility settings')},
    };
}

/** The groups and actions, translated with `_`. */
export function catalog(_: Translate): CatalogGroup[] {
    return [
        {title: _('System'), entries: [
            entry(_('Activities overview'), 'org.gnome.mutter', 'overlay-key'),
            entry(_('Show all apps'), SHELL, 'toggle-application-view'),
            entry(_('Show notifications'), SHELL, 'toggle-message-tray'),
            entry(_('Quick settings'), SHELL, 'toggle-quick-settings'),
            entry(_('Run a command'), WM, 'panel-run-dialog'),
            entry(_('Open the home folder'), MEDIA, 'home'),
            entry(_('Open Settings'), MEDIA, 'control-center'),
            entry(_('Open the web browser'), MEDIA, 'www'),
            entry(_('Open the calculator'), MEDIA, 'calculator'),
            series(_('Open the pinned app by its position'), SHELL, 'switch-to-application', 9),
            entry(_('Mute the microphone'), MEDIA, 'mic-mute'),
            entry(_('Switch keyboard layout'), WM, 'switch-input-source'),
            entry(_('Lock screen'), MEDIA, 'screensaver'),
            entry(_('Log out'), MEDIA, 'logout'),
        ]},
        {title: _('Windows'), entries: [
            entry(_('Switch apps'), WM, 'switch-applications'),
            entry(_('Switch windows'), WM, 'switch-windows'),
            entry(_('Switch windows of the same app'), WM, 'switch-group'),
            entry(_('Close window'), WM, 'close'),
            entry(_('Minimize window'), WM, 'minimize'),
            entry(_('Maximize window'), WM, 'maximize'),
            entry(_('Restore window'), WM, 'unmaximize'),
            entry(_('Toggle fullscreen'), WM, 'toggle-fullscreen'),
            entry(_('Snap window to the left'), MUTTER, 'toggle-tiled-left'),
            entry(_('Snap window to the right'), MUTTER, 'toggle-tiled-right'),
            // Lyra Encaixe: the image frees Super+arrows from Mutter for these.
            entry(_('Snap window to the left'), SHELIAK_SCHEMA, 'snap-left-shortcut', 'snap@lyraos.com.br'),
            entry(_('Snap window to the right'), SHELIAK_SCHEMA, 'snap-right-shortcut', 'snap@lyraos.com.br'),
            entry(_('Maximize or snap to a top quarter'), SHELIAK_SCHEMA, 'snap-up-shortcut',
                'snap@lyraos.com.br'),
            entry(_('Restore, minimize or snap to a bottom quarter'), SHELIAK_SCHEMA, 'snap-down-shortcut',
                'snap@lyraos.com.br'),
            entry(_('Show the snap layouts'), SHELIAK_SCHEMA, 'snap-layouts-shortcut', 'snap@lyraos.com.br'),
            entry(_('Move window to the left monitor'), WM, 'move-to-monitor-left'),
            entry(_('Move window to the right monitor'), WM, 'move-to-monitor-right'),
            entry(_('Switch the display mode'), MUTTER, 'switch-monitor'),
            entry(_('Show the desktop'), WM, 'show-desktop'),
            entry(_('Minimize the other windows'), SHELIAK_SCHEMA, 'minimize-other-windows-shortcut',
                'shortcuts@lyraos.com.br'),
        ]},
        {title: _('Workspaces'), entries: [
            entry(_('Go to the first workspace'), WM, 'switch-to-workspace-1'),
            entry(_('Go to the last workspace'), WM, 'switch-to-workspace-last'),
            entry(_('Go to the workspace on the left'), WM, 'switch-to-workspace-left'),
            entry(_('Go to the workspace on the right'), WM, 'switch-to-workspace-right'),
            entry(_('Move window to the workspace on the left'), WM, 'move-to-workspace-left'),
            entry(_('Move window to the workspace on the right'), WM, 'move-to-workspace-right'),
        ]},
        {title: _('Screenshots'), entries: [
            entry(_('Take a screenshot'), SHELL, 'show-screenshot-ui'),
            entry(_('Screenshot of the whole screen'), SHELL, 'screenshot'),
            entry(_('Screenshot of the window'), SHELL, 'screenshot-window'),
            entry(_('Record the screen'), SHELL, 'show-screen-recording-ui'),
        ]},
        {title: _('Accessibility'), entries: [
            entry(_('Screen reader'), MEDIA, 'screenreader'),
            entry(_('Magnifier'), MEDIA, 'magnifier'),
            entry(_('Zoom in'), MEDIA, 'magnifier-zoom-in'),
            entry(_('Zoom out'), MEDIA, 'magnifier-zoom-out'),
        ]},
        {title: 'Lyra', entries: [
            entry(_('Clipboard history'), SHELIAK_SCHEMA, 'clipboard-history-shortcut',
                'clipboard@lyraos.com.br'),
            entry(_('Keyboard shortcuts'), SHELIAK_SCHEMA, 'shortcuts-overlay-shortcut',
                'shortcuts@lyraos.com.br'),
            entry(_('Copy text from the screen'), SHELIAK_SCHEMA, 'text-extractor-shortcut',
                'shortcuts@lyraos.com.br'),
        ]},
    ];
}

const MODIFIERS: Record<string, string> = {
    control: 'Ctrl', ctrl: 'Ctrl', primary: 'Ctrl',
    alt: 'Alt', mod1: 'Alt',
    shift: 'Shift',
    super: 'Super', mod4: 'Super', meta: 'Super', hyper: 'Super',
};
const MODIFIER_ORDER = ['Ctrl', 'Alt', 'Shift', 'Super'];

const KEYS: Record<string, string> = {
    Left: '←', Right: '→', Up: '↑', Down: '↓',
    Page_Up: 'Page Up', Page_Down: 'Page Down', Print: 'PrtSc',
    Escape: 'Esc', Delete: 'Del', Return: 'Enter', space: 'Space',
    Super_L: 'Super', Super_R: 'Super', Alt_L: 'Alt', Alt_R: 'Alt',
    Control_L: 'Ctrl', Control_R: 'Ctrl', Shift_L: 'Shift', Shift_R: 'Shift',
    BackSpace: 'Backspace', Home: 'Home', End: 'End', Insert: 'Insert',
    period: '.', comma: ',', semicolon: ';',
};

/**
 * GTK accelerator to readable text: `<Super><Shift>s` → `Super + Shift + S`.
 * Returns null for an empty or disabled accelerator and for media keys.
 */
export function formatAccelerator(accelerator: string, _: Translate): string | null {
    const text = accelerator.trim();
    if (!text || text === 'disabled') return null;
    const modifiers = new Set<string>();
    const key = text.replace(/<([^>]+)>/g, (_match, name: string) => {
        const modifier = MODIFIERS[name.toLowerCase()];
        if (modifier) modifiers.add(modifier);
        return '';
    }).trim();
    // Media keys (XF86*) exist only on some keyboards and have no printed name.
    if (!key || key.startsWith('XF86')) return null;
    let keyName: string;
    if (key === 'Above_Tab') keyName = _('Key above Tab');
    else if (KEYS[key]) keyName = KEYS[key];
    else if (key.length === 1) keyName = key.toUpperCase();
    else keyName = key.replace(/_/g, ' ');
    const parts = MODIFIER_ORDER.filter(modifier => modifiers.has(modifier));
    if (!parts.includes(keyName)) parts.push(keyName);
    return parts.join(' + ');
}

/**
 * Current shortcuts: `read` returns the accelerators of an entry, or null when
 * its schema, key or Lyra component is not available. Actions without any
 * accelerator and empty groups are left out.
 */
export function collect(groups: readonly CatalogGroup[], read: (entry: CatalogEntry) => readonly string[] | null,
    custom: readonly CustomShortcut[], _: Translate): ShortcutGroup[] {
    const readable = (values: readonly string[]): (string | null)[] =>
        values.map(value => formatAccelerator(value, _));
    const shortcut = (label: string, values: readonly (string | null)[]): Shortcut | null => {
        const accelerators = [...new Set(values.filter((value): value is string => value !== null))];
        return accelerators.length ? {label, accelerators} : null;
    };
    const values = (item: CatalogEntry): (string | null)[] => {
        if (!item.count) return readable(read(item) ?? []);
        const keys = Array.from({length: item.count}, (_unused, index) => `${item.key}-${index + 1}`);
        return seriesText(keys.map(key => readable(read({...item, key}) ?? [])
            .find(value => value !== null) ?? null));
    };
    const known = lyraCustom(_);
    const lyra = custom.filter(item => item.id && known[item.id]?.name === item.name.trim());
    const result: ShortcutGroup[] = [];
    for (const group of groups) {
        const shortcuts = group.entries.map(item => shortcut(item.label, values(item)))
            .filter((item): item is Shortcut => item !== null);
        // The Lyra custom shortcuts are system actions, shown with a translated label.
        if (group === groups[0])
            shortcuts.push(...lyra.map(item => shortcut(known[item.id!].label, readable([item.binding])))
                .filter((item): item is Shortcut => item !== null));
        if (shortcuts.length) result.push({title: group.title, shortcuts});
    }
    const customShortcuts = custom.filter(item => !lyra.includes(item))
        .map(item => shortcut(item.name.trim() || _('Unnamed shortcut'), readable([item.binding])))
        .filter((item): item is Shortcut => item !== null);
    if (customShortcuts.length) result.push({title: _('Custom'), shortcuts: customShortcuts});
    return result;
}

/**
 * A numbered series as one line, `Super + 1…9`, when every key follows the
 * same pattern; otherwise each value.
 */
function seriesText(values: readonly (string | null)[]): (string | null)[] {
    const prefix = values[0]?.endsWith('1') ? values[0].slice(0, -1) : null;
    if (prefix !== null && values.every((value, index) => value === `${prefix}${index + 1}`))
        return [`${prefix}1…${values.length}`];
    return [...values];
}

const normalize = (text: string): string =>
    text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Search by action or by key, ignoring case and accents. */
export function filterGroups(groups: readonly ShortcutGroup[], query: string): ShortcutGroup[] {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    if (!words.length) return [...groups];
    return groups.map(group => ({
        title: group.title,
        shortcuts: group.shortcuts.filter(item => {
            const text = normalize([group.title, item.label, ...item.accelerators].join(' '));
            return words.every(word => text.includes(word));
        }),
    })).filter(group => group.shortcuts.length);
}
