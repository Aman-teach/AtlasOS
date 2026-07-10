import { Router } from "express";
import OpenAI from "openai";
import { Pinecone } from '@pinecone-database/pinecone';

const router = Router();
const apiKey = process.env.GITHUB_PAT || process.env.OPENAI_API_KEY;
const openai = new OpenAI({
    baseURL: process.env.GITHUB_PAT ? "https://models.inference.ai.azure.com" : undefined,
    apiKey: apiKey,
});
const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY || 'pcsk_6XgCS2_6Ne7Y9LsfcH3GWbw9AFKpphXLwcbGcSckSkavLVUwNWAYL41nPWkgqZTPGVC2R1' });
const index = pc.index('atlas-os');

router.post("/sync", async (req, res) => {
    try {
        const { text, documentId, type } = req.body;
        if (!text || !documentId) {
            return res.status(400).json({ error: "Missing text or documentId" });
        }

        // Get embedding from OpenAI
        const embeddingRes = await openai.embeddings.create({
            model: "text-embedding-3-small",
            input: text,
        });
        const vector = embeddingRes.data[0].embedding;

        // Upsert to Pinecone
        await index.upsert([{
            id: documentId,
            values: vector,
            metadata: {
                text: text.substring(0, 5000), // store up to 5k chars in metadata
                type: type || 'unknown'
            }
        }]);

        res.json({ success: true, documentId });
    } catch (error) {
        console.error("Error syncing embedding:", error);
        res.status(500).json({ error: "Failed to sync embedding" });
    }
});

router.post("/search", async (req, res) => {
    try {
        const { query, topK = 3 } = req.body;
        if (!query) {
            return res.status(400).json({ error: "Missing query" });
        }

        // Embed the query
        const embeddingRes = await openai.embeddings.create({
            model: "text-embedding-3-small",
            input: query,
        });
        const queryVector = embeddingRes.data[0].embedding;

        // Search Pinecone
        const searchResults = await index.query({
            vector: queryVector,
            topK,
            includeMetadata: true
        });

        const matches = searchResults.matches.map(m => ({
            score: m.score,
            documentId: m.id,
            text: m.metadata?.text,
            type: m.metadata?.type
        }));

        res.json({ matches });
    } catch (error) {
        console.error("Error searching embeddings:", error);
        res.status(500).json({ error: "Failed to search embeddings" });
    }
});

export default router;
