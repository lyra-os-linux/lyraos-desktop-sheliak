import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';
import {LyraExtension} from '../core/extension.js';
import {
    CatalogEntry, CustomShortcut, SHELIAK_SCHEMA, ShortcutGroup, catalog, collect,
} from '../shortcuts/catalog.js';
import {ShortcutsDialog} from '../shortcuts/dialog.js';
import {MinimizeOthers} from '../shortcuts/minimize.js';
import {TextExtractor} from '../shortcuts/ocr.js';
import {Area} from '../shortcuts/text.js';

const SHORTCUT = 'shortcuts-overlay-shortcut';
const MINIMIZE_OTHERS = 'minimize-other-windows-shortcut';
const TEXT_EXTRACTOR = 'text-extractor-shortcut';
const MEDIA_KEYS = 'org.gnome.settings-daemon.plugins.media-keys';
const CUSTOM_KEYBINDING = `${MEDIA_KEYS}.custom-keybinding`;
/** ExtensionState.ACTIVE in GNOME Shell 48. */
const ACTIVE = 1;

export default class LyraShortcuts extends LyraExtension {
    private _dialog: ShortcutsDialog | null = null;
    private _sheliak: Gio.Settings | null = null;
    private _minimizeOthers: MinimizeOthers | null = null;
    private _textExtractor: TextExtractor | null = null;

    /** For native tests and the keybinding: the Super+F1 action and what it shows. */
    toggleShortcuts(): void { this._dialog?.toggle(); }
    get isOpen(): boolean { return this._dialog?.isOpen ?? false; }
    /** For native tests and the keybinding: the Win+Home action. */
    minimizeOthers(): void { this._minimizeOthers?.toggle(); }
    /** For native tests and the keybinding: the Win+Shift+T action; `area` skips the selection. */
    copyTextFromScreen(area?: Area): Promise<string | null> {
        return this._textExtractor?.run(area) ?? Promise.resolve(null);
    }
    currentShortcuts(): ShortcutGroup[] {
        return collect(catalog(_), entry => this._read(entry), this._custom(), _);
    }

    protected activate(): void {
        const settings = this.getSettings(SHELIAK_SCHEMA);
        this._sheliak = settings;
        this.scope.add(() => { this._sheliak = null; });
        this._dialog = this.scope.own(new ShortcutsDialog(() => this.currentShortcuts()));
        this.scope.add(() => { this._dialog = null; });
        Main.wm.addKeybinding(SHORTCUT, settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW, () => this.toggleShortcuts());
        this.scope.add(() => Main.wm.removeKeybinding(SHORTCUT));

        this._minimizeOthers = this.scope.own(new MinimizeOthers());
        this.scope.add(() => { this._minimizeOthers = null; });
        Main.wm.addKeybinding(MINIMIZE_OTHERS, settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            Shell.ActionMode.NORMAL, () => this.minimizeOthers());
        this.scope.add(() => Main.wm.removeKeybinding(MINIMIZE_OTHERS));

        this._textExtractor = this.scope.own(new TextExtractor());
        this.scope.add(() => { this._textExtractor = null; });
        Main.wm.addKeybinding(TEXT_EXTRACTOR, settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            Shell.ActionMode.NORMAL, () => { void this.copyTextFromScreen(); });
        this.scope.add(() => Main.wm.removeKeybinding(TEXT_EXTRACTOR));
    }

    private _settings(schemaId: string, key: string): Gio.Settings | null {
        if (schemaId === SHELIAK_SCHEMA) return this._sheliak;
        const schema = Gio.SettingsSchemaSource.get_default()?.lookup(schemaId, true);
        if (!schema?.has_key(key)) return null;
        return new Gio.Settings({settings_schema: schema});
    }

    private _read(entry: CatalogEntry): string[] | null {
        if (entry.extension && Main.extensionManager.lookup(entry.extension)?.state !== ACTIVE) return null;
        const settings = this._settings(entry.schema, entry.key);
        if (!settings) return null;
        const value = settings.get_value(entry.key);
        const type = value.get_type_string();
        if (type === 's') return [value.get_string()[0]];
        if (type === 'as') return value.get_strv();
        return null;
    }

    private _custom(): CustomShortcut[] {
        const source = Gio.SettingsSchemaSource.get_default();
        const media = source?.lookup(MEDIA_KEYS, true);
        const custom = source?.lookup(CUSTOM_KEYBINDING, true);
        if (!media?.has_key('custom-keybindings') || !custom) return [];
        return new Gio.Settings({settings_schema: media}).get_strv('custom-keybindings').map(path => {
            const item = new Gio.Settings({settings_schema: custom, path});
            return {name: item.get_string('name'), binding: item.get_string('binding'),
                id: path.split('/').filter(Boolean).pop()};
        });
    }
}
