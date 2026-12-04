import Gio from 'gi://Gio';
import GioUnix from 'gi://GioUnix';
import GLib from 'gi://GLib';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

Gio._promisify(Gio.Subprocess.prototype, 'communicate_utf8_async');

class GreekSearchProvider {
    constructor(extension) {
        this.id = extension.uuid;
        this.canLaunchSearch = false;
        this._binary = `${extension.path}/greeklish`;

        // The shell lists results as full width rows only for providers with an app.
        const app = new GLib.KeyFile();
        app.set_string('Desktop Entry', 'Type', 'Application');
        app.set_string('Desktop Entry', 'Name', extension.metadata.name);
        app.set_string('Desktop Entry', 'Icon', 'preferences-desktop-locale-symbolic');
        app.set_string('Desktop Entry', 'Exec', this._binary);
        this.appInfo = GioUnix.DesktopAppInfo.new_from_keyfile(app);

        // The search runs on every keystroke. An unusable state directory keeps
        // those partial queries out of the CLI history file.
        this._launcher = new Gio.SubprocessLauncher({
            flags: Gio.SubprocessFlags.STDIN_PIPE | Gio.SubprocessFlags.STDOUT_PIPE |
                Gio.SubprocessFlags.STDERR_SILENCE,
        });
        this._launcher.setenv('XDG_STATE_HOME', '/dev/null', true);
    }

    async getInitialResultSet(terms, cancellable) {
        const greeklish = terms.join(' ');
        const [stdout] = await this._launcher.spawnv([this._binary])
            .communicate_utf8_async(greeklish, cancellable);
        const greek = stdout.trimEnd();
        return greek === greeklish ? [] : [greek];
    }

    getSubsearchResultSet(_previousResults, terms, cancellable) {
        return this.getInitialResultSet(terms, cancellable);
    }

    async getResultMetas(results) {
        return results.map(greek => ({
            id: greek,
            name: greek,
            clipboardText: greek,
            createIcon: () => null,
        }));
    }

    filterResults(results, maxResults) {
        return results.slice(0, maxResults);
    }

    activateResult() {
    }
}

export default class GreeklishExtension extends Extension {
    enable() {
        this._provider = new GreekSearchProvider(this);
        Main.overview.searchController.addProvider(this._provider);
    }

    disable() {
        Main.overview.searchController.removeProvider(this._provider);
        this._provider = null;
    }
}
