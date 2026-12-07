import assert from 'node:assert/strict';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {build} from 'esbuild';

// The Win+Shift+T helpers have no GNOME imports, so the real module runs here unchanged.
const {outputFiles} = await build({
    stdin: {resolveDir: process.cwd(), contents: "export * from './src/shortcuts/text.ts';"},
    bundle: true, write: false, format: 'iife', globalName: 'Text'});
const context = {};
runInNewContext(`${outputFiles[0].text}; globalThis.Text = Text;`, context);
const {areaBetween, chooseLanguages, cleanText, parseLanguages} = context.Text;
const plain = value => JSON.parse(JSON.stringify(value));

test('the user language comes first, then English, among the installed ones', () => {
    const installed = ['eng', 'osd', 'por', 'spa'];
    assert.equal(chooseLanguages(installed, ['pt_BR.UTF-8', 'pt_BR', 'pt', 'C']), 'por+eng');
    assert.equal(chooseLanguages(installed, ['es_ES.UTF-8', 'es_ES', 'es', 'C']), 'spa+eng');
    assert.equal(chooseLanguages(installed, ['en_US.UTF-8', 'en_US', 'en', 'C']), 'eng');
    assert.equal(chooseLanguages(installed, ['fr_FR.UTF-8', 'fr', 'C']), 'eng', 'no French data: English');
    assert.equal(chooseLanguages(['por'], ['de_DE', 'C']), 'por', 'no English: what is installed');
    assert.equal(chooseLanguages(['osd'], ['pt_BR']), '', 'osd is not a language');
    assert.equal(chooseLanguages([], ['pt_BR']), '');
});

test('tesseract --list-langs output', () => {
    assert.deepEqual(plain(parseLanguages('List of available languages in "/usr/share/tessdata/" (3):\neng\nosd\npor\n')),
        ['eng', 'osd', 'por']);
    assert.deepEqual(plain(parseLanguages('')), []);
});

test('the text is cleaned for the clipboard', () => {
    assert.equal(cleanText('  Olá, mundo  \n\n\n\nSegunda linha \n\f'), 'Olá, mundo\n\nSegunda linha');
    assert.equal(cleanText('\f\n  \n'), '');
});

test('the selection is the rectangle between the two points, in whole pixels', () => {
    assert.deepEqual(plain(areaBetween(300.4, 200, 100, 50.6)), {x: 100, y: 51, width: 200, height: 149});
    assert.deepEqual(plain(areaBetween(10, 10, 10, 10)), {x: 10, y: 10, width: 0, height: 0});
});
