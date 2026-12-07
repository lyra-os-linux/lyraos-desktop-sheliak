import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {LyraExtension} from '../core/extension.js';
import {Direction, Snap} from '../snap/layout.js';
import {SnapAssist} from '../snap/assist.js';
import {DragSnap} from '../snap/drag.js';
import {LayoutsPopup} from '../snap/layoutsPopup.js';
import {Snapper} from '../snap/snapper.js';
import {zoneOfSnap} from '../snap/zones.js';

const SCHEMA = 'org.gnome.shell.extensions.sheliak';
const LAYOUTS_KEY = 'snap-layouts-shortcut';
const KEYS: Record<Direction, string> = {
    left: 'snap-left-shortcut', right: 'snap-right-shortcut',
    up: 'snap-up-shortcut', down: 'snap-down-shortcut',
};

/**
 * Lyra Encaixe: Win+arrows snap the focused window to halves and quarters,
 * a window dragged to a corner takes that quarter, and Win+Z shows the
 * Snap Layouts; after a snap, Snap Assist offers the other windows for the
 * free zones, as in Windows 11.
 * Independent of the desktop profiles.
 */
export default class LyraSnap extends LyraExtension {
    private _snapper: Snapper | null = null;
    private _drag: DragSnap | null = null;
    private _layouts: LayoutsPopup | null = null;
    private _assist: SnapAssist | null = null;

    /** For native tests and the keybindings. */
    press(direction: Direction): void {
        const result = this._snapper?.press(direction);
        // Snap Assist after Win+Left/Right puts a normal or maximized window in a half, as in Windows 11.
        if (result?.action.kind === 'snap' && (result.from === 'normal' || result.from === 'maximized'))
            this._assisted(result.window, result.action.snap);
    }
    get snapper(): Snapper | null { return this._snapper; }
    get drag(): DragSnap | null { return this._drag; }
    get layouts(): LayoutsPopup | null { return this._layouts; }
    get assist(): SnapAssist | null { return this._assist; }

    private _assisted(window: Meta.Window, snap: Snap): void {
        const {layout, zone} = zoneOfSnap(snap);
        this._assist?.start(window, layout, zone);
    }
    /** For native tests and the keybinding: Win+Z. */
    toggleLayouts(): void { this._layouts?.toggle(); }

    protected activate(): void {
        const settings = this.getSettings(SCHEMA);
        this._snapper = this.scope.own(new Snapper());
        this.scope.add(() => { this._snapper = null; });
        this._assist = this.scope.own(new SnapAssist(this._snapper, settings));
        this.scope.add(() => { this._assist = null; });
        this._drag = this.scope.own(new DragSnap(this._snapper, (window, snap) => this._assisted(window, snap)));
        this.scope.add(() => { this._drag = null; });
        this._layouts = this.scope.own(new LayoutsPopup(this._snapper,
            (window, layout, zone) => this._assist?.start(window, layout, zone)));
        this.scope.add(() => { this._layouts = null; });
        Main.wm.addKeybinding(LAYOUTS_KEY, settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            Shell.ActionMode.NORMAL, () => this.toggleLayouts());
        this.scope.add(() => Main.wm.removeKeybinding(LAYOUTS_KEY));
        for (const [direction, key] of Object.entries(KEYS) as [Direction, string][]) {
            Main.wm.addKeybinding(key, settings, Meta.KeyBindingFlags.NONE,
                Shell.ActionMode.NORMAL, () => this.press(direction));
            this.scope.add(() => Main.wm.removeKeybinding(key));
        }
    }
}
