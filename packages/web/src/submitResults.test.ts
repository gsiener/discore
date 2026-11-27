import { beforeEach, describe, expect, it, vi } from 'vitest';

const submitResults = vi.fn(async () => {});
vi.mock('./api/gameClient.js', () => ({ submitResults }));

const SKELETON = `
<button id="submit-open" data-submit-open></button>
<dialog id="submit-dialog"><form id="submit-form">
  <textarea id="submit-message"></textarea>
  <select id="submit-division"><option value="">x</option><option value="girls">g</option></select>
  <input id="submit-contact" /><input id="submit-website" />
  <p id="submit-status"></p><button id="submit-cancel" type="button"></button>
  <button id="submit-send" type="submit"></button>
</form></dialog>`;

async function load() {
  vi.resetModules();
  await import('./submitResults.js');
}
const flush = () => new Promise((r) => setTimeout(r, 0));
const submit = () =>
  document.getElementById('submit-form')!.dispatchEvent(new Event('submit', { cancelable: true }));

describe('submit results dialog', () => {
  beforeEach(() => {
    document.body.innerHTML = SKELETON;
    const dlg = document.getElementById('submit-dialog') as HTMLDialogElement;
    dlg.showModal = vi.fn();
    dlg.close = vi.fn();
    submitResults.mockClear();
  });


  it('does nothing when the markup is absent', async () => {
    document.body.innerHTML = '';
    await expect(load()).resolves.not.toThrow();
  });

  it('refuses an empty message without calling the API', async () => {
    await load();
    submit();
    await flush();
    expect(submitResults).not.toHaveBeenCalled();
    expect(document.getElementById('submit-status')!.dataset.state).toBe('error');
  });

  it('posts the message and shows thanks', async () => {
    await load();
    (document.getElementById('submit-message') as HTMLTextAreaElement).value = ' https://x.test/r ';
    (document.getElementById('submit-division') as HTMLSelectElement).value = 'girls';
    submit();
    await flush();
    expect(submitResults).toHaveBeenCalledTimes(1);
    const arg = (submitResults.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
    expect(arg.message).toBe('https://x.test/r');
    expect(arg.division).toBe('girls');
    expect(arg.contact).toBeUndefined();
    expect(document.getElementById('submit-status')!.textContent).toMatch(/Thanks/);
  });

  it('shows an error when the API fails', async () => {
    submitResults.mockRejectedValueOnce(new Error('boom'));
    await load();
    (document.getElementById('submit-message') as HTMLTextAreaElement).value = 'hi';
    submit();
    await flush();
    expect(document.getElementById('submit-status')!.dataset.state).toBe('error');
    expect((document.getElementById('submit-send') as HTMLButtonElement).disabled).toBe(false);
  });
});
