# MathAI

MathAI is a web app that explains mathematics step by step. It uses a local
language model served by [Ollama](https://ollama.com).

## Requirements

- Node.js 22 or newer
- Ollama

## Install and run

Clone the repository, install its dependencies, download the small
`llama3.2:3b` model, and start the app:

```bash
git clone https://github.com/koholmaLinus/math-ai.git
cd math-ai
npm install
ollama pull llama3.2:3b
MATH_AI_MODEL=llama3.2:3b npm start
```

Open [http://localhost:4000](http://localhost:4000). The app uses Ollama at
`http://localhost:11434` by default.

The default model, `glm-4.7-flash:q4_K_M`, is about 19 GB and requires a more
powerful computer. For weaker computers, use `llama3.2:3b`, which is about 2 GB.
To use a different model, pull it with `ollama pull` and set `MATH_AI_MODEL`
when starting the app.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `4000` | Web app port |
| `HOST` | `127.0.0.1` | Address the server listens on |
| `OLLAMA_URL` | `http://localhost:11434` | Ollama server URL |
| `MATH_AI_MODEL` | `glm-4.7-flash:q4_K_M` | Default Ollama model |

## Development

```bash
npm test
npm audit
```

The automated chat API test starts the app with a local Ollama mock; it does not
download a model or require a running Ollama instance. See
[CONTRIBUTING.md](CONTRIBUTING.md) for contribution and test instructions.

## Documentation

- [Swedish README](README.sv.md)
- [Contributing guide](CONTRIBUTING.md)
