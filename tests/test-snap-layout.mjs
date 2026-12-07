import assert from 'node:assert/strict';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {build} from 'esbuild';

// The snap rules have no GNOME imports, so the real module runs here unchanged.
const {outputFiles} = await build({
    stdin: {resolveDir: process.cwd(), contents: "export * from './src/snap/layout.ts';"},
    bundle: true, write: false, format: 'iife', globalName: 'Snap'});
const context = {};
runInNewContext(`${outputFiles[0].text}; globalThis.Snap = Snap;`, context);
const {fitRect, next, snapRect, stillSnapped} = context.Snap;
const plain = value => JSON.parse(JSON.stringify(value));
const step = (state, direction) => plain(next(state, direction));

test('a normal window: halves, maximize and minimize', () => {
    assert.deepEqual(step('normal', 'left'), {kind: 'snap', snap: 'left'});
    assert.deepEqual(step('normal', 'right'), {kind: 'snap', snap: 'right'});
    assert.deepEqual(step('normal', 'up'), {kind: 'maximize'});
    assert.deepEqual(step('normal', 'down'), {kind: 'minimize'});
});

test('a maximized window: restore with down, halves with the sides', () => {
    assert.deepEqual(step('maximized', 'down'), {kind: 'restore'});
    assert.deepEqual(step('maximized', 'up'), {kind: 'none'});
    assert.deepEqual(step('maximized', 'left'), {kind: 'snap', snap: 'left'});
});

test('a half: quarters up and down, restore inward, next monitor outward', () => {
    assert.deepEqual(step('left', 'up'), {kind: 'snap', snap: 'top-left'});
    assert.deepEqual(step('left', 'down'), {kind: 'snap', snap: 'bottom-left'});
    assert.deepEqual(step('left', 'right'), {kind: 'restore'});
    assert.deepEqual(step('left', 'left'), {kind: 'monitor', direction: 'left', snap: 'right'});
    assert.deepEqual(step('right', 'up'), {kind: 'snap', snap: 'top-right'});
    assert.deepEqual(step('right', 'left'), {kind: 'restore'});
    assert.deepEqual(step('right', 'right'), {kind: 'monitor', direction: 'right', snap: 'left'});
});

test('a quarter: back to the half, across to the other quarter, out at the edges', () => {
    assert.deepEqual(step('top-left', 'down'), {kind: 'snap', snap: 'left'});
    assert.deepEqual(step('top-left', 'up'), {kind: 'maximize'});
    assert.deepEqual(step('top-left', 'right'), {kind: 'snap', snap: 'top-right'});
    assert.deepEqual(step('top-left', 'left'), {kind: 'monitor', direction: 'left', snap: 'top-right'});
    assert.deepEqual(step('bottom-right', 'up'), {kind: 'snap', snap: 'right'});
    assert.deepEqual(step('bottom-right', 'down'), {kind: 'minimize'});
    assert.deepEqual(step('bottom-right', 'left'), {kind: 'snap', snap: 'bottom-left'});
    assert.deepEqual(step('bottom-right', 'right'), {kind: 'monitor', direction: 'right', snap: 'bottom-left'});
});

test('the Windows 11 sequence Win+Left, Win+Up, Win+Right, Win+Down', () => {
    let state = 'normal';
    const states = [];
    for (const direction of ['left', 'up', 'right', 'down']) {
        state = next(state, direction).snap;
        states.push(state);
    }
    assert.deepEqual(states, ['left', 'top-left', 'top-right', 'right']);
});

test('snaps cover the work area without gaps, the extra pixel right and below', () => {
    const area = {x: 0, y: 32, width: 1921, height: 1047};
    assert.deepEqual(plain(snapRect(area, 'left')), {x: 0, y: 32, width: 960, height: 1047});
    assert.deepEqual(plain(snapRect(area, 'right')), {x: 960, y: 32, width: 961, height: 1047});
    assert.deepEqual(plain(snapRect(area, 'top-left')), {x: 0, y: 32, width: 960, height: 523});
    assert.deepEqual(plain(snapRect(area, 'bottom-left')), {x: 0, y: 555, width: 960, height: 524});
    assert.deepEqual(plain(snapRect(area, 'bottom-right')), {x: 960, y: 555, width: 961, height: 524});
    const second = {x: 1920, y: 0, width: 1280, height: 1024};
    assert.deepEqual(plain(snapRect(second, 'top-right')), {x: 2560, y: 0, width: 640, height: 512});
});

test('a window moved or resized by the user no longer counts as snapped', () => {
    const half = {x: 0, y: 32, width: 960, height: 1047};
    assert.equal(stillSnapped(half, half), true);
    assert.equal(stillSnapped({...half, width: 948, height: 1030}, half), true, 'terminal rounded to cells');
    assert.equal(stillSnapped({...half, x: 40}, half), false, 'moved');
    assert.equal(stillSnapped({...half, width: 700}, half), false, 'resized');
    assert.equal(stillSnapped({...half, width: 1100}, half), false, 'larger');
});

test('the saved size is fitted into the work area', () => {
    const area = {x: 0, y: 32, width: 1280, height: 768};
    assert.deepEqual(plain(fitRect({x: 100, y: 100, width: 800, height: 600}, area)),
        {x: 100, y: 100, width: 800, height: 600});
    assert.deepEqual(plain(fitRect({x: 1000, y: 0, width: 800, height: 900}, area)),
        {x: 480, y: 32, width: 800, height: 768});
});

test('the corners of a monitor snap to quarters, the edges do not', () => {
    const {cornerAt} = context.Snap;
    const monitor = {x: 0, y: 0, width: 1920, height: 1080};
    assert.equal(cornerAt(5, 5, monitor, []), 'top-left');
    assert.equal(cornerAt(1919, 0, monitor, []), 'top-right');
    assert.equal(cornerAt(0, 1079, monitor, []), 'bottom-left');
    assert.equal(cornerAt(1900, 1060, monitor, []), 'bottom-right');
    assert.equal(cornerAt(5, 500, monitor, []), null, 'left edge: the GNOME half');
    assert.equal(cornerAt(900, 3, monitor, []), null, 'top edge: GNOME maximizes');
    assert.equal(cornerAt(40, 40, monitor, []), null);
    assert.equal(cornerAt(2000, 5, monitor, []), null, 'outside the monitor');
});

test('a corner next to another monitor is a way across, not a corner', () => {
    const {cornerAt} = context.Snap;
    const left = {x: 0, y: 0, width: 1920, height: 1080};
    const right = {x: 1920, y: 0, width: 1280, height: 1024};
    assert.equal(cornerAt(1915, 5, left, [right]), null, 'top-right of the left screen touches the right one');
    assert.equal(cornerAt(5, 5, left, [right]), 'top-left');
    assert.equal(cornerAt(1915, 1075, left, [right]), 'bottom-right', 'below the shorter screen');
    assert.equal(cornerAt(1925, 5, right, [left]), null);
    assert.equal(cornerAt(3195, 5, right, [left]), 'top-right');
});

test('a window GNOME tiled to the edge counts as that half', () => {
    const {halfOf} = context.Snap;
    const area = {x: 0, y: 32, width: 1920, height: 1048};
    assert.equal(halfOf({x: 0, y: 32, width: 960, height: 1048}, area), 'left');
    assert.equal(halfOf({x: 960, y: 32, width: 960, height: 1048}, area), 'right');
    assert.equal(halfOf({x: 0, y: 32, width: 1920, height: 1048}, area), null);
    assert.equal(halfOf({x: 0, y: 32, width: 700, height: 1048}, area), null, 'resized by the user');
});
