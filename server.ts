import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

const app = express();
app.use(express.json({ limit: '1mb' }));

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.post('/api/coach', async (req, res) => {
  try {
    const { fen, pgn, lastMoveSan, evalText, bestMove, question } = req.body ?? {};
    if (typeof fen !== 'string' || typeof question !== 'string' || !question.trim()) {
      res.status(400).json({ error: 'Se requiere FEN y pregunta válida.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_NO_CONFIGURED',
        message: 'API de Gemini no configurada en el entorno.',
      });
      return;
    }

    const prompt = [
      `Posición FEN actual: ${fen}`,
      lastMoveSan ? `Última jugada: ${lastMoveSan}` : null,
      evalText ? `Evaluación del motor: ${evalText}` : null,
      bestMove ? `Mejor jugada sugerida (UCI): ${bestMove}` : null,
      pgn ? `Secuencia PGN reciente: ${String(pgn).slice(-350)}` : null,
      `Pregunta del jugador: ${question.trim()}`,
    ]
      .filter(Boolean)
      .join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'Eres un Gran Maestro y Entrenador técnico de ajedrez. Responde en español claro, directo y práctico en un máximo de 3-4 frases cortas. Cita casillas concretas y planes tácticos o estratégicos reales de la posición FEN dada. No inventes jugadas ilegales.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const text = response.text?.trim();
    if (!text) {
      res.status(502).json({ error: 'Respuesta vacía del modelo.' });
      return;
    }

    res.json({ reply: text, source: 'gemini' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error interno de Gemini';
    res.status(502).json({ error: 'GEMINI_ERROR', message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ajedrez server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
