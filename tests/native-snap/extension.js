import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const UUID = 'snap@lyraos.com.br';
const wait = ms => new Promise(resolve => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms,
    () => { resolve(); return GLib.SOURCE_REMOVE; }));
const testWindows = () => global.get_window_actors().map(actor => actor.meta_window)
    .filter(window => window.get_title()?.startsWith('Lyra Window Lifecycle'));
const rect = window => { const r = window.get_frame_rect(); return {x: r.x, y: r.y, width: r.width, height: r.height}; };

/**
 * Real Shell, real GTK windows (LYRA_NATIVE_WINDOW_CLIENT): Win+arrows snap to halves
 * and quarters of the work area as in Windows 11, and restore the size from before.
 */
export default class SnapProbe extends Extension {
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
    /** A virtual mouse drags the window by its GTK header bar, like a user. */
    async drag(window, toX, toY, during = null) {
        const seat = Clutter.get_default_backend().get_default_seat();
        this.pointer ??= seat.create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
        const now = () => GLib.get_monotonic_time();
        const frame = window.get_frame_rect();
        let [x, y] = [frame.x + 60, frame.y + 16];
        this.pointer.notify_absolute_motion(now(), x, y);
        await wait(150);
        let grab = false;
        const id = global.display.connect('grab-op-begin', () => { grab = true; });
        this.pointer.notify_button(now(), Clutter.BUTTON_PRIMARY, Clutter.ButtonState.PRESSED);
        await wait(300);
        global.display.disconnect(id);
        if (!grab) {
            // The headless compositor has no client-side move from the GTK header bar:
            // start the same Mutter move grab GTK would ask for (xdg_toplevel.move).
            this.checks.push({name: 'info: header bar press did not start a move; using begin_grab_op', passed: true});
            window.begin_grab_op(Meta.GrabOp.MOVING, seat.get_pointer(), null, global.get_current_time(), null);
            await wait(150);
        }
        const steps = 30;
        const [dx, dy] = [(toX - x) / steps, (toY - y) / steps];
        for (let i = 0; i < steps; i++) {
            x += dx;
            y += dy;
            this.pointer.notify_absolute_motion(now(), x, y);
            await wait(16);
        }
        this.pointer.notify_absolute_motion(now(), toX, toY);
        await wait(400);
        during?.();
        this.pointer.notify_button(now(), Clutter.BUTTON_PRIMARY, Clutter.ButtonState.RELEASED);
        await wait(900);
    }
    async dragging(extension, window, area) {
        const monitor = Main.layoutManager.monitors[window.get_monitor()];
        const half = Math.floor(area.width / 2);
        const top = Math.floor(area.height / 2);
        const rect = () => { const r = window.get_frame_rect(); return {x: r.x, y: r.y, width: r.width, height: r.height}; };
        const near = (name, expected) => {
            const actual = rect();
            this.check(`${name} ${JSON.stringify(actual)}`, ['x', 'y', 'width', 'height']
                .every(key => Math.abs(actual[key] - expected[key]) <= 2));
        };
        window.move_resize_frame(true, area.x + 300, area.y + 200, 400, 300);
        await wait(500);
        const before = rect();
        let grabbed = false;
        const id = global.display.connect('grab-op-begin', () => { grabbed = true; });
        try {
            await this.drag(window, monitor.x + monitor.width - 3, monitor.y + monitor.height - 3,
                () => this.check(`dragging to the bottom-right corner shows its quarter (${extension.drag.corner}; ` +
                    `grab ${grabbed}, pointer ${global.get_pointer().slice(0, 2)}, window ${JSON.stringify(rect())})`,
                    extension.drag.corner === 'bottom-right' && extension.drag._preview?.visible &&
                    !Main.wm._tilePreview?.visible));
        } finally {
            global.display.disconnect(id);
        }
        this.check('the drag is a Mutter move grab', grabbed);
        this.check('the quarter preview is gone after the drop', !extension.drag._preview);
        near('dropped in the bottom-right corner: that quarter',
            {x: area.x + half, y: area.y + top, width: area.width - half, height: area.height - top});
        this.check('state bottom-right', extension.snapper.stateOf(window) === 'bottom-right');
        extension.press('left');
        await wait(500);
        near('Win+Left after the drop: bottom-left quarter',
            {x: area.x, y: area.y + top, width: half, height: area.height - top});
        extension.press('up');
        await wait(500);
        extension.press('right');
        await wait(500);
        near('Win+Up, Win+Right: size from before the drag', before);

        // The left edge, away from the corners: GNOME's own half, then Win+Up goes on to the quarter.
        const start = rect();
        await this.drag(window, monitor.x + 1, monitor.y + Math.floor(monitor.height / 2));
        near('dropped on the left edge: the GNOME half', {x: area.x, y: area.y, width: half, height: area.height});
        this.check('the GNOME half counts as left', extension.snapper.stateOf(window) === 'left');
        extension.press('up');
        await wait(500);
        near('Win+Up on the GNOME half: top-left quarter', {x: area.x, y: area.y, width: half, height: top});
        extension.press('down');
        await wait(500);
        extension.press('right');
        await wait(500);
        near('and back to the size from before the drag', start);
    }
    async type(...keyvals) {
        const seat = Clutter.get_default_backend().get_default_seat();
        this.keyboard ??= seat.create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
        for (const keyval of keyvals) {
            this.keyboard.notify_keyval(GLib.get_monotonic_time(), keyval, Clutter.KeyState.PRESSED);
            this.keyboard.notify_keyval(GLib.get_monotonic_time(), keyval, Clutter.KeyState.RELEASED);
            await wait(150);
        }
        await wait(500);
    }
    async click(actor) {
        const seat = Clutter.get_default_backend().get_default_seat();
        this.pointer ??= seat.create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
        const [x, y] = actor.get_transformed_position();
        const [width, height] = actor.get_transformed_size();
        this.pointer.notify_absolute_motion(GLib.get_monotonic_time(), x + width / 2, y + height / 2);
        await wait(150);
        this.pointer.notify_button(GLib.get_monotonic_time(), Clutter.BUTTON_PRIMARY, Clutter.ButtonState.PRESSED);
        await wait(80);
        this.pointer.notify_button(GLib.get_monotonic_time(), Clutter.BUTTON_PRIMARY, Clutter.ButtonState.RELEASED);
        await wait(600);
    }
    /** Win+Z: thumbnails of the layouts; digits, a click and Esc, with a virtual keyboard and mouse. */
    async layouts(extension, window, area) {
        const rect = () => { const r = window.get_frame_rect(); return {x: r.x, y: r.y, width: r.width, height: r.height}; };
        const near = (name, expected) => {
            const actual = rect();
            this.check(`${name} ${JSON.stringify(actual)}`, ['x', 'y', 'width', 'height']
                .every(key => Math.abs(actual[key] - expected[key]) <= 2));
        };
        window.move_resize_frame(true, area.x + 250, area.y + 180, 420, 280);
        await wait(500);
        window.activate(global.get_current_time());
        const before = rect();
        const third = Math.round(area.width / 3);
        const twoThirds = Math.round(area.width * 2 / 3);

        const modal = Main.modalCount;
        extension.toggleLayouts();
        await wait(300);
        this.check('Win+Z opens the layouts', extension.layouts.isOpen && Main.modalCount > modal);
        this.check('five layouts with 2, 2, 3, 3 and 4 zones',
            JSON.stringify(extension.layouts._zones.map(zones => zones.length)) === '[2,2,3,3,4]');
        await this.type(Clutter.KEY_2, Clutter.KEY_1);
        this.check('typing 2 then 1 closes the layouts', !extension.layouts.isOpen && Main.modalCount === modal);
        near('layout 2, zone 1: two thirds on the left', {x: area.x, y: area.y, width: twoThirds, height: area.height});

        extension.toggleLayouts();
        await wait(300);
        await this.click(extension.layouts._zones[2][1]);
        this.check('a click on a zone closes the layouts', !extension.layouts.isOpen);
        near('click on layout 3, zone 2: the middle third',
            {x: area.x + third, y: area.y, width: twoThirds - third, height: area.height});
        this.check('a third is not a Win+arrows snap', extension.snapper.stateOf(window) === 'normal');
        extension.press('left');
        await wait(500);
        extension.press('right');
        await wait(500);
        near('Win+Left, Win+Right from the third: size from before Win+Z', before);

        extension.toggleLayouts();
        await wait(300);
        await this.type(Clutter.KEY_5, Clutter.KEY_4);
        near('layout 5, zone 4: bottom-right quarter', {x: area.x + Math.floor(area.width / 2),
            y: area.y + Math.floor(area.height / 2), width: area.width - Math.floor(area.width / 2),
            height: area.height - Math.floor(area.height / 2)});
        this.check('the quarter from Win+Z counts for Win+arrows', extension.snapper.stateOf(window) === 'bottom-right');

        extension.toggleLayouts();
        await wait(300);
        await this.type(Clutter.KEY_Escape);
        this.check('Esc closes the layouts without moving the window', !extension.layouts.isOpen &&
            Main.modalCount === modal && extension.snapper.stateOf(window) === 'bottom-right');
        // Bottom-right quarter, Win+Up: right half; Win+Left (inward): the size from before.
        extension.press('up');
        await wait(500);
        extension.press('left');
        await wait(500);
        near('and back to the size from before Win+Z', before);
    }
    /** Snap Assist with three real GTK windows: Win+Left, Win+Z, a click, Enter, Esc and the off switch. */
    async assist(extension, clientPath) {
        const client = Gio.Subprocess.new(['/usr/bin/python3', clientPath],
            Gio.SubprocessFlags.STDIN_PIPE | Gio.SubprocessFlags.STDOUT_SILENCE);
        const input = new Gio.DataOutputStream({base_stream: client.get_stdin_pipe()});
        const rect = window => { const r = window.get_frame_rect(); return {x: r.x, y: r.y, width: r.width, height: r.height}; };
        const near = (name, window, expected) => {
            const actual = rect(window);
            this.check(`${name} ${JSON.stringify(actual)}`, ['x', 'y', 'width', 'height']
                .every(key => Math.abs(actual[key] - expected[key]) <= 2));
        };
        try {
            input.put_string('OPEN 3\n', null);
            await this.until(() => testWindows().length === 3 && testWindows().every(window => window.showing_on_its_workspace()),
                'GTK windows did not map');
            await wait(400);
            const [a, b, c] = testWindows();
            const area = Main.layoutManager.getWorkAreaForMonitor(a.get_monitor());
            const half = Math.floor(area.width / 2);
            const top = Math.floor(area.height / 2);
            const modal = Main.modalCount;
            const activate = async window => {
                window.activate(global.get_current_time());
                await this.until(() => global.display.focus_window === window, 'focus did not move');
            };

            await activate(a);
            extension.press('left');
            await wait(500);
            this.check('Win+Left opens Snap Assist in the right half', extension.assist.isOpen && extension.assist.zone === 1);
            this.check('it offers the two other windows', extension.assist.offered.length === 2 &&
                extension.assist.offered.includes(b) && extension.assist.offered.includes(c));
            if (GLib.getenv('LYRA_SNAP_SCREENSHOT')) await this.screenshot(GLib.getenv('LYRA_SNAP_SCREENSHOT'));
            await this.click(extension.assist.items[extension.assist.offered.indexOf(b)]);
            near('the clicked window takes the right half', b, {x: area.x + half, y: area.y, width: area.width - half, height: area.height});
            near('the first window stays in the left half', a, {x: area.x, y: area.y, width: half, height: area.height});
            this.check('halves done: Snap Assist closes', !extension.assist.isOpen && Main.modalCount === modal);
            this.check('the chosen half counts for Win+arrows', extension.snapper.stateOf(b) === 'right');

            await activate(c);
            extension.toggleLayouts();
            await wait(300);
            await this.type(Clutter.KEY_5, Clutter.KEY_1);
            this.check('Win+Z quarters: Snap Assist offers the top-right quarter', extension.assist.isOpen &&
                extension.assist.zone === 1 && extension.assist.offered.length === 2);
            const first = extension.assist.offered[0];
            await this.type(Clutter.KEY_Return);
            near('Enter: the focused thumbnail takes the top-right quarter', first,
                {x: area.x + half, y: area.y, width: area.width - half, height: top});
            this.check('then the bottom-left quarter is offered with the last window', extension.assist.isOpen &&
                extension.assist.zone === 2 && extension.assist.offered.length === 1);
            const last = extension.assist.offered[0];
            const lastBefore = rect(last);
            await this.type(Clutter.KEY_Escape);
            this.check('Esc stops Snap Assist', !extension.assist.isOpen && Main.modalCount === modal);
            near('and leaves the last window where it was', last, lastBefore);

            const settings = extension.getSettings('org.gnome.shell.extensions.sheliak');
            settings.set_boolean('snap-assist', false);
            a.move_resize_frame(true, area.x + 300, area.y + 200, 400, 300);
            await wait(400);
            await activate(a);
            extension.press('right');
            await wait(500);
            this.check('turned off: no Snap Assist', !extension.assist.isOpen);
            settings.reset('snap-assist');
        } finally {
            input.put_string('QUIT\n', null);
            await this.until(() => testWindows().length === 0, 'GTK windows did not close');
        }
    }
    async screenshot(path) {
        const stream = Gio.File.new_for_path(path).replace(null, false, Gio.FileCreateFlags.NONE, null);
        const shooter = new Shell.Screenshot();
        await new Promise(resolve => shooter.screenshot_stage_to_content((_obj, res) => {
            const [content] = shooter.screenshot_stage_to_content_finish(res);
            Shell.Screenshot.composite_to_stream(content.get_texture(), 0, 0, -1, -1, 1, null, 0, 0, 1, stream,
                () => { stream.close(null); resolve(); });
        }));
    }
    async until(predicate, message) {
        for (let i = 0; i < 80; i++) {
            if (predicate()) return;
            await wait(100);
        }
        throw Error(message);
    }
    async run() {
        await wait(2200);
        Main.overview.hide();
        await wait(800);
        const extension = Main.extensionManager.lookup(UUID)?.stateObj;
        this.check('snap extension running', extension?.running);
        const mutterHasArrows = new Gio.Settings({schema_id: 'org.gnome.mutter.keybindings'})
            .get_strv('toggle-tiled-left').includes('<Super>Left');
        this.checks.push({name: `info: Mutter still binds Super+Left here: ${mutterHasArrows}`, passed: true});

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
            input.put_string('OPEN 1\n', null);
            await this.until(() => testWindows().length === 1 && testWindows()[0].showing_on_its_workspace(),
                'GTK window did not map');
            await wait(400);
            const [window] = testWindows();
            window.activate(global.get_current_time());
            await this.until(() => global.display.focus_window === window, 'focus did not move');
            const area = Main.layoutManager.getWorkAreaForMonitor(window.get_monitor());
            const half = Math.floor(area.width / 2);
            const top = Math.floor(area.height / 2);
            const before = rect(window);
            const press = async direction => { extension.press(direction); await wait(500); };
            const at = (name, expected) => {
                const actual = rect(window);
                this.check(`${name} ${JSON.stringify(actual)}`, Math.abs(actual.x - expected.x) <= 2 &&
                    Math.abs(actual.y - expected.y) <= 2 && Math.abs(actual.width - expected.width) <= 2 &&
                    Math.abs(actual.height - expected.height) <= 2);
            };

            await press('left');
            at('Win+Left: left half', {x: area.x, y: area.y, width: half, height: area.height});
            this.check('state left', extension.snapper.stateOf(window) === 'left');
            await press('up');
            at('Win+Up: top-left quarter', {x: area.x, y: area.y, width: half, height: top});
            await press('right');
            at('Win+Right: top-right quarter', {x: area.x + half, y: area.y, width: area.width - half, height: top});
            await press('down');
            at('Win+Down: right half', {x: area.x + half, y: area.y, width: area.width - half, height: area.height});
            await press('left');
            at('Win+Left from the right half: size from before', before);
            this.check('state normal after restore', extension.snapper.stateOf(window) === 'normal');

            await press('up');
            this.check('Win+Up maximizes', window.get_maximized() === Meta.MaximizeFlags.BOTH);
            await press('down');
            this.check('Win+Down restores', !window.get_maximized());
            at('restored to the size from before', before);

            await press('left');
            window.move_frame(true, area.x + 200, area.y + 150);
            await wait(300);
            this.check('moved by the user: normal again', extension.snapper.stateOf(window) === 'normal');

            await this.dragging(extension, window, area);
            await this.layouts(extension, window, area);

            await press('down');
            this.check('Win+Down on a normal window minimizes', window.minimized);
        } finally {
            input.put_string('QUIT\n', null);
            await this.until(() => testWindows().length === 0, 'GTK window did not close');
        }

        await this.assist(extension, clientPath);

        extension.disable();
        this.check('disabled: keybindings removed', !Main.wm._allowedKeybindings?.['snap-left-shortcut']);
    }
}
