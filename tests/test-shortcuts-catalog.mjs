import assert from 'node:assert/strict';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';
import {build} from 'esbuild';

// The catalog has no GNOME imports, so the real module runs here unchanged.
const {outputFiles} = await build({
    stdin: {resolveDir: process.cwd(), contents: "export * from './src/shortcuts/catalog.ts';"},
    bundle: true, write: false, format: 'iife', globalName: 'Catalog'});
const context = {console};
runInNewContext(`${outputFiles[0].text}; globalThis.Catalog = Catalog;`, context);
const {catalog, collect, filterGroups, formatAccelerator} = context.Catalog;
const _ = text => text;
const plain = value => JSON.parse(JSON.stringify(value));

test('accelerators become readable text with a fixed modifier order', () => {
    assert.equal(formatAccelerator('<Super><Shift>s', _), 'Shift + Super + S');
    assert.equal(formatAccelerator('<Super>v', _), 'Super + V');
    assert.equal(formatAccelerator('<Control><Alt>Left', _), 'Ctrl + Alt + ←');
    assert.equal(formatAccelerator('<Primary><Shift>Escape', _), 'Ctrl + Shift + Esc');
    assert.equal(formatAccelerator('<Super>Page_Up', _), 'Super + Page Up');
    assert.equal(formatAccelerator('Print', _), 'PrtSc');
    assert.equal(formatAccelerator('<Alt>F4', _), 'Alt + F4');
    assert.equal(formatAccelerator('<Super>F1', _), 'Super + F1');
    assert.equal(formatAccelerator('<Super>space', _), 'Super + Space');
    assert.equal(formatAccelerator('<Alt>Above_Tab', _), 'Alt + Key above Tab');
    assert.equal(formatAccelerator('Super', _), 'Super', 'mutter overlay-key');
    assert.equal(formatAccelerator('Super_L', _), 'Super');
});

test('empty, disabled and media-key accelerators are left out', () => {
    for (const value of ['', '  ', 'disabled', 'XF86Keyboard', '<Super>'])
        assert.equal(formatAccelerator(value, _), null, JSON.stringify(value));
});

test('collect keeps the current values and drops actions without a shortcut', () => {
    const values = {
        'toggle-message-tray': ['<Super>m'], 'logout': [''], 'switch-windows': [],
        'show-desktop': ['<Super><Shift>d'], 'clipboard-history-shortcut': ['<Super>v'],
        'switch-input-source': ['<Super>space', 'XF86Keyboard'],
    };
    const groups = plain(collect(catalog(_), entry => values[entry.key] ?? null,
        [{name: 'Terminal', binding: '<Control><Alt>t'}, {name: '  ', binding: '<Super>t'},
            {name: 'Off', binding: ''}], _));
    const byTitle = Object.fromEntries(groups.map(group => [group.title, group.shortcuts]));
    assert.deepEqual(groups.map(group => group.title), ['System', 'Windows', 'Lyra', 'Custom']);
    assert.deepEqual(byTitle.System, [
        {label: 'Show notifications', accelerators: ['Super + M']},
        {label: 'Switch keyboard layout', accelerators: ['Super + Space']},
    ]);
    assert.deepEqual(byTitle.Windows, [{label: 'Show the desktop', accelerators: ['Shift + Super + D']}],
        'the user value wins and empty actions are hidden');
    assert.deepEqual(byTitle.Lyra, [{label: 'Clipboard history', accelerators: ['Super + V']}]);
    assert.deepEqual(byTitle.Custom, [
        {label: 'Terminal', accelerators: ['Ctrl + Alt + T']},
        {label: 'Unnamed shortcut', accelerators: ['Super + T']},
    ]);
});

test('duplicated accelerators are shown once', () => {
    const groups = plain(collect(catalog(_), entry => entry.key === 'close' ? ['<Alt>F4', '<Mod1>F4'] : null, [], _));
    assert.deepEqual(groups, [{title: 'Windows', shortcuts: [{label: 'Close window', accelerators: ['Alt + F4']}]}]);
});

test('search matches action, group and key, ignoring case and accents', () => {
    const groups = [
        {title: 'Capturas de tela', shortcuts: [{label: 'Gravar a tela', accelerators: ['Ctrl + Alt + Shift + R']}]},
        {title: 'Janelas', shortcuts: [
            {label: 'Fechar a janela', accelerators: ['Alt + F4']},
            {label: 'Mostrar a área de trabalho', accelerators: ['Super + D']},
        ]},
    ];
    assert.deepEqual(plain(filterGroups(groups, 'CAPTURA')).map(group => group.title), ['Capturas de tela']);
    assert.deepEqual(plain(filterGroups(groups, 'area trabalho'))[0].shortcuts.map(item => item.label),
        ['Mostrar a área de trabalho']);
    assert.deepEqual(plain(filterGroups(groups, 'f4'))[0].shortcuts.map(item => item.label), ['Fechar a janela']);
    assert.deepEqual(plain(filterGroups(groups, 'nada disso')), []);
    assert.equal(filterGroups(groups, '  ').length, 2);
});

test('every catalog entry points to a schema key and the Lyra ones to their component', () => {
    const entries = catalog(_).flatMap(group => group.entries);
    assert.equal(new Set(entries.map(entry => `${entry.schema} ${entry.key}`)).size, entries.length);
    const lyra = entries.filter(entry => entry.schema === 'org.gnome.shell.extensions.sheliak');
    assert.deepEqual(plain(lyra.map(entry => [entry.key, entry.extension])), [
        ['minimize-other-windows-shortcut', 'shortcuts@lyraos.com.br'],
        ['clipboard-history-shortcut', 'clipboard@lyraos.com.br'],
        ['shortcuts-overlay-shortcut', 'shortcuts@lyraos.com.br'],
    ]);
});
