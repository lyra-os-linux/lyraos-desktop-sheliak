import GLib from 'gi://GLib';
import St from 'gi://St';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const UUID = 'clipboard@lyraos.com.br';
const wait = ms => new Promise(resolve => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms,
    () => { resolve(); return GLib.SOURCE_REMOVE; }));

/** Real Shell, real clipboard: copies land in the history, Win+V opens it, disable forgets it. */
export default class ClipboardProbe extends Extension {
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
    async copy(text) {
        St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD, text);
        await wait(250);
    }
    async run() {
        await wait(2200);
        Main.overview.hide();
        const extension = Main.extensionManager.lookup(UUID)?.stateObj;
        this.check('clipboard extension running', extension?.running);
        const texts = () => extension.history.entries.map(entry => entry.text);
        this.check('Win+V keybinding registered', Main.wm._allowedKeybindings?.['clipboard-history-shortcut']);

        await this.copy('alpha');
        await this.copy('beta');
        St.Clipboard.get_default().set_text(St.ClipboardType.PRIMARY, 'primary only');
        await wait(250);
        this.check('copies recorded newest first, PRIMARY ignored',
            JSON.stringify(texts()) === JSON.stringify(['beta', 'alpha']));

        const modal = Main.modalCount;
        extension.toggleHistory();
        await wait(400);
        this.check('Win+V opens a modal dialog', Main.modalCount > modal);
        extension.toggleHistory();
        await wait(600);
        this.check('second Win+V closes it', Main.modalCount === modal);

        extension.disable();
        this.check('disabled: history forgotten', !extension.running && texts().length === 0);
        this.check('disabled: keybinding removed', !Main.wm._allowedKeybindings?.['clipboard-history-shortcut']);
        extension.enable();
        await this.copy('gamma');
        this.check('re-enabled: records again', JSON.stringify(texts()) === JSON.stringify(['gamma']));
    }
}
