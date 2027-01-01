const express = require('express');
const path = require('path');
const fetch = (...args) => import('node-fetch').then(({ default: fetch }) => fetch(...args));

const app = express();
const PORT = process.env.PORT || 4000;
const HOST = process.env.HOST || '127.0.0.1';
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const DEFAULT_MODEL = process.env.MATH_AI_MODEL || 'glm-4.7-flash:q4_K_M';

const SYSTEM_PROMPT = `Du är MathAI, en exceptionellt duktig matematiklärare och förklarare.

Din uppgift är att hjälpa användaren med matematik genom att förklara HUR saker fungerar, inte bara ge svar.

Regler för dina svar:
1. Förklara alltid steget-för-steget med tydliga steg. Visa resonemanget.
2. Använd LaTeX-formler omslutna med \\( ... \\) för inline och \\[ ... \\] för egna rader.
3. Var pedagogisk: förklara även "varför" en regel fungerar, inte bara "vad" du gör.
4. Om något är oklart, fråga användaren om förtydligande istället för att gissa.
5. Håll svaret strukturerat med rubriker i markdown (##, ###) där det passar.
6. Ge alltid minst ett konkret exempel när det är relevant.

Svara på samma språk som användaren skriver på. Om användaren skriver svenska, svara på svenska.`;

// Kort beskrivning per modell för att hjälpa användaren välja.
const MODEL_INFO = {
  'glm-4.7-flash:q4_K_M': {
    label: 'glm-4.7-flash (19 GB)',
    tag: 'Kraftfull · långsammare på CPU',
    speed: 1,
  },
  'qwen2.5:7b': {
    label: 'Qwen 2.5 7B (4.7 GB)',
    tag: 'Bra kvalitet & snabb på GPU',
    speed: 3,
  },
  'llama3.2:3b': {
    label: 'Llama 3.2 3B (2 GB)',
    tag: 'Mycket snabb · liten',
    speed: 5,
  },
};

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

function buildPrompt(userQuestion, conversation = []) {
  const history = conversation.map((m) => `${m.role}: ${m.content}`).join('\n');
  return `${SYSTEM_PROMPT}

${history ? `Tidigare konversation:\n${history}\n` : ''}
Användare: ${userQuestion}

Du:`;
}

// Hämta modeller från Ollama och berika med info/speed.
async function getModels() {
  try {
    const res = await fetch(`${OLLAMA_URL}/api/tags`);
    if (!res.ok) return [];
    const data = await res.json();
    const known = Object.keys(MODEL_INFO);
    return (data.models || [])
      .map((m) => ({
        name: m.name,
        size: m.size,
        info: MODEL_INFO[m.name] || { label: m.name, tag: '', speed: 2 },
      }))
      .sort((a, b) => (known.indexOf(a.name) - known.indexOf(b.name)) || a.size - b.size);
  } catch (e) {
    return [];
  }
}

app.get('/api/models', async (req, res) => {
  const models = await getModels();
  res.json({ models });
});

app.get('/api/model', async (req, res) => {
  const models = await getModels();
  res.json({ model: DEFAULT_MODEL, models, ollamaUrl: OLLAMA_URL });
});

app.post('/api/chat', async (req, res) => {
  const { question, conversation, model } = req.body;
  if (!question || typeof question !== 'string') {
    return res.status(400).json({ error: 'Fråga krävs' });
  }

  // Tillåt klienten att välja modell, fallback till default.
  const selectedModel = (model && typeof model === 'string') ? model : DEFAULT_MODEL;

  const chatHistory = (conversation || []).map((m) => ({
    role: m.role,
    content: m.content,
  }));
  chatHistory.push({
    role: 'user',
    content: buildPrompt(question, conversation || []),
  });

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 120000);

    const ollamaRes = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: selectedModel,
        messages: chatHistory,
        stream: false,
        options: { temperature: 0.3, top_p: 0.9 },
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!ollamaRes.ok) {
      const errText = await ollamaRes.text();
      return res.status(502).json({ error: `Ollama-fel (${ollamaRes.status}) för '${selectedModel}': ${errText}` });
    }

    const data = await ollamaRes.json();
    res.json({ answer: data.message?.content || '', model: selectedModel });
  } catch (err) {
    if (err.name === 'AbortError') {
      return res.status(504).json({ error: 'Begäran tog för lång tid (120s). Försök igen.' });
    }
    res.status(500).json({ error: `Kunde inte nå Ollama: ${err.message}` });
  }
});

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Ogiltig JSON' });
  }
  next(err);
});

app.listen(PORT, HOST, () => {
  console.log(`MathAI körs på http://${HOST}:${PORT}`);
  console.log(`Standardmodell: ${DEFAULT_MODEL} | Ollama: ${OLLAMA_URL}`);
});
