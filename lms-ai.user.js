// ==UserScript==
// @name         LMS AI
// @namespace    https://lms.at
// @version      1.0.0
// @description  A small DeepSeek window with the question context and the test material.
// @match        *://lms.at/*
// @match        *://*.lms.at/*
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  const HOST_ID = 'lms-ai-window';

  if (document.getElementById(HOST_ID)) {
    return;
  }

  const host = document.createElement('div');
  host.id = HOST_ID;
  (document.body || document.documentElement).appendChild(host);

  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      :host {
        all: initial;
        position: fixed;
        right: 20px;
        bottom: 20px;
        z-index: 2147483000;
        width: 380px;
        max-width: calc(100vw - 24px);
        display: block;
        font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
        font-size: 13px;
        line-height: 1.45;
        color: #1f1f1f;
      }
      :host(.min) {
        width: 200px;
      }
      * {
        box-sizing: border-box;
      }
      .panel {
        overflow: hidden;
        background: #fff;
        border: 1px solid #e4e4e4;
        border-radius: 10px;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.18);
      }
      .head {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 10px;
        background: #f06d00;
        color: #fff;
      }
      .name {
        font-weight: 700;
        letter-spacing: 0.02em;
      }
      .spacer {
        flex: 1;
      }
      .head button {
        padding: 2px 6px;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: #fff;
        font: inherit;
        cursor: pointer;
      }
      .head button:hover {
        background: rgba(255, 255, 255, 0.22);
      }
      .body {
        max-height: calc(100vh - 120px);
        padding: 10px;
        overflow-y: auto;
      }
      :host(.min) .body {
        display: none;
      }
      .field {
        display: block;
        margin-bottom: 8px;
      }
      .field span {
        display: block;
        margin-bottom: 4px;
        color: #666;
        font-size: 11px;
        font-weight: 600;
      }
      .field textarea,
      .ask textarea {
        width: 100%;
        padding: 6px 8px;
        border: 1px solid #dcdcdc;
        border-radius: 6px;
        background: #fafafa;
        color: inherit;
        font: inherit;
        resize: vertical;
      }
      .field textarea:focus,
      .ask textarea:focus {
        border-color: #f06d00;
        outline: 2px solid rgba(240, 109, 0, 0.35);
        outline-offset: -1px;
      }
      .log {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: 190px;
        margin: 8px 0;
        overflow-y: auto;
      }
      .log:empty {
        display: none;
      }
      .msg {
        padding: 6px 8px;
        border-radius: 6px;
        background: #f2f2f2;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }
      .msg.user {
        background: #fff0e2;
      }
      .msg.error {
        background: #fdecec;
        color: #a11;
      }
      .ask {
        display: flex;
        gap: 8px;
        align-items: stretch;
      }
      .ask textarea {
        flex: 1;
        min-height: 44px;
        max-height: 120px;
        resize: none;
      }
      .ask button {
        width: 70px;
        border: 0;
        border-radius: 6px;
        background: #f06d00;
        color: #fff;
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .ask button:hover:not(:disabled) {
        background: #d95f00;
      }
      .ask button:disabled {
        opacity: 0.55;
        cursor: default;
      }
    </style>
    <div class="panel">
      <div class="head">
        <span class="name">AI</span>
        <span class="spacer"></span>
        <button id="toggle" type="button" title="Minimize" aria-label="Minimize">&ndash;</button>
      </div>
      <div class="body">
        <label class="field">
          <span>Question context</span>
          <textarea id="context" rows="2" placeholder="Paste the question or task here"></textarea>
        </label>
        <label class="field">
          <span>Test material</span>
          <textarea id="material" rows="4" placeholder="Paste the notes, text or formulas you may use"></textarea>
        </label>
        <div class="log" id="log"></div>
        <div class="ask">
          <textarea id="question" rows="2" placeholder="Ask about it..."></textarea>
          <button id="send" type="button" title="Send (Enter)">Send</button>
        </div>
      </div>
    </div>
  `;

  const toggle = root.getElementById('toggle');
  toggle.addEventListener('click', () => {
    const minimized = host.classList.toggle('min');
    toggle.textContent = minimized ? '+' : '\u2013';
    toggle.title = minimized ? 'Restore' : 'Minimize';
    toggle.setAttribute('aria-label', toggle.title);
  });
})();
