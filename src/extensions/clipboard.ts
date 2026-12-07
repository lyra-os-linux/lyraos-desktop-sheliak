import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {LyraExtension} from '../core/extension.js';
import {ClipboardDialog} from '../clipboard/dialog.js';
import {ClipboardHistory} from '../clipboard/history.js';
import {ClipboardMonitor} from '../clipboard/monitor.js';

const SHORTCUT = 'clipboard-history-shortcut';

// GNOME disables extensions while the screen is locked. The history lives at
// module level so it survives a lock and unlock, as in Windows. It is still
// memory only and is cleared when the user turns the extension off.
const history = new ClipboardHistory();

export default class LyraClipboard extends LyraExtension {
    private _dialog: ClipboardDialog | null = null;

    /** For native tests and the keybinding: the shared history and the Win+V action. */
    get history(): ClipboardHistory { return history; }
    toggleHistory(): void { this._dialog?.toggle(); }

    protected activate(): void {
        const settings = this.getSettings('org.gnome.shell.extensions.sheliak');
        this.scope.add(() => {
            if (!Main.sessionMode.isLocked) history.reset();
        });
        this.scope.own(new ClipboardMonitor(history));
        this._dialog = this.scope.own(new ClipboardDialog(history));
        this.scope.add(() => { this._dialog = null; });
        Main.wm.addKeybinding(SHORTCUT, settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT,
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW, () => this.toggleHistory());
        this.scope.add(() => Main.wm.removeKeybinding(SHORTCUT));
    }
}
