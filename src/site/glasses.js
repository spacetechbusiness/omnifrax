// The glasses page: one approved app, drawn for a 600 by 600 display, with its backend inside the page.
import { mount, localClient } from './omnifrax_frontend.js';
import { createBackend, browserAdapter, memoryAdapter } from './omnifrax_backend.js';

const root = document.getElementById('app');
async function start() {
  const doc = await (await fetch('./demo.json')).json();
  let adapter; try { localStorage.getItem('x'); adapter = browserAdapter(`omnifrax ${doc.approval.fingerprint}`); } catch { adapter = memoryAdapter(); }
  const backend = await createBackend(doc, { adapter, codes: { staff: 'demo-code-only' } });
  root.textContent = ''; mount(root, { client: localClient(backend), target: 'glasses_meta' });
}
// No top-level await, so older phone browsers can open the page too.
start().catch((e) => { root.textContent = `The demo can't start: ${e.message}`; });
