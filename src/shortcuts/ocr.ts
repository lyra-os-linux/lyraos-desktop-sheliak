import Clutter from 'gi://Clutter';
import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';
import {Area, areaBetween, chooseLanguages, cleanText, parseLanguages} from './text.js';

Gio._promisify(Gio.Subprocess.prototype, 'communicate_utf8_async', 'communicate_utf8_finish');
// The Shell already does this in ui/screenshot.js; GJS ignores a second call.
Gio._promisify(Shell.Screenshot.prototype, 'screenshot_area', 'screenshot_area_finish');

/** Areas smaller than this, in pixels, are a click, not a selection. */
const MIN_SIZE = 4;
/** Screen text is small for tesseract: the capture is enlarged before reading. */
const SCALE = 2;

/**
 * Win+Shift+T, like the PowerToys Text Extractor: drag a rectangle over the
 * screen, the text inside it is read with tesseract and copied to the
 * clipboard. Nothing is kept on disk.
 */
export class TextExtractor {
    private _busy = false;
    private _cancel: (() => void) | null = null;

    get busy(): boolean { return this._busy; }

    /** Opens the selection; for native tests, `area` skips it. */
    async run(area?: Area): Promise<string | null> {
        if (this._busy) return null;
        this._busy = true;
        try {
            const program = GLib.find_program_in_path('tesseract');
            if (!program) {
                Main.notifyError(_('Could not copy text from the screen'),
                    _('Text recognition is not installed (tesseract-ocr).'));
                return null;
            }
            const languages = chooseLanguages(parseLanguages(await this._output([program, '--list-langs'])),
                GLib.get_language_names());
            if (!languages) {
                Main.notifyError(_('Could not copy text from the screen'),
                    _('No text recognition language is installed.'));
                return null;
            }
            const selected = area ?? await this._select();
            if (!selected) return null;
            const text = await this._read(program, languages, selected);
            if (!text) {
                Main.notify(_('No text found'), _('Select an area with text and try again.'));
                return '';
            }
            St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD, text);
            Main.notify(_('Text copied'), text.length > 120 ? `${text.slice(0, 120)}…` : text);
            return text;
        } catch (error) {
            Main.notifyError(_('Could not copy text from the screen'), String(error));
            return null;
        } finally {
            this._busy = false;
        }
    }

    private async _read(program: string, languages: string, area: Area): Promise<string> {
        const [file, stream] = Gio.File.new_tmp('lyra-text-XXXXXX.png');
        try {
            // Let the stage redraw without the selection before capturing it.
            await new Promise<void>(resolve => GLib.timeout_add(GLib.PRIORITY_DEFAULT, 120,
                () => { resolve(); return GLib.SOURCE_REMOVE; }));
            // Two copies of the Gio typings (@girs/meta and @girs/gio) make the stream types differ.
            type Stream = Parameters<Shell.Screenshot['screenshot_area']>[4];
            await new Shell.Screenshot().screenshot_area(area.x, area.y, area.width, area.height,
                stream.get_output_stream() as unknown as Stream);
            stream.close(null);
            const path = file.get_path()!;
            const image = GdkPixbuf.Pixbuf.new_from_file(path);
            image.scale_simple(image.get_width() * SCALE, image.get_height() * SCALE,
                GdkPixbuf.InterpType.BILINEAR)?.savev(path, 'png', [], []);
            return cleanText(await this._output([program, path, 'stdout', '-l', languages]));
        } finally {
            try { stream.close(null); } catch { /* already closed */ }
            try { file.delete(null); } catch { /* already gone */ }
        }
    }

    private async _output(argv: string[]): Promise<string> {
        const process = Gio.Subprocess.new(argv,
            Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_SILENCE);
        const [stdout] = await process.communicate_utf8_async(null, null) as unknown as [string | null];
        if (!process.get_successful()) throw new Error(`${argv[0]} exited with ${process.get_exit_status()}`);
        return stdout ?? '';
    }

    /** A rectangle dragged with the mouse; null when cancelled with Esc, a right click or a click. */
    private _select(): Promise<Area | null> {
        return new Promise(resolve => {
            const overlay = new St.Widget({style_class: 'lyra-text-overlay', reactive: true,
                x: 0, y: 0, width: global.stage.width, height: global.stage.height});
            const box = new St.Widget({style_class: 'lyra-text-selection', visible: false});
            overlay.add_child(box);
            Main.uiGroup.add_child(overlay);
            const grab = Main.pushModal(overlay);
            global.display.set_cursor(Meta.Cursor.CROSSHAIR);

            let start: [number, number] | null = null;
            let area: Area | null = null;
            const finish = (result: Area | null) => {
                this._cancel = null;
                Main.popModal(grab);
                global.display.set_cursor(Meta.Cursor.DEFAULT);
                overlay.destroy();
                resolve(result);
            };
            this._cancel = () => finish(null);

            overlay.connect('button-press-event', (_actor: Clutter.Actor, event: Clutter.Event) => {
                if (event.get_button() !== Clutter.BUTTON_PRIMARY) finish(null);
                else start = event.get_coords() as [number, number];
                return Clutter.EVENT_STOP;
            });
            overlay.connect('motion-event', (_actor: Clutter.Actor, event: Clutter.Event) => {
                if (!start) return Clutter.EVENT_PROPAGATE;
                const [x, y] = event.get_coords();
                area = areaBetween(start[0], start[1], x, y);
                box.set_position(area.x, area.y);
                box.set_size(area.width, area.height);
                box.show();
                return Clutter.EVENT_STOP;
            });
            overlay.connect('button-release-event', () => {
                if (!start) return Clutter.EVENT_PROPAGATE;
                finish(area && area.width >= MIN_SIZE && area.height >= MIN_SIZE ? area : null);
                return Clutter.EVENT_STOP;
            });
            overlay.connect('key-press-event', (_actor: Clutter.Actor, event: Clutter.Event) => {
                if (event.get_key_symbol() === Clutter.KEY_Escape) finish(null);
                return Clutter.EVENT_STOP;
            });
        });
    }

    destroy(): void {
        this._cancel?.();
    }
}
