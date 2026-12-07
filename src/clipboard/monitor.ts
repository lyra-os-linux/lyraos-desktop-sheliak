import Meta from 'gi://Meta';
import St from 'gi://St';
import {ClipboardHistory} from './history.js';

/**
 * Records every CLIPBOARD copy (not the PRIMARY selection) in the history.
 * Only the shell can watch the clipboard on Wayland, which is why this is an
 * extension and not an application.
 */
export class ClipboardMonitor {
    private _selection = global.display.get_selection();
    private _id: number;
    private _generation = 0;

    constructor(private _history: ClipboardHistory) {
        this._id = this._selection.connect('owner-changed',
            (_selection: Meta.Selection, type: Meta.SelectionType, source: Meta.SelectionSource | null) => {
                if (type !== Meta.SelectionType.SELECTION_CLIPBOARD || !source) return;
                const mimeTypes = source.get_mimetypes() ?? [];
                // Read asynchronously; a newer copy wins over an older pending read.
                const generation = ++this._generation;
                St.Clipboard.get_default().get_text(St.ClipboardType.CLIPBOARD, (_clipboard, text) => {
                    if (generation !== this._generation || this._id === 0) return;
                    this._history.add(text, mimeTypes);
                });
            });
    }

    destroy(): void {
        if (this._id) this._selection.disconnect(this._id);
        this._id = 0;
    }
}
