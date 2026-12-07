import assert from 'node:assert/strict';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {build} from 'esbuild';

// The layouts have no GNOME imports, so the real modules run here unchanged.
const {outputFiles} = await build({
    stdin: {resolveDir: process.cwd(), contents: "export * from './src/snap/zones.ts'; export {snapRect} from './src/snap/layout.ts';"},
    bundle: true, write: false, format: 'iife', globalName: 'Zones'});
const context = {};
runInNewContext(`${outputFiles[0].text}; globalThis.Zones = Zones;`, context);
const {LAYOUTS, chooseByDigits, snapRect, zoneRect, zoneSnap} = context.Zones;
const plain = value => JSON.parse(JSON.stringify(value));

test('the five Windows 11 layouts, in order', () => {
    assert.deepEqual(plain(LAYOUTS.map(layout => [layout.id, layout.zones.length])), [
        ['halves', 2], ['two-thirds', 2], ['thirds', 3], ['main-and-stack', 3], ['quarters', 4]]);
});

test('every layout covers the work area exactly, without gaps or overlaps', () => {
    for (const area of [{x: 0, y: 32, width: 1920, height: 1048}, {x: 1920, y: 0, width: 1367, height: 767}]) {
        for (const layout of LAYOUTS) {
            const rects = layout.zones.map(value => zoneRect(area, value));
            const covered = rects.reduce((sum, rect) => sum + rect.width * rect.height, 0);
            assert.equal(covered, area.width * area.height, `${layout.id} area`);
            for (const rect of rects) {
                assert.ok(rect.x >= area.x && rect.y >= area.y, layout.id);
                assert.ok(rect.x + rect.width <= area.x + area.width && rect.y + rect.height <= area.y + area.height, layout.id);
            }
        }
    }
});

test('thirds in pixels', () => {
    const area = {x: 0, y: 0, width: 1366, height: 768};
    const thirds = LAYOUTS[2].zones.map(value => plain(zoneRect(area, value)));
    assert.deepEqual(plain(thirds.map(rect => [rect.x, rect.width])), [[0, 455], [455, 456], [911, 455]]);
    assert.deepEqual(plain(zoneRect(area, LAYOUTS[1].zones[0])), {x: 0, y: 0, width: 911, height: 768});
});

test('halves and quarters match Win+arrows, so the arrows go on from them', () => {
    const area = {x: 0, y: 32, width: 1921, height: 1047};
    const expected = [['halves', 0, 'left'], ['halves', 1, 'right'], ['main-and-stack', 1, 'top-right'],
        ['main-and-stack', 2, 'bottom-right'], ['quarters', 2, 'bottom-left']];
    for (const [id, index, snap] of expected) {
        const value = LAYOUTS.find(layout => layout.id === id).zones[index];
        assert.equal(zoneSnap(value), snap, `${id} ${index}`);
        assert.deepEqual(plain(zoneRect(area, value)), plain(snapRect(area, snap)), `${id} ${index} pixels`);
    }
    assert.equal(zoneSnap(LAYOUTS[2].zones[1]), null, 'a third is not a Win+arrows snap');
    assert.equal(zoneSnap(LAYOUTS[1].zones[0]), null);
});

test('digits pick the layout, then the zone', () => {
    assert.deepEqual(plain(chooseByDigits('2')), {layout: 1, zone: null});
    assert.deepEqual(plain(chooseByDigits('21')), {layout: 1, zone: 0});
    assert.deepEqual(plain(chooseByDigits('54')), {layout: 4, zone: 3});
    assert.equal(chooseByDigits('6'), null, 'only five layouts');
    assert.equal(chooseByDigits('23'), null, 'the second layout has two zones');
    assert.equal(chooseByDigits('0'), null);
    assert.equal(chooseByDigits('a'), null);
});

test('Snap Assist offers the other zones of the layout', () => {
    const {freeZones, zoneOfSnap} = context.Zones;
    assert.deepEqual(plain(freeZones(0, 0)), [1], 'left half: the right half');
    assert.deepEqual(plain(freeZones(3, 1)), [0, 2]);
    assert.deepEqual(plain(freeZones(4, 3)), [0, 1, 2]);
    assert.deepEqual(plain(zoneOfSnap('right')), {layout: 0, zone: 1});
    assert.deepEqual(plain(zoneOfSnap('bottom-left')), {layout: 4, zone: 2});
});

test('thumbnails fill the free zone in a grid without overlapping', () => {
    const {gridCells} = context.Zones;
    const half = {x: 960, y: 32, width: 960, height: 1048};
    const one = plain(gridCells(1, half, 24));
    assert.deepEqual(one, [{x: 984, y: 56, width: 912, height: 1000}]);
    const four = plain(gridCells(4, half, 24));
    assert.equal(four.length, 4);
    for (const [i, a] of four.entries()) {
        assert.ok(a.x >= half.x && a.y >= half.y && a.x + a.width <= half.x + half.width && a.y + a.height <= half.y + half.height);
        for (const b of four.slice(i + 1))
            assert.ok(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
    }
    const wide = plain(gridCells(3, {x: 0, y: 0, width: 1920, height: 520}, 20));
    assert.equal(new Set(wide.map(cell => cell.y)).size, 1, 'a wide zone gets one row');
    assert.deepEqual(plain(gridCells(0, half, 24)), []);
});

test('a thumbnail keeps the window proportions and is never enlarged', () => {
    const {fitInto} = context.Zones;
    assert.deepEqual(plain(fitInto(1600, 900, {x: 0, y: 0, width: 400, height: 400})), {x: 0, y: 88, width: 400, height: 225});
    assert.deepEqual(plain(fitInto(200, 100, {x: 10, y: 10, width: 400, height: 400})), {x: 110, y: 160, width: 200, height: 100});
});
