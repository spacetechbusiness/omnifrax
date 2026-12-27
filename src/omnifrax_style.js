// The look of Omnifrax apps. Change the variables to change the whole app.
export default `
.of-root{--of-ink:#14212b;--of-soft:#52616d;--of-line:#d3dbe1;--of-back:#fff;--of-panel:#f3f6f8;--of-main:#0b6156;--of-on-main:#fff;--of-bad:#a3261b;font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--of-ink)}
@media (prefers-color-scheme:dark){.of-root{--of-ink:#e8eef2;--of-soft:#a3b2be;--of-line:#34434f;--of-back:#111a21;--of-panel:#1a262f;--of-main:#5cc9b8;--of-on-main:#062a25;--of-bad:#ff9d92}}
.of-web{background:var(--of-back)}
.of-root *,.of-root *::before{box-sizing:border-box}
.of-app{max-width:760px;margin:0 auto;padding:20px 16px 48px}
.of-app h1,.of-app h2,.of-app h3{line-height:1.2;margin:0;text-wrap:balance}.of-app h1{font-size:1.65rem}.of-app h2{font-size:1.3rem}.of-app h3{font-size:1.08rem}
.of-app h2:focus,.of-done:focus,.of-box:focus{outline:none}
.of-head{display:flex;flex-wrap:wrap;gap:12px 24px;justify-content:space-between;align-items:flex-start;margin-bottom:16px}
.of-nav{display:flex;flex-wrap:wrap;gap:4px;border-bottom:1px solid var(--of-line);margin-bottom:20px}
.of-nav button{font:inherit;color:var(--of-soft);background:none;border:0;border-bottom:3px solid transparent;padding:10px 12px;min-height:44px;cursor:pointer}
.of-nav button[aria-current]{color:var(--of-ink);border-color:var(--of-main);font-weight:600}
.of-main-area{display:grid;gap:18px}.of-main-area>*{margin:0;min-width:0}
.of-app p,.of-app li{max-width:65ch}
.of-form{display:grid;gap:16px;margin-top:10px}
.of-field{display:grid;gap:6px;border:0;margin:0;padding:0;min-width:0}.of-field label,.of-field legend{font-weight:600;padding:0}
.of-optional{font-weight:400;color:var(--of-soft)}
.of-app input:not([type=checkbox],[type=radio]),.of-app select,.of-app textarea{font:inherit;color:inherit;background:var(--of-back);border:1px solid var(--of-soft);border-radius:8px;padding:10px 12px;min-height:44px;width:100%;max-width:420px}
.of-choices{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}
.of-choice{position:relative;font-weight:400!important}.of-choice input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer}
.of-choice span{display:inline-block;border:1px solid var(--of-soft);border-radius:8px;padding:9px 14px;min-height:44px}.of-choice span span{border:0;padding:0;min-height:0}
.of-choice input:checked+span{background:var(--of-main);border-color:var(--of-main);color:var(--of-on-main)}
.of-choice input:focus-visible+span,.of-root button:focus-visible,.of-root a:focus-visible,.of-app input:focus-visible,.of-app select:focus-visible,.of-app textarea:focus-visible,.of-app summary:focus-visible{outline:3px solid var(--of-main);outline-offset:2px}
.of-choice input:disabled+span{color:var(--of-soft);border-style:dashed;text-decoration:line-through}.of-taken{display:inline-block;text-decoration:none;font-size:.85em;margin-left:4px}
.of-check{display:flex;gap:10px;align-items:flex-start;font-weight:400!important;min-height:32px}.of-check input{width:20px;height:20px;margin:3px 0 0;flex:none;accent-color:var(--of-main)}
.of-help{color:var(--of-soft);font-size:.92rem;margin:0}.of-error{color:var(--of-bad);margin:0;font-weight:600}
.of-actions,.of-row-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.of-main,.of-quiet,.of-danger{font:inherit;font-weight:600;border-radius:8px;padding:9px 16px;min-height:44px;cursor:pointer;border:1px solid var(--of-main)}
.of-main{background:var(--of-main);color:var(--of-on-main)}.of-main:disabled{opacity:.6;cursor:progress}.of-quiet{background:none;color:inherit;border-color:var(--of-line)}.of-danger{background:none;color:var(--of-bad);border-color:var(--of-bad)}
.of-table{overflow-x:auto}.of-table table{border-collapse:collapse;width:100%}.of-table th{text-align:left;font-size:.9rem;color:var(--of-soft);font-weight:600}.of-table th,.of-table td{padding:9px 12px 9px 0;border-bottom:1px solid var(--of-line);vertical-align:top}.of-num{font-variant-numeric:tabular-nums}
.of-total{display:flex;justify-content:space-between;gap:16px;border-top:2px solid var(--of-ink);padding-top:10px}.of-total strong{font-size:1.25rem;font-variant-numeric:tabular-nums}
.of-done,.of-answer,.of-sign-open,.of-mine[open]{background:var(--of-panel);border-radius:10px;padding:16px}.of-done{display:grid;gap:10px;justify-items:start}.of-done p{margin:0}.of-big{font-size:1.15rem;font-weight:600}
.of-code{overflow-wrap:anywhere;font:13px/1.5 ui-monospace,Menlo,Consolas,monospace}.of-answer{white-space:pre-wrap;overflow-wrap:anywhere;font-family:inherit;margin:12px 0 0}.of-answer p{margin:0 0 8px}.of-tag{font-weight:600;font-size:.9rem}
.of-sign{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.of-sign-open{width:100%}.of-sign-open input,.of-sign-open select{max-width:240px!important}
.of-mine summary{cursor:pointer;min-height:44px;display:list-item;padding:8px 0;color:var(--of-soft)}.of-mine dl div{display:flex;gap:12px}.of-mine dt{min-width:110px;color:var(--of-soft)}.of-mine dd{margin:0}
.of-app img{max-width:100%;height:auto;border-radius:8px}.of-app a{color:var(--of-main)}
.of-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.of-hands{display:flex;flex-wrap:wrap;gap:10px;align-items:center;max-width:760px;margin:0 auto;padding:0 16px 24px}.of-hands video{width:160px;border-radius:8px;transform:scaleX(-1)}
@media (max-width:560px){.of-list thead{position:absolute;clip-path:inset(50%);height:1px;overflow:hidden}.of-list tr{display:grid;gap:4px;border-bottom:1px solid var(--of-line);padding:10px 0}.of-list td{border:0;padding:0}.of-list td[data-label]::before{content:attr(data-label);display:inline-block;min-width:96px;padding-right:12px;color:var(--of-soft)}.of-list td.of-row-actions{padding-top:6px}}
.og-root{background:#000;color:#fff;height:100%;overflow:hidden}
.og-app{height:100%;min-height:0;display:grid;font:24px/1.3 system-ui,-apple-system,Roboto,sans-serif;color:#fff;background:#000}
.og-card{display:flex;flex-direction:column;gap:12px;padding:24px;min-height:0;overflow:hidden}
.og-card h1{font-size:32px;line-height:1.15;margin:0;font-weight:700;overflow-wrap:anywhere}.og-card p{margin:0;overflow-wrap:anywhere}.og-step,.og-label{color:#b9c6cf;font-size:22px}
.og-body{flex:1;min-height:0;overflow:hidden;display:grid;gap:10px;align-content:start}.og-text{white-space:pre-wrap}.og-text:focus{outline:none}
.og-options{display:grid;gap:8px}.og-actions{display:flex;gap:10px;flex-wrap:wrap}
.og-button{font:inherit;color:#fff;background:#1c262d;border:2px solid #5a6b77;border-radius:16px;padding:10px 18px;min-height:64px;text-align:left}
.og-actions .og-button{flex:1;text-align:center}
.og-root .og-button:focus,.og-root .og-input:focus{outline:4px solid #7ff0dc;outline-offset:0;border-color:#7ff0dc;background:#0d3d37}
.og-button[aria-pressed=true]::after{content:" (chosen)";color:#7ff0dc}.og-note{color:#ffd27a;font-size:22px}
.og-input{font:inherit;color:#fff;background:#111a20;border:2px solid #5a6b77;border-radius:16px;padding:12px 18px;min-height:72px;width:100%}
.og-app .of-error,.og-root .of-help{color:#fff}
@media (prefers-reduced-motion:no-preference){.og-button,.of-main,.of-quiet{transition:background-color .12s}}
.oh-root{--of-ink:#e9f8ff;--of-soft:#a6cada;--of-line:rgba(150,225,255,.3);--of-back:rgba(6,20,30,.78);--of-panel:rgba(120,210,255,.1);--of-main:#7fe6ff;--of-on-main:#03222d;--of-bad:#ffb4aa;color:var(--of-ink);min-height:100%;overflow-x:hidden;background:radial-gradient(ellipse 90% 70% at 50% 32%,#103649 0%,#071822 55%,#02070b 100%)}
.oh-app.of-app{max-width:none;padding:16px clamp(12px,3vw,40px) 32px}
.oh-head{display:flex;flex-wrap:wrap;gap:10px 20px;align-items:center;justify-content:space-between;max-width:1100px;margin:0 auto 8px}
.oh-head h1{font-weight:300;letter-spacing:.04em;text-shadow:0 0 18px rgba(127,230,255,.5)}
.oh-stage{position:relative;height:min(74vh,800px);perspective:1600px;perspective-origin:50% 28%;transform-style:preserve-3d;margin:8px auto 0;max-width:1400px}
.oh-panel{position:absolute;top:0;left:50%;width:min(600px,88vw);max-height:100%;overflow:auto;margin-left:calc(min(600px,88vw) / -2);padding:20px 22px 24px;border-radius:22px;background:linear-gradient(160deg,rgba(130,220,255,.17),rgba(60,140,200,.07));border:1px solid rgba(150,230,255,.45);box-shadow:inset 0 0 0 1px rgba(127,230,255,.08),0 18px 60px rgba(0,0,0,.45),0 0 48px rgba(90,210,255,.2);-webkit-backdrop-filter:blur(10px) saturate(1.2);backdrop-filter:blur(10px) saturate(1.2);transform-origin:50% 50% -1100px;transform:rotateY(calc(var(--i) * 30deg)) scale(calc(1 - var(--d) * .06));opacity:calc(1 - var(--d) * .3)}
.oh-panel[aria-hidden]{cursor:pointer}.oh-panel h2{margin:0 0 12px;font-weight:400;letter-spacing:.03em}
@media (prefers-reduced-motion:no-preference){.oh-panel{transition:transform .6s cubic-bezier(.2,.8,.2,1),opacity .6s}}
.oh-dots{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:14px auto 0}
.oh-dot{font:inherit;color:var(--of-ink);background:rgba(127,230,255,.07);border:1px solid var(--of-line);border-radius:999px;padding:8px 16px;min-height:44px;min-width:44px;cursor:pointer}
.oh-dot[aria-current]{color:var(--of-on-main);background:var(--of-main);border-color:var(--of-main);font-weight:600}
.oh-room{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.oh-mine{max-width:600px;margin:18px auto 0}
@media (forced-colors:active){.oh-panel{border:2px solid CanvasText}.oh-dot[aria-current]{outline:3px solid Highlight}}
`;
