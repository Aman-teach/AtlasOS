import { Router } from "express";
import multer from "multer";
import { logger } from "../lib/logger";

const transcribeRouter = Router();

// Store files in memory for quick forwarding to Deepgram
const upload = multer({ storage: multer.memoryStorage() });

transcribeRouter.post("/", upload.single("audio"), async (req, res) => {
  try {
    const apiKey = process.env.DEEPGRAM_API_KEY;
    if (!apiKey) {
      logger.error("DEEPGRAM_API_KEY environment variable is not set");
      return res.status(500).json({ error: "DEEPGRAM_API_KEY not set" });
    }

    if (!req.file) {
      return res.status(400).json({ error: "No audio file provided" });
    }

    const response = await fetch("https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true", {
      method: "POST",
      headers: {
        "Authorization": `Token ${apiKey}`,
        "Content-Type": req.file.mimetype || "audio/webm",
      },
      body: req.file.buffer
    });

    if (!response.ok) {
      const errorText = await response.text();
      logger.error({ error: errorText, status: response.status }, "Deepgram transcription error");
      return res.status(500).json({ error: "Deepgram transcription failed" });
    }

    const result = await response.json();
    const transcript = result?.results?.channels?.[0]?.alternatives?.[0]?.transcript || "";
    return res.json({ transcript });
  } catch (err: any) {
    logger.error({ err }, "Transcription proxy error");
    res.status(500).json({ error: err.message || "Transcription failed" });
  }
});

export default transcribeRouter;
