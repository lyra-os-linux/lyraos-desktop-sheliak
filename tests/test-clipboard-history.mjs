import assert from 'node:assert/strict';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {build} from 'esbuild';

// The history has no GNOME imports, so the real module runs here unchanged.
const {outputFiles} = await build({
    stdin: {resolveDir: process.cwd(), contents: "export * from './src/clipboard/history.ts';"},
    bundle: true, write: false, format: 'iife', globalName: 'History'});
const context = {console};
runInNewContext(`${outputFiles[0].text}; globalThis.History = History;`, context);
const {ClipboardHistory, HISTORY_LIMIT, MAX_TEXT_LENGTH, preview} = context.History;
const texts = history => Array.from(history.entries, entry => entry.text);

test('newest copy first, repeated copy moves to the top', () => {
    const history = new ClipboardHistory();
    history.add('a'); history.add('b'); history.add('a');
    assert.deepEqual(texts(history), ['a', 'b']);
    assert.equal(history.add('a'), false, 'same text already on top is ignored');
});

test('password manager copies, empty and oversized text are never recorded', () => {
    const history = new ClipboardHistory();
    assert.equal(history.add('s3cret', ['text/plain', 'x-kde-passwordManagerHint']), false);
    assert.equal(history.add(''), false);
    assert.equal(history.add('   \n'), false);
    assert.equal(history.add(null), false);
    assert.equal(history.add('x'.repeat(MAX_TEXT_LENGTH + 1)), false);
    assert.deepEqual(texts(history), []);
});

test('keeps 25 unpinned entries; pinned ones survive the limit and "clear all"', () => {
    const history = new ClipboardHistory();
    history.add('pinned');
    history.setPinned(history.entries[0].id, true);
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) history.add(`item ${i}`);
    assert.equal(history.entries.length, HISTORY_LIMIT + 1);
    assert.ok(texts(history).includes('pinned'));
    assert.ok(!texts(history).includes('item 0'));
    history.clearUnpinned();
    assert.deepEqual(texts(history), ['pinned']);
    history.reset();
    assert.deepEqual(texts(history), []);
});

test('a re-copied pinned entry keeps its pin; remove deletes one entry', () => {
    const history = new ClipboardHistory();
    history.add('a'); history.add('b');
    history.setPinned(history.entries[1].id, true);
    history.add('a');
    assert.equal(history.entries[0].text, 'a');
    assert.equal(history.entries[0].pinned, true);
    history.remove(history.entries[1].id);
    assert.deepEqual(texts(history), ['a']);
});

test('listeners hear changes, and a failing listener does not stop the others', () => {
    const history = new ClipboardHistory();
    let calls = 0;
    const errors = [];
    context.console = {error: message => errors.push(message)};
    history.subscribe(() => { throw new Error('boom'); });
    const unsubscribe = history.subscribe(() => calls++);
    history.add('a');
    unsubscribe();
    history.add('b');
    assert.equal(calls, 1);
    context.console = console;
});

test('preview is one line and cut with an ellipsis', () => {
    assert.equal(preview('  one\n\ttwo  '), 'one two');
    assert.equal(preview('abcdef', 4), 'abc…');
});
