import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';
import {Rect} from './layout.js';
import {Snapper} from './snapper.js';
import {LAYOUTS, Zone, chooseByDigits, zoneRect, zoneSnap} from './zones.js';

/** Size of each layout thumbnail, in logical pixels. */
const THUMB_WIDTH = 104;
const THUMB_HEIGHT = 64;
const GAP = 3;

const rectOf = (rect: {x: number; y: number; width: number; height: number}): Rect =>
    ({x: rect.x, y: rect.y, width: rect.width, height: rect.height});

/**
 * Win+Z, the Snap Layouts of Windows 11: thumbnails of the layouts near the
 * top of the focused window; a click on a zone, or its layout and zone
 * numbers, puts the window there. Esc, Win+Z or a click outside closes it.
 */
export class LayoutsPopup {
    private _overlay: St.Widget | null = null;
    private _grab: Clutter.Grab | null = null;
    private _window: Meta.Window | null = null;
    private _digits = '';
    private _zones: St.Button[][] = [];

    /** `placed` runs after a zone is chosen (Snap Assist). */
    constructor(private _snapper: Snapper,
        private _placed: (window: Meta.Window, layout: number, zone: number) => void = () => {}) {}

    get isOpen(): boolean { return this._overlay !== null; }

    toggle(): void {
        if (this._overlay) this.close();
        else this.open();
    }

    open(): void {
        const window = global.display.focus_window;
        if (!window || window.get_window_type() !== Meta.WindowType.NORMAL || !window.allows_resize()) return;
        this._window = window;
        this._digits = '';

        const overlay = new St.Widget({reactive: true, x: 0, y: 0,
            width: global.stage.width, height: global.stage.height});
        const panel = new St.BoxLayout({style_class: 'lyra-snap-layouts', reactive: true,
            accessible_name: _('Snap layouts')});
        overlay.add_child(panel);
        // Clicks between the thumbnails stay in the panel; outside it they close.
        panel.connect('button-press-event', () => Clutter.EVENT_STOP);
        this._zones = LAYOUTS.map((layout, layoutIndex) => {
            const thumb = new St.Widget({style_class: 'lyra-snap-layout', width: THUMB_WIDTH, height: THUMB_HEIGHT,
                layout_manager: new Clutter.FixedLayout()});
            panel.add_child(thumb);
            return layout.zones.map((value, zoneIndex) => {
                const button = this._zoneButton(value, layoutIndex, zoneIndex);
                thumb.add_child(button);
                return button;
            });
        });

        Main.layoutManager.addTopChrome(overlay);
        this._overlay = overlay;
        this._grab = Main.pushModal(overlay);
        global.focus_manager.add_group(panel);
        this._place(panel, window);
        this._zones[0][0].grab_key_focus();

        overlay.connect('button-press-event', () => { this.close(); return Clutter.EVENT_STOP; });
        overlay.connect('key-press-event', (_actor: Clutter.Actor, event: Clutter.Event) => this._key(event));
    }

    /** A zone of a layout thumbnail; for native tests too. */
    choose(layoutIndex: number, zoneIndex: number): void {
        const window = this._window;
        this.close();
        const value = LAYOUTS[layoutIndex]?.zones[zoneIndex];
        if (!window || !value) return;
        window.activate(global.get_current_time());
        this._snapper.placeIn(window, window.get_monitor(), area => zoneRect(area, value), zoneSnap(value));
        this._placed(window, layoutIndex, zoneIndex);
    }

    close(): void {
        if (this._grab) Main.popModal(this._grab);
        this._grab = null;
        this._overlay?.destroy();
        this._overlay = null;
        this._window = null;
        this._zones = [];
    }

    private _zoneButton(value: Zone, layoutIndex: number, zoneIndex: number): St.Button {
        const x = Math.round(value.x * THUMB_WIDTH) + GAP;
        const y = Math.round(value.y * THUMB_HEIGHT) + GAP;
        const width = Math.round((value.x + value.width) * THUMB_WIDTH) - x - GAP;
        const height = Math.round((value.y + value.height) * THUMB_HEIGHT) - y - GAP;
        const button = new St.Button({style_class: 'lyra-snap-zone', can_focus: true, track_hover: true,
            x, y, width, height,
            accessible_name: `${_('Layout')} ${layoutIndex + 1}, ${_('zone')} ${zoneIndex + 1}`});
        button.connect('clicked', () => this.choose(layoutIndex, zoneIndex));
        return button;
    }

    /** Near the top of the window, centred on it and kept on its monitor, as in Windows 11. */
    private _place(panel: St.BoxLayout, window: Meta.Window): void {
        const area = rectOf(Main.layoutManager.getWorkAreaForMonitor(window.get_monitor()));
        const frame = rectOf(window.get_frame_rect());
        const [, width] = panel.get_preferred_width(-1);
        const [, height] = panel.get_preferred_height(width);
        const x = Math.min(Math.max(frame.x + Math.round((frame.width - width) / 2), area.x),
            area.x + area.width - width);
        const y = Math.min(Math.max(frame.y + 8, area.y + 8), area.y + area.height - height);
        panel.set_position(x, y);
    }

    private _key(event: Clutter.Event): boolean {
        const symbol = event.get_key_symbol();
        if (symbol === Clutter.KEY_Escape || symbol === Clutter.KEY_z || symbol === Clutter.KEY_Z) {
            this.close();
            return Clutter.EVENT_STOP;
        }
        const text = String.fromCharCode(Clutter.keysym_to_unicode(symbol));
        if (/^[1-9]$/.test(text)) {
            const typed = this._digits + text;
            const choice = chooseByDigits(typed);
            if (choice && choice.zone !== null) {
                this.choose(choice.layout, choice.zone);
            } else if (choice) {
                this._digits = typed;
                this._zones[choice.layout][0].grab_key_focus();
            } else {
                // Not a zone of the chosen layout: start over with this digit as the layout.
                const fresh = chooseByDigits(text);
                this._digits = fresh ? text : '';
                if (fresh) this._zones[fresh.layout][0].grab_key_focus();
            }
            return Clutter.EVENT_STOP;
        }
        // Tab and the arrows move between the zones (St focus navigation).
        return Clutter.EVENT_PROPAGATE;
    }

    destroy(): void {
        this.close();
    }
}
