# MathAI — Matematik-AI

En webbaserad matematik-AI som förklarar **hur** matematik fungerar, steg för steg, med naturligt språk och LaTeX-formler.

Backend: Node.js + Express, som pratar med din **lokala LLM via Ollama**.
Frontend: Vacker responsiv webbapp med KaTeX (formler), Markdown-rendering, mörkt/ljust tema och chat-gränssnitt.

## Krav
- Node.js (v22+)
- [Ollama](https://ollama.com) som körs lokalt på `http://localhost:11434`
- En modell nedladdad i Ollama (default: `glm-4.7-flash:q4_K_M`, ändra via miljövariabel)

## Kom igång

```bash
cd ~/Projects/math-ai
npm install
npm start
```

Öppna sedan **http://localhost:4000** i webbläsaren.

### Konfiguration (miljövariabler)
| Variabel | Default | Beskrivning |
|----------|---------|-------------|
| `PORT` | `4000` | Port för webbappen |
| `HOST` | `127.0.0.1` | Bind-adress för webbservern |
| `OLLAMA_URL` | `http://localhost:11434` | Adress till Ollama |
| `MATH_AI_MODEL` | `glm-4.7-flash:q4_K_M` | Vilken modell som används |

Exempel med annan modell:
```bash
MATH_AI_MODEL=llama3 npm start
```

## Kör som systemd-tjänst (rekommenderat)

En systemd user service hanterar att servern alltid körs och startar om automatiskt.

```bash
systemctl --user enable --now math-ai
systemctl --user status math-ai
```

Loggar:
```bash
journalctl --user -u math-ai -f
```

## Mer information
- Första frågan kan ta 1–2 minuter medan den 19 GB stora modellen laddas in i minnet.
- Ollama körs separat och fortsätter köra som egen tjänst.
