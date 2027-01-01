const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');
const { after, before, test } = require('node:test');

const serverPath = path.join(__dirname, '..', 'server.js');
let mockServer;
let appProcess;
let appOrigin;
let lastChatRequest;
let appOutput = '';

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.removeListener('error', reject);
      resolve(server.address().port);
    });
  });
}

function getAvailablePort() {
  const server = net.createServer();
  return listen(server).then((port) => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve(port));
  }));
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

before(async () => {
  mockServer = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');

    if (req.method === 'GET' && req.url === '/api/tags') {
      res.end(JSON.stringify({
        models: [{ name: 'llama3.2:3b', size: 2010000000 }],
      }));
      return;
    }

    if (req.method === 'POST' && req.url === '/api/chat') {
      let body = '';
      req.on('data', (chunk) => { body += chunk; });
      req.on('end', () => {
        try {
          lastChatRequest = JSON.parse(body);
        } catch {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: 'Invalid mock request JSON' }));
          return;
        }

        res.end(JSON.stringify({
          model: lastChatRequest.model,
          message: {
            role: 'assistant',
            content: 'Mock answer: the derivative is \\(2x\\).',
          },
          done: true,
        }));
      });
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ error: 'Not found' }));
  });

  const mockPort = await listen(mockServer);
  const appPort = await getAvailablePort();
  appOrigin = `http://127.0.0.1:${appPort}`;
  appProcess = spawn(process.execPath, [serverPath], {
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(appPort),
      OLLAMA_URL: `http://127.0.0.1:${mockPort}`,
      MATH_AI_MODEL: 'llama3.2:3b',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  appProcess.stdout.on('data', (chunk) => { appOutput += chunk; });
  appProcess.stderr.on('data', (chunk) => { appOutput += chunk; });

  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (appProcess.exitCode !== null) {
      throw new Error(`App exited before it was ready:\n${appOutput}`);
    }
    try {
      const response = await fetch(`${appOrigin}/api/model`);
      if (response.ok) return;
    } catch {
      await delay(100);
    }
  }
  throw new Error(`App did not become ready:\n${appOutput}`);
});

after(async () => {
  if (appProcess && appProcess.exitCode === null && appProcess.signalCode === null) {
    appProcess.kill('SIGTERM');
    await new Promise((resolve) => appProcess.once('exit', resolve));
  }
  if (mockServer) {
    await new Promise((resolve, reject) => {
      mockServer.close((error) => error ? reject(error) : resolve());
    });
  }
});

test('chat API returns the mock answer and sends the selected model', async () => {
  const response = await fetch(`${appOrigin}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question: 'What is the derivative of x squared?',
      conversation: [],
      model: 'llama3.2:3b',
    }),
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body, {
    answer: 'Mock answer: the derivative is \\(2x\\).',
    model: 'llama3.2:3b',
  });
  assert.equal(lastChatRequest.model, 'llama3.2:3b');
  assert.equal(lastChatRequest.stream, false);
  assert.ok(lastChatRequest.messages.some((message) =>
    message.content.includes('What is the derivative of x squared?')));
});

test('chat API returns a concise JSON error for malformed JSON', async () => {
  const response = await fetch(`${appOrigin}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"question":',
  });
  const rawBody = await response.text();

  assert.equal(response.status, 400);
  assert.match(response.headers.get('content-type'), /application\/json/);
  assert.deepEqual(JSON.parse(rawBody), { error: 'Ogiltig JSON' });
  assert.doesNotMatch(rawBody, /SyntaxError|at parse|server\.js:\d+/);
});

test('chat API rejects empty and non-string questions', async () => {
  for (const body of [{}, { question: 42 }]) {
    const response = await fetch(`${appOrigin}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: 'Fråga krävs' });
  }
});
