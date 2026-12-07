import Clutter from 'gi://Clutter';
import St from 'gi://St';
import * as ModalDialog from 'resource:///org/gnome/shell/ui/modalDialog.js';
import {gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';
import {ShortcutGroup, filterGroups} from './catalog.js';

/** Super+F1: the shortcuts in effect, grouped, with search. Read only. */
export class ShortcutsDialog {
    private _dialog: ModalDialog.ModalDialog | null = null;
    private _list: St.BoxLayout | null = null;
    private _groups: readonly ShortcutGroup[] = [];

    /** `load` reads the current shortcuts each time the window opens. */
    constructor(private _load: () => readonly ShortcutGroup[]) {}

    get isOpen(): boolean { return this._dialog !== null; }

    toggle(): void {
        if (this._dialog) this._close();
        else this._open();
    }

    private _open(): void {
        this._groups = this._load();
        const dialog = new ModalDialog.ModalDialog({styleClass: 'lyra-shortcuts-dialog', destroyOnClose: true});
        dialog.contentLayout.add_child(new St.Label({text: _('Keyboard shortcuts'),
            style_class: 'lyra-shortcuts-title'}));
        const search = new St.Entry({style_class: 'lyra-shortcuts-search', can_focus: true, x_expand: true,
            hint_text: _('Search shortcuts…'), track_hover: true});
        dialog.contentLayout.add_child(search);

        const list = new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL,
            style_class: 'lyra-shortcuts-list'});
        const scroll = new St.ScrollView({style_class: 'lyra-shortcuts-scroll', x_expand: true, y_expand: true,
            hscrollbar_policy: St.PolicyType.NEVER, vscrollbar_policy: St.PolicyType.AUTOMATIC});
        scroll.set_child(list);
        dialog.contentLayout.add_child(scroll);
        dialog.addButton({label: _('Close'), action: () => this._close(), key: Clutter.KEY_Escape});

        search.clutter_text.connect('text-changed', () => this._render(search.get_text()));
        // The modal grab keeps Super+F1 from reaching the window manager: close here.
        dialog.connect('key-press-event', (_actor: Clutter.Actor, event: Clutter.Event) => {
            if (event.get_key_symbol() !== Clutter.KEY_F1) return Clutter.EVENT_PROPAGATE;
            this._close();
            return Clutter.EVENT_STOP;
        });
        dialog.connect('destroy', () => {
            this._dialog = null;
            this._list = null;
        });
        this._dialog = dialog;
        this._list = list;
        this._render('');
        dialog.setInitialKeyFocus(search);
        dialog.open();
    }

    private _render(query: string): void {
        const list = this._list;
        if (!list) return;
        list.destroy_all_children();
        const groups = filterGroups(this._groups, query);
        if (!groups.length) {
            list.add_child(new St.Label({text: _('No shortcuts found'), style_class: 'lyra-shortcuts-empty',
                x_align: Clutter.ActorAlign.CENTER}));
            return;
        }
        for (const group of groups) {
            list.add_child(new St.Label({text: group.title, style_class: 'lyra-shortcuts-group'}));
            for (const shortcut of group.shortcuts) {
                const row = new St.BoxLayout({style_class: 'lyra-shortcuts-row', can_focus: true,
                    accessible_name: `${shortcut.label}: ${shortcut.accelerators.join(', ')}`});
                row.add_child(new St.Label({text: shortcut.label, style_class: 'lyra-shortcuts-action',
                    x_expand: true, y_align: Clutter.ActorAlign.CENTER}));
                const keys = new St.BoxLayout({style_class: 'lyra-shortcuts-keys',
                    orientation: Clutter.Orientation.VERTICAL, x_align: Clutter.ActorAlign.END});
                for (const accelerator of shortcut.accelerators)
                    keys.add_child(new St.Label({text: accelerator, style_class: 'lyra-shortcuts-key',
                        x_align: Clutter.ActorAlign.END}));
                row.add_child(keys);
                list.add_child(row);
            }
        }
    }

    private _close(): void {
        this._dialog?.close();
    }

    destroy(): void {
        this._dialog?.destroy();
        this._dialog = null;
        this._list = null;
    }
}
