import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as ModalDialog from 'resource:///org/gnome/shell/ui/modalDialog.js';
import {gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';
import {ClipboardEntry, ClipboardHistory, preview} from './history.js';

/** Delay between closing the dialog and Ctrl+V, so focus is back in the window. */
const PASTE_DELAY_MS = 80;

/** Win+V: list the history; choosing an entry copies it and pastes it. */
export class ClipboardDialog {
    private _dialog: ModalDialog.ModalDialog | null = null;
    private _list: St.BoxLayout | null = null;
    private _unsubscribe: (() => void) | null = null;
    private _pasteId = 0;
    private _keyboard: Clutter.VirtualInputDevice | null = null;

    constructor(private _history: ClipboardHistory) {}

    toggle(): void {
        if (this._dialog) this._close();
        else this._open();
    }

    private _open(): void {
        const dialog = new ModalDialog.ModalDialog({styleClass: 'lyra-clipboard-dialog', destroyOnClose: true});
        const header = new St.BoxLayout({style_class: 'lyra-clipboard-header'});
        header.add_child(new St.Label({text: _('Clipboard'), style_class: 'lyra-clipboard-title',
            x_expand: true, y_align: Clutter.ActorAlign.CENTER}));
        const clear = new St.Button({label: _('Clear all'), style_class: 'button lyra-clipboard-clear',
            can_focus: true});
        clear.connect('clicked', () => this._history.clearUnpinned());
        header.add_child(clear);
        dialog.contentLayout.add_child(header);

        const list = new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL,
            style_class: 'lyra-clipboard-list'});
        const scroll = new St.ScrollView({style_class: 'lyra-clipboard-scroll', x_expand: true, y_expand: true,
            hscrollbar_policy: St.PolicyType.NEVER, vscrollbar_policy: St.PolicyType.AUTOMATIC});
        scroll.set_child(list);
        dialog.contentLayout.add_child(scroll);
        dialog.addButton({label: _('Close'), action: () => this._close(), key: Clutter.KEY_Escape});

        dialog.connect('destroy', () => {
            this._unsubscribe?.();
            this._unsubscribe = null;
            this._dialog = null;
            this._list = null;
        });
        this._dialog = dialog;
        this._list = list;
        this._unsubscribe = this._history.subscribe(() => this._render());
        this._render();
        dialog.open();
    }

    private _render(): void {
        const list = this._list;
        if (!list) return;
        list.destroy_all_children();
        const entries = this._history.entries;
        if (!entries.length) {
            list.add_child(new St.Label({text: _('Nothing copied yet'), style_class: 'lyra-clipboard-empty',
                x_align: Clutter.ActorAlign.CENTER}));
            return;
        }
        for (const entry of entries) list.add_child(this._row(entry));
        (list.get_first_child() as St.BoxLayout | null)?.get_first_child()?.grab_key_focus();
    }

    private _row(entry: ClipboardEntry): St.BoxLayout {
        const row = new St.BoxLayout({style_class: 'lyra-clipboard-row'});
        const item = new St.Button({style_class: 'lyra-clipboard-item', x_expand: true, can_focus: true,
            label: preview(entry.text), accessible_name: preview(entry.text, 300)});
        (item.get_child() as St.Label | null)?.set_x_align(Clutter.ActorAlign.START);
        item.connect('clicked', () => this._choose(entry));
        row.add_child(item);
        row.add_child(this._iconButton('view-pin-symbolic',
            entry.pinned ? _('Unpin') : _('Pin'), () => this._history.setPinned(entry.id, !entry.pinned),
            entry.pinned));
        row.add_child(this._iconButton('edit-delete-symbolic', _('Delete'),
            () => this._history.remove(entry.id), false));
        return row;
    }

    private _iconButton(icon: string, label: string, action: () => void, checked: boolean): St.Button {
        const button = new St.Button({style_class: 'lyra-clipboard-action', can_focus: true,
            accessible_name: label, toggle_mode: false, checked,
            child: new St.Icon({icon_name: icon, icon_size: 16})});
        button.connect('clicked', action);
        return button;
    }

    private _choose(entry: ClipboardEntry): void {
        St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD, entry.text);
        this._close();
        this._cancelPaste();
        this._pasteId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, PASTE_DELAY_MS, () => {
            this._pasteId = 0;
            this._paste();
            return GLib.SOURCE_REMOVE;
        });
    }

    /** Ctrl+V into the focused window, as Windows does after choosing an entry. */
    private _paste(): void {
        if (!this._keyboard) {
            const seat = Clutter.get_default_backend().get_default_seat();
            this._keyboard = seat.create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
        }
        const keyboard = this._keyboard;
        const time = GLib.get_monotonic_time();
        keyboard.notify_keyval(time, Clutter.KEY_Control_L, Clutter.KeyState.PRESSED);
        keyboard.notify_keyval(time, Clutter.KEY_v, Clutter.KeyState.PRESSED);
        keyboard.notify_keyval(time, Clutter.KEY_v, Clutter.KeyState.RELEASED);
        keyboard.notify_keyval(time, Clutter.KEY_Control_L, Clutter.KeyState.RELEASED);
    }

    private _cancelPaste(): void {
        if (this._pasteId) GLib.source_remove(this._pasteId);
        this._pasteId = 0;
    }

    private _close(): void {
        this._dialog?.close();
    }

    destroy(): void {
        this._cancelPaste();
        this._unsubscribe?.();
        this._unsubscribe = null;
        this._dialog?.destroy();
        this._dialog = null;
        this._keyboard?.run_dispose();
        this._keyboard = null;
    }
}
