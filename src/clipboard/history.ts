/**
 * In-memory clipboard history, without GNOME imports so it can be tested in
 * node. Text only. Nothing is written to disk: the history lives in the
 * gnome-shell process and is lost when the session ends.
 */

/** Same limit as Windows: 25 unpinned entries. Pinned entries don't count. */
export const HISTORY_LIMIT = 25;
/** Larger copies are ignored so the shell never holds huge strings. */
export const MAX_TEXT_LENGTH = 256 * 1024;

/**
 * Mime types that password managers (KeePassXC, KWallet, Bitwarden, 1Password
 * and others) attach to secrets they put on the clipboard. Such copies
 * are never recorded.
 */
export const SENSITIVE_MIME_TYPES = ['x-kde-passwordManagerHint'] as const;

export interface ClipboardEntry {
    readonly id: number;
    readonly text: string;
    pinned: boolean;
}

export function isSensitive(mimeTypes: readonly string[]): boolean {
    return mimeTypes.some(type => (SENSITIVE_MIME_TYPES as readonly string[]).includes(type));
}

/** Single-line preview for the list, cut at `max` characters. */
export function preview(text: string, max = 120): string {
    const line = text.replace(/\s+/g, ' ').trim();
    return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

export class ClipboardHistory {
    private _entries: ClipboardEntry[] = [];
    private _serial = 0;
    private _listeners = new Set<() => void>();

    get entries(): readonly ClipboardEntry[] { return this._entries; }

    /** Record a copy. Returns false when the copy was ignored. */
    add(text: string | null, mimeTypes: readonly string[] = []): boolean {
        if (!text || !text.trim() || text.length > MAX_TEXT_LENGTH || isSensitive(mimeTypes))
            return false;
        const existing = this._entries.find(entry => entry.text === text);
        if (existing && this._entries[0] === existing) return false;
        // A repeated copy moves to the top and keeps its pin.
        const pinned = existing?.pinned ?? false;
        this._entries = this._entries.filter(entry => entry !== existing);
        this._entries.unshift({id: ++this._serial, text, pinned});
        this._trim();
        this._changed();
        return true;
    }

    setPinned(id: number, pinned: boolean): void {
        const entry = this._entries.find(candidate => candidate.id === id);
        if (!entry || entry.pinned === pinned) return;
        entry.pinned = pinned;
        this._trim();
        this._changed();
    }

    remove(id: number): void {
        const before = this._entries.length;
        this._entries = this._entries.filter(entry => entry.id !== id);
        if (this._entries.length !== before) this._changed();
    }

    /** "Clear all", as in Windows: pinned entries stay. */
    clearUnpinned(): void {
        const before = this._entries.length;
        this._entries = this._entries.filter(entry => entry.pinned);
        if (this._entries.length !== before) this._changed();
    }

    /** Forget everything, pinned entries included. */
    reset(): void {
        if (!this._entries.length) return;
        this._entries = [];
        this._changed();
    }

    subscribe(listener: () => void): () => void {
        this._listeners.add(listener);
        return () => { this._listeners.delete(listener); };
    }

    private _trim(): void {
        let unpinned = 0;
        this._entries = this._entries.filter(entry => entry.pinned || ++unpinned <= HISTORY_LIMIT);
    }

    private _changed(): void {
        for (const listener of [...this._listeners]) {
            try { listener(); }
            catch (error) { console.error(`Lyra clipboard: ${error}`); }
        }
    }
}
