import { school } from './api';
import { errorText } from './query';
import { toast } from './toast';

/**
 * Open something in a new tab after fetching it. The tab is opened first, straight from the click (browsers block a tab
 * opened later, after a wait), and pointed at the file once it is ready.
 */
export async function openInNewTab(getUrl: () => Promise<string>): Promise<void> {
  const tab = window.open('', '_blank');
  if (!tab) {
    toast.fail('Your browser blocked the new tab. Allow pop-ups for this site and try again.');
    return;
  }
  try {
    tab.location.href = await getUrl();
  } catch (e) {
    tab.close();
    toast.fail(errorText(e));
  }
}

/** Fetch a PDF from the API (with the sign-in token) and show it in a new tab. */
export async function openPdf(slug: string, path: string): Promise<void> {
  await openInNewTab(async () => {
    const url = await school(slug).fileUrl(path);
    setTimeout(() => URL.revokeObjectURL(url), 120_000);
    return url;
  });
}

/**
 * Open a file the API hands out as a short-lived link: the endpoint answers with `{ url }` (JSON), and the file is at
 * that address. (A signed agreement or an uploaded document works this way; an invoice streams the PDF itself and uses
 * openPdf.)
 */
export async function openFileLink(slug: string, path: string): Promise<void> {
  await openInNewTab(async () => (await school(slug).get<{ url: string }>(path)).url);
}

/**
 * Fetch a PDF and save it to the device. Works on phones and with pop-ups blocked, where opening a new tab does not
 * (a phone browser often cannot show a PDF in a new tab at all).
 */
export async function savePdf(slug: string, path: string, fileName: string): Promise<void> {
  try {
    const url = await school(slug).fileUrl(path);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) {
    toast.fail(errorText(e));
  }
}
