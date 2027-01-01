const chatArea = document.getElementById('chatArea');
const messagesEl = document.getElementById('messages');
const welcomeEl = document.getElementById('welcome');
const input = document.getElementById('input');
const sendBtn = document.getElementById('sendBtn');
const newChatBtn = document.getElementById('newChatBtn');
const menuToggle = document.getElementById('menuToggle');
const sidebar = document.getElementById('sidebar');
const themeBtn = document.getElementById('themeBtn');
const iconMoon = document.getElementById('iconMoon');
const iconSun = document.getElementById('iconSun');
const statusText = document.getElementById('statusText');
const statusModel = document.getElementById('statusModel');
const statusDot = document.querySelector('.status-dot');
const topbarTitle = document.getElementById('topbarTitle');
const modelSelect = document.getElementById('modelSelect');
const modelCurrent = document.getElementById('modelCurrent');
const modelCurrentLabel = document.getElementById('modelCurrentLabel');
const modelDropdown = document.getElementById('modelDropdown');

let conversation = [];
let showTyping = false;
let prefersHeader = true;
let currentModel = null;
let modelsCache = [];

const suggestions = document.querySelectorAll('.suggestion');
suggestions.forEach((s) => s.addEventListener('click', () => {
  sendMessage(s.textContent.trim());
}));

document.querySelectorAll('.category-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const hints = {
      algebra: 'Förklara hur man löser en ekvation och hur algebra fungerar',
      geometri: 'Förklara hur man beräknar arean av en cirkel och varför formeln πr² fungerar',
      analys: 'Förklara vad en derivata är och hur man beräknar den',
    };
    sendMessage(hints[chip.dataset.category] || chip.textContent);
  });
});

// Theme
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const isDark = theme === 'dark';
  iconMoon.style.display = isDark ? 'none' : 'block';
  iconSun.style.display = isDark ? 'block' : 'none';
}
applyTheme(localStorage.getItem('mathai-theme') || 'light');
themeBtn.addEventListener('click', () => {
  const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  localStorage.setItem('mathai-theme', next);
  applyTheme(next);
});

// Sidebar mobile
menuToggle.addEventListener('click', () => sidebar.classList.toggle('open'));

// Auto-resize textarea + Enter to send
input.addEventListener('input', () => {
  input.style.height = 'auto';
  input.style.height = Math.min(input.scrollHeight, 200) + 'px';
});
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    const val = input.value.trim();
    if (val) sendMessage(val);
  }
});
sendBtn.addEventListener('click', () => {
  const val = input.value.trim();
  if (val) sendMessage(val);
});

newChatBtn.addEventListener('click', () => startNewChat());

function startNewChat() {
  conversation = [];
  messagesEl.innerHTML = '';
  welcomeEl.style.display = 'block';
  topbarTitle.textContent = 'Matematik-AI';
  input.value = '';
  input.style.height = 'auto';
}

function addMessageEl(role, content) {
  welcomeEl.style.display = 'none';
  topbarTitle.textContent = 'Konversation ' + (conversation.length + 1);
  const wrap = document.createElement('div');
  wrap.className = 'message ' + role;
  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  avatar.textContent = role === 'user' ? 'Du' : 'ƒ';
  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  if (role === 'user') {
    bubble.textContent = content;
  } else {
    const rendered = renderMarkdown(content);
    if (window.DOMPurify) {
      bubble.innerHTML = DOMPurify.sanitize(rendered, {
        USE_PROFILES: { html: true },
      });
    } else {
      bubble.textContent = content;
    }
    renderLatex(bubble);
  }
  wrap.appendChild(avatar);
  wrap.appendChild(bubble);
  messagesEl.appendChild(wrap);
  scrollToBottom();
  return bubble;
}

function renderLatex(el) {
  el.querySelectorAll('.math').forEach((node) => {
    if (!node.dataset.processed) {
      const display = node.classList.contains('math-display');
      try {
        const html = katex.renderToString(node.getAttribute('data-tex'), {
          displayMode: display,
          throwOnError: false,
        });
        const span = document.createElement('span');
        span.innerHTML = html;
        if (display) { span.style.display = 'block'; }
        node.replaceWith(span);
      } catch (e) {
        /* keep plain text */
      }
    }
  });
}

function renderMarkdown(md) {
  const escaped = md
    .replace(/\\\(/g, '###INLINE###')
    .replace(/\\\)/g, '###ENDINLINE###')
    .replace(/\\\[/g, '###DISPLAY###')
    .replace(/\\\]/g, '###ENDDISPLAY###');

  let interim = escaped;
  try {
    interim = marked.parse(escaped);
  } catch (e) {
    interim = escaped;
  }

  // Restore inline math
  interim = interim.replace(/###INLINE###(.*?)###ENDINLINE###/gs, (m, tex) => {
    const escapedTex = tex.trim().replace(/"/g, '&quot;').replace(/</g, '&lt;');
    return `<span class="math math-inline" data-tex="${escapedTex}"></span>`;
  });

  // Restore display math
  interim = interim.replace(/###DISPLAY###(.*?)###ENDDISPLAY###/gs, (m, tex) => {
    const escapedTex = tex.trim().replace(/"/g, '&quot;').replace(/</g, '&lt;');
    return `<div class="math math-display" data-tex="${escapedTex}"></div>`;
  });

  return interim;
}

