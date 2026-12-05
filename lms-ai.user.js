// ==UserScript==
// @name         LMS AI
// @namespace    https://lms.at
// @version      1.2.0
// @description  A small DeepSeek window with the question context and the test material.
// @match        *://lms.at/*
// @match        *://*.lms.at/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @connect      api.deepseek.com
// @require      https://cdn.jsdelivr.net/npm/mammoth@1.13.0/mammoth.browser.min.js
// @run-at       document-idle
// @noframes
// ==/UserScript==

(function () {
  'use strict';

  const API_KEY = '';
  const MODEL = 'deepseek-flash';
  const API_URL = 'https://api.deepseek.com/chat/completions';
  const DEFAULT_QUESTION = 'Answer the question in the question context. '
    + 'Use the test material and answer in the question\'s language.';
  const HISTORY_LIMIT = 20;
  const SHORTCUT_LABEL = 'Shift+H';
  const CONTEXT_KEY = 'lms-ai-context';
  const MATERIAL_KEY = 'lms-ai-material';
  const MAX_FILE_BYTES = 10 * 1024 * 1024;
  const MAX_QUESTION = 12000;
  const QUESTION_SELECTORS = [
    '#ibook.itest .margin-form',
    '#ibook-content.itest .margin-form',
    '#ibook-content.question',
    '#ibook.question',
    '#ibook-content.itest',
    '#ibook.itest',
  ];
  const SYSTEM_PROMPT = [
    'You are a focused study assistant inside LMS.at.',
    'Each request includes the question context and the test material the student pasted.',
    'Answer only the question asked. Prefer the material over general knowledge, be direct and concise, and answer in the language of the question.',
    'Do not repeat the material back. If it does not cover something, say so briefly and then answer from general knowledge.',
  ].join(' ');

  const HOST_ID = 'lms-ai-window';

  if (document.getElementById(HOST_ID)) {
    return;
  }

  const host = document.createElement('div');
  host.id = HOST_ID;
  host.className = 'hidden';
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
      :host(.hidden) {
        display: none;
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
      .shortcut {
        padding: 1px 4px;
        border: 1px solid rgba(255, 255, 255, 0.45);
        border-radius: 4px;
        font-size: 10px;
        letter-spacing: 0.02em;
        opacity: 0.85;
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
      .status {
        display: flex;
        gap: 6px;
        align-items: center;
        padding: 6px 10px;
        border-bottom: 1px solid #eee;
        background: #fbfbfb;
        color: #777;
        font-size: 11px;
      }
      .status .dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #c2c2c2;
      }
      .status.active {
        color: #9a6400;
      }
      .status.active .dot {
        background: #e09b00;
      }
      .status.loaded {
        color: #1f7a3c;
      }
      .status.loaded .dot {
        background: #2e9e4f;
        box-shadow: 0 0 0 2px rgba(46, 158, 79, 0.18);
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
      .files {
        display: flex;
        gap: 8px;
        align-items: center;
        margin: -2px 0 8px;
      }
      .add-files {
        color: #f06d00;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
      }
      .add-files:hover {
        text-decoration: underline;
      }
      .add-files input {
        display: none;
      }
      .file-note {
        color: #888;
        font-size: 11px;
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
      .msg.pending {
        color: #888;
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
        <span class="shortcut" title="Hide or show this window">${SHORTCUT_LABEL}</span>
        <span class="spacer"></span>
        <button id="clear" type="button" title="Clear the conversation">Clear</button>
      </div>
      <div class="status" id="status">
        <span class="dot"></span>
        <span id="status-text">No active test</span>
      </div>
      <div class="body">
        <label class="field">
          <span>Question context</span>
          <textarea id="context" rows="3" placeholder="Paste the question or task here"></textarea>
        </label>
        <label class="field">
          <span>Test material</span>
          <textarea id="material" rows="4" placeholder="Paste the notes, text or formulas you may use"></textarea>
        </label>
        <div class="files">
          <label class="add-files" title="Add .md, .txt or .docx">
            Add files
            <input id="files" type="file" multiple accept=".md,.markdown,.txt,.docx">
          </label>
          <span class="file-note" id="file-note"></span>
        </div>
        <div class="log" id="log"></div>
        <div class="ask">
          <textarea id="question" rows="2" placeholder="Ask a follow-up (optional)"></textarea>
          <button id="send" type="button" title="Send (Enter)">Send</button>
        </div>
      </div>
    </div>
  `;

  const log = root.getElementById('log');
  const context = root.getElementById('context');
  const material = root.getElementById('material');
  const question = root.getElementById('question');
  const send = root.getElementById('send');
  const fileInput = root.getElementById('files');
  const fileNote = root.getElementById('file-note');
  const statusBar = root.getElementById('status');
  const statusText = root.getElementById('status-text');

  const history = [];
  let busy = false;
  let manualContext = false;

  context.value = GM_getValue(CONTEXT_KEY, '');
  material.value = GM_getValue(MATERIAL_KEY, '');
  context.addEventListener('input', () => {
    manualContext = true;
    GM_setValue(CONTEXT_KEY, context.value);
  });
  material.addEventListener('input', () => GM_setValue(MATERIAL_KEY, material.value));

  function append(kind, text) {
    const line = document.createElement('div');
    line.className = 'msg ' + kind;
    line.textContent = text;
    log.appendChild(line);
    log.scrollTop = log.scrollHeight;
    return line;
  }

  function setBusy(value) {
    busy = value;
    send.disabled = value;
    send.textContent = value ? '...' : 'Send';
  }

  function buildInput(text) {
    return [
      '## Question context',
      context.value.trim() || '(none)',
      '',
      '## Test material',
      material.value.trim() || '(none)',
      '',
      '## Question',
      text,
    ].join('\n');
  }

  function setStatus(state) {
    const labels = {
      loaded: 'Question loaded',
      active: 'Test active',
      inactive: 'No active test',
    };
    statusBar.classList.toggle('loaded', state === 'loaded');
    statusBar.classList.toggle('active', state === 'active');
    statusText.textContent = labels[state];
  }

  function findTest() {
    for (const selector of QUESTION_SELECTORS) {
      const element = document.querySelector(selector);
      if (element) {
        return element;
      }
    }
    const check = document.querySelector('#attempt_check');
    if (check) {
      return check.closest('#ibook-content, #content-shadow, form') || check.parentElement;
    }
    return null;
  }

  function readQuestion(element) {
    const noise = element.querySelectorAll(
      'script, style, noscript, button, input, select, textarea, .xolrn_question_nav, '
      + '.test_question_info, .question-page-indicator, #question_points_info, .xoqt-result, .feedback',
    );
    const hidden = [];
    for (const node of noise) {
      hidden.push([node, node.style.display]);
      node.style.display = 'none';
    }
    let text = '';
    try {
      text = element.innerText || element.textContent || '';
    } finally {
      for (const [node, display] of hidden) {
        node.style.display = display;
      }
    }
    return text
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, MAX_QUESTION);
  }

  function scan() {
    const root = findTest();
    if (!root) {
      setStatus('inactive');
      return;
    }
    const text = readQuestion(root);
    if (text.length < 10) {
      setStatus('active');
      return;
    }
    setStatus('loaded');
    if (manualContext || context.value === text) {
      return;
    }
    context.value = text;
    GM_setValue(CONTEXT_KEY, text);
  }

  async function readFile(file) {
    if (file.size > MAX_FILE_BYTES) {
      throw new Error('file is too large');
    }
    const name = file.name.toLowerCase();
    if (name.endsWith('.docx')) {
      const reader = typeof mammoth !== 'undefined' ? mammoth : window.mammoth;
      if (!reader) {
        throw new Error('docx support did not load');
      }
      const result = await reader.extractRawText({ arrayBuffer: await file.arrayBuffer() });
      return result.value || '';
    }
    if (!name.endsWith('.md') && !name.endsWith('.markdown') && !name.endsWith('.txt')) {
      throw new Error('only md, txt and docx are supported');
    }
    return file.text();
  }

  async function addFiles(list) {
    fileNote.textContent = 'Reading...';
    const parts = [];
    for (const file of list) {
      try {
        const text = (await readFile(file)).trim();
        if (!text) {
          throw new Error('file is empty');
        }
        parts.push('## ' + file.name + '\n' + text);
      } catch (error) {
        append('error', file.name + ': ' + error.message);
      }
    }
    if (!parts.length) {
      fileNote.textContent = '';
      return;
    }
    const existing = material.value.trimEnd();
    material.value = existing ? existing + '\n\n' + parts.join('\n\n') : parts.join('\n\n');
    material.dispatchEvent(new Event('input'));
    fileNote.textContent = parts.length === 1 ? '1 file added' : parts.length + ' files added';
    setTimeout(() => {
      fileNote.textContent = '';
    }, 4000);
  }

  fileInput.addEventListener('change', () => {
    const picked = Array.from(fileInput.files || []);
    fileInput.value = '';
    if (picked.length) {
      addFiles(picked);
    }
  });

  function request(text, done, fail) {
    GM_xmlhttpRequest({
      method: 'POST',
      url: API_URL,
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + API_KEY.trim(),
      },
      data: JSON.stringify({
        model: MODEL,
        thinking: { type: 'disabled' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          ...history,
          { role: 'user', content: buildInput(text) },
        ],
      }),
      timeout: 120000,
      onload(response) {
        let body = null;
        try {
          body = JSON.parse(response.responseText);
        } catch (error) {
          body = null;
        }
        if (response.status < 200 || response.status >= 300) {
          const reason = body && body.error && body.error.message
            ? body.error.message
            : 'HTTP ' + response.status;
          fail('DeepSeek error: ' + reason);
          return;
        }
        const answer = body && body.choices && body.choices[0] && body.choices[0].message
          ? body.choices[0].message.content
          : '';
        if (!answer || !answer.trim()) {
          fail('DeepSeek returned an empty answer.');
          return;
        }
        done(answer.trim());
      },
      onerror() {
        fail('Could not reach DeepSeek.');
      },
      ontimeout() {
        fail('DeepSeek took too long to answer.');
      },
    });
  }

  function ask() {
    const text = question.value.trim() || DEFAULT_QUESTION;
    if (busy) {
      return;
    }
    if (!API_KEY.trim()) {
      append('error', 'Paste your DeepSeek API key into API_KEY at the top of the script.');
      return;
    }
    question.value = '';
    append('user', text);
    const pending = append('pending', 'Thinking...');
    setBusy(true);
    request(text, (answer) => {
      pending.className = 'msg';
      pending.textContent = answer;
      history.push(
        { role: 'user', content: text },
        { role: 'assistant', content: answer },
      );
      if (history.length > HISTORY_LIMIT) {
        history.splice(0, history.length - HISTORY_LIMIT);
      }
      log.scrollTop = log.scrollHeight;
      setBusy(false);
    }, (message) => {
      pending.className = 'msg error';
      pending.textContent = message;
      log.scrollTop = log.scrollHeight;
      setBusy(false);
    });
  }

  question.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      ask();
    }
  });
  send.addEventListener('click', ask);

  root.getElementById('clear').addEventListener('click', () => {
    if (busy) {
      return;
    }
    history.length = 0;
    log.replaceChildren();
  });

  window.addEventListener('keydown', (event) => {
    const target = event.composedPath()[0];
    if (
      event.repeat
      || !event.shiftKey
      || event.ctrlKey
      || event.altKey
      || event.metaKey
      || (event.key.toLowerCase() !== 'h' && event.code !== 'KeyH')
      || (target instanceof Element
        && (target.isContentEditable || target.closest('input, textarea, select')))
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    host.classList.toggle('hidden');
  }, true);

  let scanTimer = 0;
  function scheduleScan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scan, 400);
  }

  new MutationObserver(scheduleScan).observe(document.body || document.documentElement, {
    childList: true,
    subtree: true,
  });
  window.addEventListener('popstate', scheduleScan);
  window.addEventListener('hashchange', scheduleScan);
  scan();
})();
