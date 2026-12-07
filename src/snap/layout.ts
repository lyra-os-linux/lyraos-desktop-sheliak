/**
 * Win+arrows as in Windows 11, without GNOME imports so it can be tested in
 * node: which snap comes next and the rectangle of each snap.
 */

export type Snap = 'left' | 'right' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
export type State = 'normal' | 'maximized' | Snap;
export type Direction = 'left' | 'right' | 'up' | 'down';

export type Action =
    | {readonly kind: 'snap'; readonly snap: Snap}
    | {readonly kind: 'maximize'}
    | {readonly kind: 'minimize'}
    /** Back to the size and place before the first snap (or before maximizing). */
    | {readonly kind: 'restore'}
    /** The same snap, mirrored, on the monitor in that direction (none: nothing happens). */
    | {readonly kind: 'monitor'; readonly direction: 'left' | 'right'; readonly snap: Snap}
    | {readonly kind: 'none'};

export interface Rect {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

const snap = (value: Snap): Action => ({kind: 'snap', snap: value});
const MIRROR: Record<Snap, Snap> = {
    'left': 'right', 'right': 'left',
    'top-left': 'top-right', 'top-right': 'top-left',
    'bottom-left': 'bottom-right', 'bottom-right': 'bottom-left',
};

/** The next step for a window in `state` when the user presses Win + `direction`. */
export function next(state: State, direction: Direction): Action {
    switch (state) {
    case 'normal':
        if (direction === 'up') return {kind: 'maximize'};
        if (direction === 'down') return {kind: 'minimize'};
        return snap(direction);
    case 'maximized':
        if (direction === 'down') return {kind: 'restore'};
        if (direction === 'up') return {kind: 'none'};
        return snap(direction);
    case 'left':
    case 'right': {
        if (direction === 'up') return snap(`top-${state}`);
        if (direction === 'down') return snap(`bottom-${state}`);
        // Toward the screen edge: the opposite half of the next monitor.
        if (direction === state) return {kind: 'monitor', direction, snap: MIRROR[state]};
        return {kind: 'restore'};
    }
    default: {
        const [row, side] = state.split('-') as ['top' | 'bottom', 'left' | 'right'];
        if (direction === 'up') return row === 'top' ? {kind: 'maximize'} : snap(side);
        if (direction === 'down') return row === 'bottom' ? {kind: 'minimize'} : snap(side);
        if (direction === side) return {kind: 'monitor', direction, snap: MIRROR[state]};
        return snap(MIRROR[state]);
    }
    }
}

/**
 * The rectangle of a snap in the work area, without gaps. Odd sizes give the
 * extra pixel to the right and bottom snaps, so neighbours cover the area.
 */
export function snapRect(area: Rect, value: Snap): Rect {
    const leftWidth = Math.floor(area.width / 2);
    const topHeight = Math.floor(area.height / 2);
    const right = value.endsWith('right');
    const x = right ? area.x + leftWidth : area.x;
    const width = right ? area.width - leftWidth : leftWidth;
    if (value === 'left' || value === 'right') return {x, y: area.y, width, height: area.height};
    const bottom = value.startsWith('bottom');
    return {x, y: bottom ? area.y + topHeight : area.y, width,
        height: bottom ? area.height - topHeight : topHeight};
}

/**
 * Whether the window is still where the snap put it. Some apps round their
 * size to a step (terminals, character cells), so a frame a little smaller
 * than the snap still counts.
 */
export function stillSnapped(frame: Rect, expected: Rect, step = 40): boolean {
    const close = (a: number, b: number) => Math.abs(a - b) <= 2;
    const smaller = (actual: number, wanted: number) => actual <= wanted + 2 && actual >= wanted - step;
    return close(frame.x, expected.x) && close(frame.y, expected.y)
        && smaller(frame.width, expected.width) && smaller(frame.height, expected.height);
}

/** The saved rectangle, moved and shrunk to fit the work area. */
export function fitRect(rect: Rect, area: Rect): Rect {
    const width = Math.min(rect.width, area.width);
    const height = Math.min(rect.height, area.height);
    const x = Math.min(Math.max(rect.x, area.x), area.x + area.width - width);
    const y = Math.min(Math.max(rect.y, area.y), area.y + area.height - height);
    return {x, y, width, height};
}

/** Pixels from both monitor edges where a dragged window snaps to a quarter. */
export const CORNER_SIZE = 32;

const inside = (x: number, y: number, rect: Rect) =>
    x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;

/**
 * The quarter for a window dragged with the pointer at (x, y) on `monitor`,
 * or null. A corner that touches another monitor (`others`) is not a corner:
 * the pointer just crosses to the other screen there.
 */
export function cornerAt(x: number, y: number, monitor: Rect, others: readonly Rect[],
    size = CORNER_SIZE): Snap | null {
    if (!inside(x, y, monitor)) return null;
    const left = x < monitor.x + size;
    const right = x >= monitor.x + monitor.width - size;
    const top = y < monitor.y + size;
    const bottom = y >= monitor.y + monitor.height - size;
    if (!(left || right) || !(top || bottom)) return null;
    const outsideX = left ? monitor.x - 1 : monitor.x + monitor.width;
    const outsideY = top ? monitor.y - 1 : monitor.y + monitor.height;
    if (others.some(other => inside(outsideX, y, other) || inside(x, outsideY, other))) return null;
    return `${top ? 'top' : 'bottom'}-${left ? 'left' : 'right'}` as Snap;
}

/**
 * A window that GNOME tiled to a half (dragged to the edge, maximized only
 * vertically) counts as that half, so Win+Up / Win+Down go on to the quarters.
 */
export function halfOf(frame: Rect, area: Rect): 'left' | 'right' | null {
    for (const half of ['left', 'right'] as const)
        if (stillSnapped(frame, snapRect(area, half), 2)) return half;
    return null;
}
