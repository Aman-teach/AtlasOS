const keys = {
    cloudflare: {
        accountId: "4daadf83b4d1ed55baac4efa4f8bd005",
        token: "cfat_fKFKvcQmW4IwX2zJzfvfh3FdBX1VbgdKXjci2SCXc2c7d4c9",
        model: "@cf/meta/llama-3.3-70b-instruct-fp8-fast"
    },
    github: {
        key: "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",
        model: "gpt-4o"
    },
    openrouter: {
        key: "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",
        model: "tencent/hy3:free"
    },
    nvidia: {
        key: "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",
        model: "meta/llama-3.1-8b-instruct"
    }
};

const messages = [{ role: "user", content: "Say the exact word: SUCCESS. Nothing else." }];

async function testCloudflare() {
    console.log("Testing 2. Cloudflare Workers AI...");
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${keys.cloudflare.accountId}/ai/v1/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${keys.cloudflare.token}` },
        body: JSON.stringify({ model: keys.cloudflare.model, messages })
    });
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    console.log("✅ Cloudflare Success:", data.choices[0].message.content);
}

async function testGithub() {
    console.log("Testing 3. GitHub Models...");
    const res = await fetch("https://models.inference.ai.azure.com/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${keys.github.key}` },
        body: JSON.stringify({ model: keys.github.model, messages })
    });
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    console.log("✅ GitHub Success:", data.choices[0].message.content);
}

async function testOpenRouter() {
    console.log("Testing 5. OpenRouter...");
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { 
            "Content-Type": "application/json", 
            "Authorization": `Bearer ${keys.openrouter.key}`,
            "HTTP-Referer": "http://localhost",
            "X-Title": "Test"
        },
        body: JSON.stringify({ model: keys.openrouter.model, messages })
    });
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    console.log("✅ OpenRouter Success:", data.choices[0].message.content);
}

async function testNvidia() {
    console.log("Testing 6. NVIDIA NIM...");
    const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${keys.nvidia.key}` },
        body: JSON.stringify({ model: keys.nvidia.model, messages })
    });
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    console.log("✅ NVIDIA Success:", data.choices[0].message.content);
}

async function run() {
    try { await testCloudflare(); } catch(e) { console.error("❌ Cloudflare Failed:", e.message); }
    try { await testGithub(); } catch(e) { console.error("❌ GitHub Failed:", e.message); }
    try { await testOpenRouter(); } catch(e) { console.error("❌ OpenRouter Failed:", e.message); }
    try { await testNvidia(); } catch(e) { console.error("❌ NVIDIA Failed:", e.message); }
}

run();
