// Android app (Capacitor) only. A WebView cannot download files, open the share
// menu with navigator.share, or print, so the app uses Capacitor's plugins and a
// small print plugin of its own (android/.../PrintPlugin.java) instead. Plugins
// are loaded on demand, so the web version never downloads them.
import { Capacitor, registerPlugin } from '@capacitor/core';

export const isNative = () => Capacitor.isNativePlatform();

interface PrinterPlugin {
  print(options: { name: string }): Promise<void>;
}
const Printer = registerPlugin<PrinterPlugin>('Printer');

const cancelled = (e: unknown) => /cancel/i.test(String((e as Error)?.message ?? e));

/** Saves a text file in the app's cache and opens the share menu for it. */
export async function shareFile(name: string, text: string): Promise<'shared' | 'cancelled'> {
  const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
  const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  try {
    await Share.share({ title: name, files: [uri], dialogTitle: name });
    return 'shared';
  } catch (e) {
    if (cancelled(e)) return 'cancelled';
    throw e;
  }
}

/** Opens the share menu for a text (WhatsApp, messages, email…). */
export async function shareText(title: string, text: string): Promise<boolean> {
  const { Share } = await import('@capacitor/share');
  try {
    await Share.share({ title, text, dialogTitle: title });
    return true;
  } catch (e) {
    if (cancelled(e)) return false;
    throw e;
  }
}

/** Opens Android's print window for the page, using the print styles. */
export const printPage = (name: string) => Printer.print({ name });

/** The phone's Back button moves back through screens, and closes the app from Play. */
export async function setupBackButton() {
  const { App } = await import('@capacitor/app');
  await App.addListener('backButton', () => {
    const atHome = /^#?\/?(play)?$/.test(location.hash);
    if (atHome) void App.exitApp();
    else history.back();
  });
}
