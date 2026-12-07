import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';
import {Rect} from './layout.js';
import {Snapper} from './snapper.js';
import {LAYOUTS, fitInto, freeZones, gridCells, zoneRect, zoneSnap} from './zones.js';

const GAP = 24;
const LABEL_HEIGHT = 30;
const ICON_SIZE = 64;

const rectOf = (rect: {x: number; y: number; width: number; height: number}): Rect =>
    ({x: rect.x, y: rect.y, width: rect.width, height: rect.height});

/**
 * Snap Assist, as in Windows 11: after a window is snapped, the free zones of
 * its layout are offered one at a time, with thumbnails of the other windows;
 * the one chosen takes the zone. Esc or a click outside stops it.
 */
export class SnapAssist {
    private _overlay: St.Widget | null = null;
    private _grab: Clutter.Grab | null = null;
    private _queue: number[] = [];
    private _layout = 0;
    private _monitor = 0;
    private _placed: Meta.Window[] = [];
    private _items: {window: Meta.Window; button: St.Button}[] = [];

    constructor(private _snapper: Snapper, private _settings: Gio.Settings) {}

    get isOpen(): boolean { return this._overlay !== null; }
    /** For native tests: the windows offered now and the zone they would take. */
    get offered(): Meta.Window[] { return this._items.map(item => item.window); }
    get items(): St.Button[] { return this._items.map(item => item.button); }
    zone = -1;

    /** `window` took `zone` of `layout` (zones.ts) on its monitor. */
    start(window: Meta.Window, layout: number, zone: number): void {
        this.close();
        if (!this._settings.get_boolean('snap-assist')) return;
        this._layout = layout;
        this._monitor = window.get_monitor();
        this._placed = [window];
        this._queue = freeZones(layout, zone);
        this._next();
    }

    close(): void {
        this._queue = [];
        this._placed = [];
        this._hide();
    }

    private _candidates(): Meta.Window[] {
        const workspace = global.workspace_manager.get_active_workspace();
        return global.display.get_tab_list(Meta.TabList.NORMAL, workspace).filter(window =>
            !this._placed.includes(window) && !window.skip_taskbar && window.allows_resize()
            && window.get_window_type() === Meta.WindowType.NORMAL);
    }

    private _next(): void {
        this._hide();
        const zone = this._queue.shift();
        const candidates = this._candidates();
        if (zone === undefined || !candidates.length) {
            this.close();
            return;
        }
        this.zone = zone;
        const value = LAYOUTS[this._layout].zones[zone];
        const area = zoneRect(rectOf(Main.layoutManager.getWorkAreaForMonitor(this._monitor)), value);

        const overlay = new St.Widget({reactive: true, x: 0, y: 0,
            width: global.stage.width, height: global.stage.height});
        const panel = new St.Widget({style_class: 'lyra-snap-assist', reactive: true,
            accessible_name: _('Choose a window for this space'),
            layout_manager: new Clutter.FixedLayout(), x: area.x, y: area.y, width: area.width, height: area.height});
        overlay.add_child(panel);
        // Clicks between the thumbnails stay in the zone; outside it they stop the assist.
        panel.connect('button-press-event', () => Clutter.EVENT_STOP);
        overlay.connect('button-press-event', () => { this.close(); return Clutter.EVENT_STOP; });
        overlay.connect('key-press-event', (_actor: Clutter.Actor, event: Clutter.Event) => {
            if (event.get_key_symbol() !== Clutter.KEY_Escape) return Clutter.EVENT_PROPAGATE;
            this.close();
            return Clutter.EVENT_STOP;
        });

        const cells = gridCells(candidates.length, {x: 0, y: 0, width: area.width, height: area.height}, GAP);
        this._items = candidates.map((window, index) => {
            const button = this._item(window, cells[index], zone);
            panel.add_child(button);
            return {window, button};
        });

        Main.layoutManager.addTopChrome(overlay);
        this._overlay = overlay;
        this._grab = Main.pushModal(overlay);
        global.focus_manager.add_group(panel);
        this._items[0].button.grab_key_focus();
    }

    private _item(window: Meta.Window, cell: Rect, zone: number): St.Button {
        const button = new St.Button({style_class: 'lyra-snap-assist-item', can_focus: true, track_hover: true,
            x: cell.x, y: cell.y, width: cell.width, height: cell.height,
            accessible_name: window.get_title() ?? ''});
        const box = new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL, x_expand: true, y_expand: true});
        button.set_child(box);
        const frame = window.get_frame_rect();
        const actor = window.get_compositor_private() as Clutter.Actor | null;
        const room = {x: 0, y: 0, width: cell.width - 16, height: cell.height - LABEL_HEIGHT - 16};
        if (actor && !window.minimized) {
            const fit = fitInto(frame.width, frame.height, room);
            box.add_child(new Clutter.Clone({source: actor, width: fit.width, height: fit.height,
                x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER, x_expand: true, y_expand: true}));
        } else {
            // A minimized window paints nothing: show its app icon.
            const icon = Shell.WindowTracker.get_default().get_window_app(window)?.create_icon_texture(ICON_SIZE)
                ?? new St.Icon({icon_name: 'application-x-executable', icon_size: ICON_SIZE});
            (icon as Clutter.Actor).set({x_align: Clutter.ActorAlign.CENTER, y_align: Clutter.ActorAlign.CENTER,
                x_expand: true, y_expand: true});
            box.add_child(icon as Clutter.Actor);
        }
        box.add_child(new St.Label({text: window.get_title() ?? '', style_class: 'lyra-snap-assist-title',
            x_align: Clutter.ActorAlign.CENTER}));
        button.connect('clicked', () => this.choose(window, zone));
        return button;
    }

    /** For native tests too: `window` takes `zone`, then the next free zone is offered. */
    choose(window: Meta.Window, zone: number): void {
        const value = LAYOUTS[this._layout].zones[zone];
        this._placed.push(window);
        this._hide();
        if (window.minimized) window.unminimize();
        this._snapper.placeIn(window, this._monitor, area => zoneRect(area, value), zoneSnap(value));
        window.activate(global.get_current_time());
        this._next();
    }

    private _hide(): void {
        if (this._grab) Main.popModal(this._grab);
        this._grab = null;
        this._overlay?.destroy();
        this._overlay = null;
        this._items = [];
        this.zone = -1;
    }

    destroy(): void {
        this.close();
    }
}
