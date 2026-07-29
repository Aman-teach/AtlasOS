require('dotenv').config();

const keys = {
    cloudflare: {
        accountId: process.env.CLOUDFLARE_ACCOUNT_ID,
        token: process.env.CLOUDFLARE_API_TOKEN,
        model: "@cf/meta/llama-3.3-70b-instruct-fp8-fast"
    },
    github: {
        key: process.env.GITHUB_PAT,
        model: "gpt-4o"
    },
    openrouter: {
        key: process.env.OPENROUTER_API_KEY,
        model: "tencent/hy3:free"
    },
    nvidia: {
        key: process.env.NVIDIA_API_KEY,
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