function scrollToBottom() {
  chatArea.scrollTop = chatArea.scrollHeight;
}

function setTyping(on) {
  showTyping = on;
  const existing = document.getElementById('typingMessage');
  if (existing) existing.remove();
  if (on) {
    welcomeEl.style.display = 'none';
    const wrap = document.createElement('div');
    wrap.id = 'typingMessage';
    wrap.className = 'message assistant';
    const avatar = document.createElement('div');
    avatar.className = 'avatar';
    avatar.textContent = 'ƒ';
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.innerHTML = '<div class="typing"><span></span><span></span><span></span></div>';
    wrap.appendChild(avatar);
    wrap.appendChild(bubble);
    messagesEl.appendChild(wrap);
    scrollToBottom();
  }
}

function setSending(on) {
  sendBtn.disabled = on;
}

async function sendMessage(text) {
  const trimmed = text.trim();
  if (!trimmed || showTyping) return;
  sidebar.classList.remove('open');

  addMessageEl('user', trimmed);
  conversation.push({ role: 'user', content: trimmed });
  input.value = '';
  input.style.height = 'auto';

  setTyping(true);
  setSending(true);
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: trimmed, conversation, model: currentModel }),
    });
    const data = await res.json();
    setTyping(false);
    if (!res.ok) {
      const errBubble = addMessageEl('assistant', `**Något gick fel:** ${data.error}`);
      conversation.push({ role: 'assistant', content: `Fel: ${data.error}` });
      return;
    }
    addMessageEl('assistant', data.answer);
    conversation.push({ role: 'assistant', content: data.answer });
  } catch (err) {
    setTyping(false);
    addMessageEl('assistant', `**Nätverksfel:** ${err.message}`);
  } finally {
    setSending(false);
    scrollToBottom();
  }
}

let modelDropdownOpen = false;

function modelPips(speed) {
  const max = 5;
  let pips = '<div class="speed-pips">';
  for (let i = 1; i <= max; i++) {
    pips += `<i class="${i <= speed ? 'on' : ''}"></i>`;
  }
  pips += '</div>';
  const slowness = max - speed + 1;
  const label = speed >= 4 ? 'Snabb' : (speed >= 3 ? 'Medel' : 'Långsam');
  return `<div class="speed-row">${pips}<span class="speed-label">${label}</span></div>`;
}

function renderModelDropdown() {
  if (!modelsCache.length) {
    modelDropdown.innerHTML = '<div class="model-empty">Inga modeller hittades i Ollama.</div>';
    return;
  }
  modelDropdown.innerHTML = modelsCache.map((m) => {
    const name = m.name;
    const isActive = currentModel === name;
    return `
      <div class="model-option ${isActive ? 'active' : ''}" data-model="${name}">
        <span class="model-option-name">${m.info.label}</span>
        <span class="model-option-tag">${m.info.tag || ''}</span>
        ${modelPips(m.info.speed)}
      </div>`;
  }).join('');
}

// Toggle dropdown on click of the current-model box
modelCurrent.addEventListener('click', (e) => {
  e.stopPropagation();
  modelDropdownOpen = !modelDropdownOpen;
  modelDropdown.classList.toggle('open', modelDropdownOpen);
});

// Select a model from the dropdown
modelDropdown.addEventListener('click', (e) => {
  const opt = e.target.closest('.model-option');
  if (!opt) return;
  currentModel = opt.dataset.model;
  modelCurrentLabel.textContent = modelsCache.find((m) => m.name === currentModel)?.info.label || currentModel;
  localStorage.setItem('mathai-model', currentModel);
  modelDropdownOpen = false;
  modelDropdown.classList.remove('open');
  renderModelDropdown();
});

// Close dropdown when clicking elsewhere
document.addEventListener('click', (e) => {
  if (!modelSelect.contains(e.target)) {
    modelDropdownOpen = false;
    modelDropdown.classList.remove('open');
  }
});

// Status check + load model list
async function checkStatus() {
  try {
    const res = await fetch('/api/model');
    const data = await res.json();
    modelsCache = data.models || [];
    currentModel = localStorage.getItem('mathai-model') || data.model;
    // Fallback: ensure the saved model actually exists
    if (!modelsCache.find((m) => m.name === currentModel)) {
      currentModel = data.model;
    }
    modelCurrentLabel.textContent = modelsCache.find((m) => m.name === currentModel)?.info.label || currentModel;
    statusModel.textContent = currentModel;
    renderModelDropdown();
    // Verify Ollama is reachable
    const check = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Säg bara "hej".', model: currentModel }),
    });
    if (check.ok) {
      statusText.textContent = 'Online — redo';
      statusDot.classList.add('online');
    } else {
      statusText.textContent = 'Modell ansluten, väntar…';
      statusDot.classList.add('online');
    }
  } catch (e) {
    statusText.textContent = 'Kunde inte nå servern';
    statusDot.classList.add('offline');
  }
}

checkStatus();
