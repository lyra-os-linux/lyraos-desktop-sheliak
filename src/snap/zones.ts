/**
 * Win+Z Snap Layouts, without GNOME imports so they can be tested in node:
 * the layouts offered and the rectangle of each zone.
 */
import {Rect, Snap} from './layout.js';

/** A zone as fractions of the work area. */
export interface Zone {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

export interface Layout {
    readonly id: string;
    readonly zones: readonly Zone[];
}

const zone = (x: number, y: number, width: number, height: number): Zone => ({x, y, width, height});
const THIRD = 1 / 3;

/** The layouts of Windows 11 on a landscape screen, in its order. */
export const LAYOUTS: readonly Layout[] = [
    {id: 'halves', zones: [zone(0, 0, 0.5, 1), zone(0.5, 0, 0.5, 1)]},
    {id: 'two-thirds', zones: [zone(0, 0, 2 * THIRD, 1), zone(2 * THIRD, 0, THIRD, 1)]},
    {id: 'thirds', zones: [zone(0, 0, THIRD, 1), zone(THIRD, 0, THIRD, 1), zone(2 * THIRD, 0, THIRD, 1)]},
    {id: 'main-and-stack', zones: [zone(0, 0, 0.5, 1), zone(0.5, 0, 0.5, 0.5), zone(0.5, 0.5, 0.5, 0.5)]},
    {id: 'quarters', zones: [zone(0, 0, 0.5, 0.5), zone(0.5, 0, 0.5, 0.5),
        zone(0, 0.5, 0.5, 0.5), zone(0.5, 0.5, 0.5, 0.5)]},
];

/**
 * The zone in pixels. Edges are rounded from the fractions, so zones that
 * meet share the same pixel and the layout covers the area without gaps.
 * Halves split as Win+arrows do (the extra pixel on the right and below).
 */
export function zoneRect(area: Rect, value: Zone): Rect {
    const edge = (start: number, size: number, fraction: number) =>
        start + (fraction === 0.5 ? Math.floor(size / 2) : Math.round(size * fraction));
    const x0 = edge(area.x, area.width, value.x);
    const x1 = value.x + value.width >= 1 ? area.x + area.width : edge(area.x, area.width, value.x + value.width);
    const y0 = edge(area.y, area.height, value.y);
    const y1 = value.y + value.height >= 1 ? area.y + area.height : edge(area.y, area.height, value.y + value.height);
    return {x: x0, y: y0, width: x1 - x0, height: y1 - y0};
}

/** The Win+arrows snap a zone is, so the arrows go on from it; null for thirds. */
export function zoneSnap(value: Zone): Snap | null {
    const side = value.x === 0 && value.width === 0.5 ? 'left' : value.x === 0.5 && value.width === 0.5 ? 'right' : null;
    if (!side) return null;
    if (value.y === 0 && value.height === 1) return side;
    if (value.height !== 0.5) return null;
    return `${value.y === 0 ? 'top' : 'bottom'}-${side}` as Snap;
}

/**
 * Keyboard choice as in Windows 11: the layout number, then the zone number.
 * Returns the layout and zone indexes once both are typed, the layout alone
 * after the first digit, or null for a key that is not a valid number.
 */
export function chooseByDigits(digits: string): {layout: number; zone: number | null} | null {
    if (!/^[1-9]{1,2}$/.test(digits)) return null;
    const layout = Number(digits[0]) - 1;
    if (layout >= LAYOUTS.length) return null;
    if (digits.length === 1) return {layout, zone: null};
    const zoneIndex = Number(digits[1]) - 1;
    return zoneIndex < LAYOUTS[layout].zones.length ? {layout, zone: zoneIndex} : null;
}

/** Layout and zone of a Win+arrows or corner snap, for Snap Assist. */
export function zoneOfSnap(value: Snap): {layout: number; zone: number} {
    const quarters = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
    if (value === 'left' || value === 'right') return {layout: 0, zone: value === 'left' ? 0 : 1};
    return {layout: LAYOUTS.findIndex(layout => layout.id === 'quarters'), zone: quarters.indexOf(value)};
}

/** Snap Assist: the zones of the layout still free after the window took `zone`, in order. */
export function freeZones(layout: number, zone: number): number[] {
    return (LAYOUTS[layout]?.zones ?? []).map((_value, index) => index).filter(index => index !== zone);
}

/**
 * Snap Assist thumbnails: a grid of `count` cells inside `area`, as square as
 * the area allows, with `gap` pixels around and between them.
 */
export function gridCells(count: number, area: Rect, gap: number): Rect[] {
    if (count <= 0) return [];
    let best = {columns: 1, size: 0};
    for (let columns = 1; columns <= count; columns++) {
        const rows = Math.ceil(count / columns);
        const width = (area.width - gap * (columns + 1)) / columns;
        const height = (area.height - gap * (rows + 1)) / rows;
        // Window thumbnails are landscape: score by the 16:10 box that fits the cell.
        const size = Math.min(width, height * 1.6);
        if (size > best.size) best = {columns, size};
    }
    const {columns} = best;
    const rows = Math.ceil(count / columns);
    const width = Math.floor((area.width - gap * (columns + 1)) / columns);
    const height = Math.floor((area.height - gap * (rows + 1)) / rows);
    return Array.from({length: count}, (_value, index) => ({
        x: area.x + gap + (index % columns) * (width + gap),
        y: area.y + gap + Math.floor(index / columns) * (height + gap),
        width, height,
    }));
}

/** A window of `width` × `height` scaled down (never up) to fit `cell`, centred. */
export function fitInto(width: number, height: number, cell: Rect): Rect {
    const scale = Math.min(1, cell.width / width, cell.height / height);
    const w = Math.round(width * scale);
    const h = Math.round(height * scale);
    return {x: cell.x + Math.round((cell.width - w) / 2), y: cell.y + Math.round((cell.height - h) / 2),
        width: w, height: h};
}
