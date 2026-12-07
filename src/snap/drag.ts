import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Rect, Snap, cornerAt, snapRect} from './layout.js';
import {Snapper} from './snapper.js';

const rectOf = (rect: {x: number; y: number; width: number; height: number}): Rect =>
    ({x: rect.x, y: rect.y, width: rect.width, height: rect.height});
const PREVIEW_TIME = 150;
/** Clutter.Actor.ease() is added by GNOME Shell (environment.js); the typings lack it. */
const ease = (actor: Clutter.Actor, params: Record<string, unknown>): void =>
    (actor as unknown as {ease(params: Record<string, unknown>): void}).ease(params);

/** GNOME Shell's tile preview (ui/windowManager.js), hidden while a corner is shown. */
type ShellPreview = St.Widget & {_showing?: boolean};

interface Drag {
    window: Meta.Window;
    before: Rect;
    moved: number;
    corner: Snap | null;
    monitor: number;
}

/**
 * Drag a window to a corner of the screen: a preview of the quarter appears
 * and, on release, the window takes it, as in Windows 11. The edges keep
 * GNOME's own halves and maximize.
 */
export class DragSnap {
    private _drag: Drag | null = null;
    private _preview: St.Widget | null = null;
    private _ids: number[];
    private _idle = 0;

    /** `snapped` runs after a drop in a corner or on a side edge (Snap Assist). */
    constructor(private _snapper: Snapper, private _snapped: (window: Meta.Window, snap: Snap) => void = () => {}) {
        this._ids = [
            global.display.connect('grab-op-begin', (_display: Meta.Display, window: Meta.Window, op: Meta.GrabOp) =>
                this._begin(window, op)),
            global.display.connect('grab-op-end', () => this._end()),
        ];
    }

    /** For native tests: the quarter shown right now. */
    get corner(): Snap | null { return this._drag?.corner ?? null; }

    private _begin(window: Meta.Window | null, op: Meta.GrabOp): void {
        this._cancel();
        // Mouse moves only: keyboard moves (Alt+F7) have no pointer to follow.
        if (!window || (op !== Meta.GrabOp.MOVING && op !== Meta.GrabOp.MOVING_UNCONSTRAINED)) return;
        if (window.get_window_type() !== Meta.WindowType.NORMAL || !window.allows_resize()) return;
        const before = rectOf(window.get_frame_rect());
        if (this._snapper.stateOf(window) === 'normal') this._snapper.remember(window, before);
        this._drag = {window, before, corner: null, monitor: -1,
            moved: window.connect('position-changed', () => this._update())};
    }

    private _update(): void {
        const drag = this._drag;
        if (!drag) return;
        const [x, y] = global.get_pointer();
        const monitors = Main.layoutManager.monitors.map(monitor => rectOf(monitor));
        const index = monitors.findIndex(monitor =>
            x >= monitor.x && x < monitor.x + monitor.width && y >= monitor.y && y < monitor.y + monitor.height);
        const corner = index < 0 ? null
            : cornerAt(x, y, monitors[index], monitors.filter((_monitor, other) => other !== index));
        if (corner === drag.corner && index === drag.monitor) return;
        drag.corner = corner;
        drag.monitor = index;
        if (corner) this._show(drag.window, snapRect(rectOf(Main.layoutManager.getWorkAreaForMonitor(index)), corner));
        else this._hide();
    }

    private _show(window: Meta.Window, rect: Rect): void {
        const actor = window.get_compositor_private() as Clutter.Actor | null;
        if (!actor) return;
        if (!this._preview) {
            // Same look as GNOME's half preview.
            this._preview = new St.Widget({style_class: 'tile-preview', opacity: 0});
            global.window_group.add_child(this._preview);
            const frame = window.get_frame_rect();
            this._preview.set_position(frame.x, frame.y);
            this._preview.set_size(frame.width, frame.height);
        }
        global.window_group.set_child_below_sibling(this._preview, actor);
        this._preview.show();
        ease(this._preview, {x: rect.x, y: rect.y, width: rect.width, height: rect.height, opacity: 255,
            duration: PREVIEW_TIME, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
        // The pointer is also on a side edge: GNOME shows its half underneath. Hide it.
        (this._shellPreview())?.hide();
    }

    private _hide(): void {
        const shell = this._shellPreview();
        // Back on the edge only: GNOME's half preview is still current.
        if (shell?._showing) shell.show();
        const preview = this._preview;
        this._preview = null;
        if (preview) ease(preview, {opacity: 0, duration: PREVIEW_TIME, mode: Clutter.AnimationMode.EASE_OUT_QUAD,
            onComplete: () => preview.destroy()});
    }

    private _shellPreview(): ShellPreview | null {
        return (Main.wm as unknown as {_tilePreview?: ShellPreview | null})._tilePreview ?? null;
    }

    private _end(): void {
        const drag = this._drag;
        this._cancel();
        if (!drag) return;
        const {window, corner, monitor, before} = drag;
        // Let Mutter finish the drop (it may tile the window to the half) before snapping.
        if (this._idle) GLib.source_remove(this._idle);
        this._idle = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._idle = 0;
            if (corner) {
                this._snapper.snapTo(window, corner, monitor, before);
                this._snapped(window, corner);
                return GLib.SOURCE_REMOVE;
            }
            // Dropped on a side edge: GNOME tiled it to a half.
            const state = this._snapper.stateOf(window);
            if ((state === 'left' || state === 'right') && window.get_maximized() === Meta.MaximizeFlags.VERTICAL)
                this._snapped(window, state);
            return GLib.SOURCE_REMOVE;
        });
    }

    private _cancel(): void {
        if (this._drag) this._drag.window.disconnect(this._drag.moved);
        this._drag = null;
        this._hide();
    }

    destroy(): void {
        for (const id of this._ids) global.display.disconnect(id);
        this._ids = [];
        if (this._idle) GLib.source_remove(this._idle);
        this._idle = 0;
        this._cancel();
        this._preview?.destroy();
    }
}
