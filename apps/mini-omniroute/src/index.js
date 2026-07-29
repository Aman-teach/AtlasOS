const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,HEAD,POST,OPTIONS",
  "Access-Control-Max-Age": "86400",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export default {
  async fetch(request, env, ctx) {
    // Handle CORS preflight requests
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    // Only accept POST requests
    if (request.method !== "POST") {
      return new Response("Mini-OmniRoute Gateway Active", { status: 200, headers: corsHeaders });
    }

    try {
      const clonedRequest = request.clone();
      let payload = await clonedRequest.json();
      
      const requestedModel = payload.model?.toLowerCase() || "llama-3";
      
      // The Brain: Route Determination and Model Translation
      // We map the requested model to specific model strings required by each provider
      const routingPlan = determineRoutingPlan(requestedModel);

      if (routingPlan.length === 0) {
        return new Response(JSON.stringify({ error: "No configured providers available for this model." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      let lastError = "Unknown Error";

      // The Engine: Combo Loop & Key Rotation
      for (const provider of routingPlan) {
        // Parse keys from environment variable (expects comma-separated string)
        const keysStr = env[`${provider.id}_KEYS`];
        if (!keysStr) continue;

        // Split and trim the keys, filtering out empty ones
        const keys = keysStr.split(',').map(k => k.trim()).filter(k => k.length > 0);
        if (keys.length === 0) continue;

        // Randomize the keys to create stateless Round-Robin load balancing
        const shuffledKeys = keys.sort(() => 0.5 - Math.random());

        for (const key of shuffledKeys) {
          try {
            // Translate the model name to what this specific provider expects
            const providerPayload = { ...payload, model: provider.mappedModel };

            const response = await fetch(provider.url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${key}`
              },
              body: JSON.stringify(providerPayload)
            });

            // If success, return immediately to AtlasOS
            if (response.ok) {
              const newResponse = new Response(response.body, response);
              // Append CORS headers to the successful response
              Object.keys(corsHeaders).forEach(k => newResponse.headers.set(k, corsHeaders[k]));
              return newResponse;
            }

            // Circuit Breaker Logic
            if (response.status === 429) {
              lastError = `[${provider.id}] Rate limited (429). Rotating key...`;
              console.warn(lastError);
              continue; // Try next key
            }

            if (response.status >= 500) {
              lastError = `[${provider.id}] Server Error (${response.status}). Rotating key...`;
              console.warn(lastError);
              continue; // Try next key
            }

            // If it's a 400-level error (other than 429), it's likely a bad request/unsupported model
            // We should fall back to the next provider instead of retrying another key on the same provider
            lastError = `[${provider.id}] Bad Request (${response.status}): ${await response.text()}`;
            console.error(lastError);
            break; // Break inner loop, try next provider in the chain

          } catch (err) {
            lastError = `[${provider.id}] Network Error: ${err.message}`;
            console.error(lastError);
            break; // Network failure, try next provider
          }
        }
      }

      // If all combos and keys fail
      return new Response(JSON.stringify({ 
        error: "Mini-OmniRoute Exhausted all Fallbacks", 
        details: lastError 
      }), { 
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });

    } catch (err) {
      return new Response(JSON.stringify({ error: "Invalid Request Payload", details: err.message }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
  }
};

/**
 * Determines the optimal fallback chain and model translations based on the requested model.
 */
function determineRoutingPlan(requestedModel) {
  const isLlama = requestedModel.includes("llama") || requestedModel.includes("fast");
  const isGpt = requestedModel.includes("gpt") || requestedModel.includes("4o");
  const isGemini = requestedModel.includes("gemini");
  
  if (isLlama) {
    return [
      { id: "GROQ", url: "https://api.groq.com/openai/v1/chat/completions", mappedModel: "llama-3.3-70b-versatile" },
      { id: "NARA", url: "https://api.nara.ai/v1/chat/completions", mappedModel: "llama-3.1-70b" },
      { id: "CEREBRAS", url: "https://api.cerebras.ai/v1/chat/completions", mappedModel: "llama3.3-70b" },
      { id: "NVIDIA", url: "https://integrate.api.nvidia.com/v1/chat/completions", mappedModel: "meta/llama-3.3-70b-instruct" },
      { id: "GITHUB", url: "https://models.inference.ai.azure.com/chat/completions", mappedModel: "Meta-Llama-3.1-70B-Instruct" },
      { id: "OPENROUTER", url: "https://openrouter.ai/api/v1/chat/completions", mappedModel: "openrouter/free" }
    ];
  }
  
  if (isGpt) {
    return [
      { id: "GITHUB", url: "https://models.inference.ai.azure.com/chat/completions", mappedModel: "gpt-4o" },
      { id: "NARA", url: "https://api.nara.ai/v1/chat/completions", mappedModel: "gpt-4o" },
      { id: "OPENROUTER", url: "https://openrouter.ai/api/v1/chat/completions", mappedModel: "openrouter/free" }
    ];
  }

  if (isGemini) {
    return [
      { id: "GOOGLE", url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", mappedModel: "gemini-1.5-flash" },
      { id: "OPENROUTER", url: "https://openrouter.ai/api/v1/chat/completions", mappedModel: "google/gemini-2.0-flash-exp:free" }
    ];
  }

  // Default Catch-all routing
  return [
    { id: "GROQ", url: "https://api.groq.com/openai/v1/chat/completions", mappedModel: "llama-3.3-70b-versatile" },
    { id: "GITHUB", url: "https://models.inference.ai.azure.com/chat/completions", mappedModel: "gpt-4o" },
    { id: "GOOGLE", url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", mappedModel: "gemini-1.5-flash" },
    { id: "OPENROUTER", url: "https://openrouter.ai/api/v1/chat/completions", mappedModel: "openrouter/free" }
  ];
}
