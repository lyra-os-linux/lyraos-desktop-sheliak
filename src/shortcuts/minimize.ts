import Meta from 'gi://Meta';

/**
 * Win+Home, as in Windows: minimize every window of the current workspace
 * except the focused one; pressing it again restores the windows it
 * minimized that are still minimized.
 */
export class MinimizeOthers {
    private _minimized = new Map<Meta.Window, number>();

    /** Windows that the next press would restore. */
    get pending(): Meta.Window[] {
        return [...this._minimized.keys()].filter(window => window.minimized);
    }

    toggle(): void {
        const restore = this.pending;
        if (restore.length) {
            const focus = global.display.focus_window;
            this._forget();
            for (const window of restore) window.unminimize();
            focus?.activate(global.get_current_time());
            return;
        }
        this._forget();
        const focus = global.display.focus_window;
        if (!focus) return;
        const workspace = global.workspace_manager.get_active_workspace();
        for (const window of global.display.get_tab_list(Meta.TabList.NORMAL, workspace)) {
            if (window === focus || window.minimized || !window.can_minimize()) continue;
            this._minimized.set(window, window.connect('unmanaged', () => this._minimized.delete(window)));
            window.minimize();
        }
    }

    private _forget(): void {
        for (const [window, id] of this._minimized) window.disconnect(id);
        this._minimized.clear();
    }

    destroy(): void {
        this._forget();
    }
}
