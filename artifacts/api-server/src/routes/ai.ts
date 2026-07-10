import { Router } from "express";
import OpenAI from "openai";
import { logger } from "../lib/logger";

const aiRouter = Router();

aiRouter.post("/chat/completions", async (req, res) => {
  const apiKey = process.env.GITHUB_PAT;
  if (!apiKey) {
    logger.error("GITHUB_PAT environment variable is not set");
    return res.status(500).json({ error: "GITHUB_PAT not set" });
  }

  const client = new OpenAI({
    baseURL: "https://models.inference.ai.azure.com",
    apiKey: apiKey,
  });

  try {
    const { messages, model = "gpt-4o", stream = false, tools, tool_choice } = req.body;

    if (stream) {
      const response = await client.chat.completions.create({
        messages,
        model,
        stream: true,
        ...(tools && { tools }),
        ...(tool_choice && { tool_choice }),
      });

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      for await (const chunk of response) {
        res.write(`data: ${JSON.stringify(chunk)}\n\n`);
      }
      res.write('data: [DONE]\n\n');
      res.end();
    } else {
      const response = await client.chat.completions.create({
        messages,
        model,
        stream: false,
        ...(tools && { tools }),
        ...(tool_choice && { tool_choice }),
      });
      res.json(response);
    }
  } catch (err: any) {
    logger.error({ err }, "AI Proxy Error");
    res.status(500).json({ error: err.message || "AI request failed" });
  }
});

export default aiRouter;
