/**
 * "Submit results" dialog on the standings page. Posts a link or free-text note
 * to the API, which emails it to the maintainer. Self-contained: does nothing
 * when the dialog markup is absent.
 */
import { submitResults } from './api/gameClient.js';
import { seasonFromSearch } from './snapshotLoader.js';

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;

const dialog = el<HTMLDialogElement>('submit-dialog');
const form = el<HTMLFormElement>('submit-form');
const openBtns = document.querySelectorAll<HTMLButtonElement>('[data-submit-open]');

if (dialog && form && openBtns.length) {
  const message = el<HTMLTextAreaElement>('submit-message')!;
  const division = el<HTMLSelectElement>('submit-division')!;
  const contact = el<HTMLInputElement>('submit-contact')!;
  const website = el<HTMLInputElement>('submit-website')!;
  const status = el<HTMLParagraphElement>('submit-status')!;
  const send = el<HTMLButtonElement>('submit-send')!;
  let openedAt = 0;

  const setStatus = (text: string, error = false) => {
    status.textContent = text;
    status.dataset.state = error ? 'error' : text ? 'ok' : '';
  };

  const open = () => {
    setStatus('');
    openedAt = Date.now();
    dialog.showModal();
    message.focus();
  };
  openBtns.forEach((b) => b.addEventListener('click', open));
  el('submit-cancel')?.addEventListener('click', () => dialog.close());

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const text = message.value.trim();
    if (!text) {
      setStatus('Add a link or a few details first.', true);
      message.focus();
      return;
    }
    send.disabled = true;
    setStatus('Sending…');
    try {
      await submitResults({
        message: text,
        contact: contact.value.trim() || undefined,
        division: (division.value as 'boys' | 'girls') || undefined,
        season: seasonFromSearch(window.location.search),
        website: website.value,
        elapsedMs: Date.now() - openedAt,
      });
      form.reset();
      setStatus('Thanks! We’ll review it and update the rankings.');
    } catch {
      setStatus('Something went wrong. Please try again in a moment.', true);
    } finally {
      send.disabled = false;
    }
  });
}
