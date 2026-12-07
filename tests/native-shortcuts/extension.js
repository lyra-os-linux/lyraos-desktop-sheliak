import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const UUID = 'shortcuts@lyraos.com.br';
const wait = ms => new Promise(resolve => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms,
    () => { resolve(); return GLib.SOURCE_REMOVE; }));

const testWindows = () => global.get_window_actors().map(actor => actor.meta_window)
    .filter(window => window.get_title()?.startsWith('Lyra Window Lifecycle'));

/**
 * Real Shell, real gsettings: Super+F1 lists the shortcuts in effect and follows user changes;
 * Win+Home minimizes the other windows of real GTK clients (LYRA_NATIVE_WINDOW_CLIENT) and restores them.
 */
export default class ShortcutsProbe extends Extension {
    enable() {
        if (GLib.getenv('SHELIAK_PRIVATE_NATIVE_TEST') !== '1') throw Error('Private compositor required');
        this.checks = [];
        this.run().then(() => this.report()).catch(error => this.report(error));
    }
    disable() {}
    report(error = null) {
        GLib.file_set_contents(GLib.getenv('SHELIAK_NATIVE_RESULT'), JSON.stringify({
            status: error ? 'failed' : 'passed', checks: this.checks, error: error?.stack ?? null}));
    }
    check(name, passed) {
        this.checks.push({name, passed: !!passed});
        if (!passed) throw Error(name);
    }
    async run() {
        await wait(2200);
        Main.overview.hide();
        await wait(800); // The overview holds a modal grab until its hide animation ends.
        const extension = Main.extensionManager.lookup(UUID)?.stateObj;
        this.check('shortcuts extension running', extension?.running);
        this.check('Super+F1 keybinding registered', Main.wm._allowedKeybindings?.['shortcuts-overlay-shortcut']);
        const find = label => extension.currentShortcuts().flatMap(group => group.shortcuts)
            .find(item => item.label === label)?.accelerators ?? null;

        this.check('lists GNOME close window', JSON.stringify(find('Close window')) === '["Alt + F4"]');
        this.check('lists itself as Super + F1', JSON.stringify(find('Keyboard shortcuts')) === '["Super + F1"]');

        const wm = new Gio.Settings({schema_id: 'org.gnome.desktop.wm.keybindings'});
        wm.set_strv('show-desktop', ['<Super><Shift>d']);
        this.check('follows a user change', JSON.stringify(find('Show the desktop')) === '["Shift + Super + D"]');
        wm.set_strv('show-desktop', []);
        this.check('hides an action without shortcut', find('Show the desktop') === null);
        wm.reset('show-desktop');

        const modal = Main.modalCount;
        extension.toggleShortcuts();
        await wait(400);
        this.check('Super+F1 opens a modal dialog', Main.modalCount > modal && extension.isOpen);
        extension.toggleShortcuts();
        await wait(600);
        this.check('second Super+F1 closes it', Main.modalCount === modal && !extension.isOpen);

        this.check('Win+Home keybinding registered', Main.wm._allowedKeybindings?.['minimize-other-windows-shortcut']);
        this.check('lists Win+Home', JSON.stringify(find('Minimize the other windows')) === '["Super + Home"]');
        await this.minimizeOthers(extension);

        this.check('lists the pinned apps as one line', JSON.stringify(find('Open the pinned app by its position')) === '["Super + 1…9"]');
        this.check('lists the display mode', JSON.stringify(find('Switch the display mode')) === '["Super + P"]');
        this.check('Win+Shift+T keybinding registered', Main.wm._allowedKeybindings?.['text-extractor-shortcut']);
        this.check('lists Win+Shift+T', JSON.stringify(find('Copy text from the screen')) === '["Shift + Super + T"]');
        await this.copyText(extension);

        extension.disable();
        this.check('disabled: keybindings removed', !Main.wm._allowedKeybindings?.['shortcuts-overlay-shortcut'] &&
            !Main.wm._allowedKeybindings?.['minimize-other-windows-shortcut'] &&
            !Main.wm._allowedKeybindings?.['text-extractor-shortcut']);
        extension.enable();
        this.check('re-enabled: keybindings back', Main.wm._allowedKeybindings?.['shortcuts-overlay-shortcut'] &&
            Main.wm._allowedKeybindings?.['minimize-other-windows-shortcut']);
    }
    /** Win+Shift+T on a known label: tesseract reads it and the text reaches the clipboard. */
    async copyText(extension) {
        if (!GLib.find_program_in_path('tesseract')) {
            this.check('without tesseract Win+Shift+T only warns', await extension.copyTextFromScreen(
                {x: 0, y: 0, width: 100, height: 100}) === null);
            return;
        }
        const label = new St.Label({text: 'Lyra OS 2026',
            style: 'font-size: 48px; color: black; background-color: white; padding: 24px;'});
        Main.uiGroup.add_child(label);
        label.set_position(100, 200);
        await wait(300);
        const [width, height] = label.get_size();
        try {
            const text = await extension.copyTextFromScreen({x: 100, y: 200, width, height});
            this.check(`Win+Shift+T reads the label (${JSON.stringify(text)})`, text?.includes('Lyra OS 2026'));
            const clipboard = await new Promise(resolve => St.Clipboard.get_default().get_text(
                St.ClipboardType.CLIPBOARD, (_clipboard, value) => resolve(value)));
            this.check('Win+Shift+T copies to the clipboard', clipboard === text);
        } finally {
            label.destroy();
        }
    }
    async until(predicate, message) {
        for (let i = 0; i < 80; i++) {
            if (predicate()) return;
            await wait(100);
        }
        throw Error(message);
    }
    async minimizeOthers(extension) {
        const clientPath = GLib.getenv('LYRA_NATIVE_WINDOW_CLIENT');
        if (!clientPath) throw Error('LYRA_NATIVE_WINDOW_CLIENT required');
        const appPath = `${GLib.get_user_data_dir()}/applications/org.lyraos.WindowLifecycle.desktop`;
        GLib.mkdir_with_parents(GLib.path_get_dirname(appPath), 0o700);
        GLib.file_set_contents(appPath, '[Desktop Entry]\nType=Application\nName=Lyra Window Lifecycle\nExec=/usr/bin/true\n');
        await this.until(() => Shell.AppSystem.get_default().lookup_app('org.lyraos.WindowLifecycle.desktop'),
            'desktop entry did not reach the Shell app registry');
        const client = Gio.Subprocess.new(['/usr/bin/python3', clientPath],
            Gio.SubprocessFlags.STDIN_PIPE | Gio.SubprocessFlags.STDOUT_SILENCE);
        const input = new Gio.DataOutputStream({base_stream: client.get_stdin_pipe()});
        try {
            input.put_string('OPEN 3\n', null);
            await this.until(() => testWindows().length === 3 && testWindows().every(window => window.showing_on_its_workspace()),
                'GTK windows did not map');
            await wait(300);
            const [focus, ...others] = testWindows();
            focus.activate(global.get_current_time());
            await this.until(() => global.display.focus_window === focus, 'focus did not move');

            extension.minimizeOthers();
            await wait(300);
            this.check('Win+Home minimizes the other windows', others.every(window => window.minimized));
            this.check('Win+Home keeps the focused window', !focus.minimized && global.display.focus_window === focus);

            extension.minimizeOthers();
            await wait(300);
            this.check('second Win+Home restores them', testWindows().every(window => !window.minimized));
            this.check('focus stays on the same window', global.display.focus_window === focus);

            extension.minimizeOthers();
            await wait(300);
            others[0].unminimize();
            extension.minimizeOthers();
            await wait(300);
            this.check('restores only what is still minimized', testWindows().every(window => !window.minimized));
        } finally {
            input.put_string('QUIT\n', null);
            await this.until(() => testWindows().length === 0, 'GTK windows did not close');
        }
    }
}
