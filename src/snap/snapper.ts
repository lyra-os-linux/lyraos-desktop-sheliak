import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Action, Direction, Rect, Snap, State, fitRect, halfOf, next, snapRect, stillSnapped} from './layout.js';

interface SnapRecord {
    /** Null for a Win+Z zone that is not a half or a quarter (thirds). */
    snap: Snap | null;
    rect: Rect;
    /** The window before its first snap, for "restore". */
    restore: Rect;
    unmanaged: number;
}

const rectOf = (rect: {x: number; y: number; width: number; height: number}): Rect =>
    ({x: rect.x, y: rect.y, width: rect.width, height: rect.height});

/** Win+arrows on the focused window, following the Windows 11 sequence (layout.ts). */
export class Snapper {
    private _records = new Map<Meta.Window, SnapRecord>();
    /** A normal window before a drag or Win+Up: Mutter's tiling and maximizing do not tell. */
    private _lastNormal = new WeakMap<Meta.Window, Rect>();

    /** drag.ts: a normal window starts moving. */
    remember(window: Meta.Window, rect: Rect): void { this._lastNormal.set(window, rect); }

    /** For native tests: where the component thinks the window is. */
    stateOf(window: Meta.Window): State {
        const maximized = window.get_maximized();
        if (maximized === Meta.MaximizeFlags.BOTH) return 'maximized';
        const frame = rectOf(window.get_frame_rect());
        // GNOME's own edge tiling (drag to the side) leaves the window maximized vertically.
        if (maximized === Meta.MaximizeFlags.VERTICAL)
            return halfOf(frame, rectOf(Main.layoutManager.getWorkAreaForMonitor(window.get_monitor()))) ?? 'normal';
        const record = this._records.get(window);
        if (record?.snap && stillSnapped(frame, record.rect)) return record.snap;
        return 'normal';
    }

    /** Win+arrow on the focused window; what happened, for Snap Assist. */
    press(direction: Direction): {window: Meta.Window; from: State; action: Action} | null {
        const window = global.display.focus_window;
        if (!window || window.get_window_type() !== Meta.WindowType.NORMAL) return null;
        const from = this.stateOf(window);
        const action = next(from, direction);
        this._apply(window, from, action);
        return {window, from, action};
    }

    private _apply(window: Meta.Window, state: State, action: Action): void {
        switch (action.kind) {
        case 'maximize':
            if (!window.can_maximize()) return;
            if (state === 'normal') this.remember(window, rectOf(window.get_frame_rect()));
            else if (this._records.has(window)) this.remember(window, this._records.get(window)!.restore);
            window.maximize(Meta.MaximizeFlags.BOTH);
            return;
        case 'minimize':
            if (window.can_minimize()) window.minimize();
            return;
        case 'restore':
            this._restore(window, state);
            return;
        case 'snap':
            this._snap(window, state, action.snap, window.get_monitor());
            return;
        case 'monitor': {
            const monitor = global.display.get_monitor_neighbor_index(window.get_monitor(),
                action.direction === 'left' ? Meta.DisplayDirection.LEFT : Meta.DisplayDirection.RIGHT);
            if (monitor >= 0) this._snap(window, state, action.snap, monitor);
            return;
        }
        case 'none':
            return;
        }
    }

    /** A window dropped in a corner (drag.ts); `before` is its rectangle when the drag began. */
    snapTo(window: Meta.Window, snap: Snap, monitor: number, before: Rect): void {
        this._place(window, snap, monitor, area => snapRect(area, snap), before);
    }

    /** A Win+Z zone (zones.ts): `snap` is the matching half or quarter, or null. */
    placeIn(window: Meta.Window, monitor: number, rect: (area: Rect) => Rect, snap: Snap | null): void {
        this._place(window, snap, monitor, rect);
    }

    private _snap(window: Meta.Window, _state: State, snap: Snap, monitor: number): void {
        this._place(window, snap, monitor, area => snapRect(area, snap));
    }

    private _place(window: Meta.Window, snap: Snap | null, monitor: number, rectIn: (area: Rect) => Rect,
        before?: Rect): void {
        // Fixed-size windows (dialogs, some games) only maximize and minimize, as in Windows.
        if (!window.allows_resize()) return;
        const record = this._records.get(window);
        const frame = rectOf(window.get_frame_rect());
        // Still where the component put it: keep the size from before the first snap.
        // A window that Mutter tiled or maximized: use where it was while normal.
        const placed = record && stillSnapped(frame, record.rect) ? record.restore : null;
        const tiled = window.get_maximized() ? this._lastNormal.get(window) : null;
        const restore = before ?? placed ?? tiled ?? frame;
        if (window.get_maximized()) window.unmaximize(Meta.MaximizeFlags.BOTH);
        if (monitor !== window.get_monitor()) window.move_to_monitor(monitor);
        const rect = rectIn(rectOf(Main.layoutManager.getWorkAreaForMonitor(monitor)));
        window.move_resize_frame(true, rect.x, rect.y, rect.width, rect.height);
        if (record) {
            record.snap = snap;
            record.rect = rect;
            record.restore = restore;
        } else {
            this._records.set(window, {snap, rect, restore,
                unmanaged: window.connect('unmanaged', () => this._records.delete(window))});
        }
    }

    private _restore(window: Meta.Window, state: State): void {
        if (state === 'maximized' || window.get_maximized()) {
            // Mutter keeps the size from before maximizing or tiling, a snap included.
            window.unmaximize(Meta.MaximizeFlags.BOTH);
            return;
        }
        const record = this._records.get(window);
        if (!record) return;
        const rect = fitRect(record.restore,
            rectOf(Main.layoutManager.getWorkAreaForMonitor(window.get_monitor())));
        window.move_resize_frame(true, rect.x, rect.y, rect.width, rect.height);
        this._forget(window);
    }

    private _forget(window: Meta.Window): void {
        const record = this._records.get(window);
        if (!record) return;
        window.disconnect(record.unmanaged);
        this._records.delete(window);
    }

    destroy(): void {
        for (const window of [...this._records.keys()]) this._forget(window);
    }
}
