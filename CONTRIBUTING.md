# Contributing

Thanks for helping improve MathAI.

## Set up locally

Use Node.js 22 or newer. To run the app with the small Ollama model:

```bash
git clone https://github.com/koholmaLinus/math-ai.git
cd math-ai
npm install
ollama pull llama3.2:3b
MATH_AI_MODEL=llama3.2:3b npm start
```

Open [http://localhost:4000](http://localhost:4000). Ollama must be running
locally. The automated test suite does not require Ollama or a downloaded model.

## Before opening a pull request

Run the same dependency audit and chat API test used in CI:

```bash
npm audit
npm test
```

Please keep changes focused, describe user-visible changes in the pull request,
and include the commands or tests you ran. Do not include real API keys,
credentials, or other secrets.

## Automated chat API test

`npm test` starts the app and a temporary local mock of Ollama. The mock provides
the model-list and chat endpoints, so the test can verify the API request and
response without downloading a model.
