import { Pinecone } from '@pinecone-database/pinecone';

const apiKey = 'pcsk_6XgCS2_6Ne7Y9LsfcH3GWbw9AFKpphXLwcbGcSckSkavLVUwNWAYL41nPWkgqZTPGVC2R1';

async function main() {
    try {
        console.log('Connecting to Pinecone...');
        const pc = new Pinecone({ apiKey });
        
        const indexName = 'atlas-os';
        
        const existingIndexes = await pc.listIndexes();
        if (existingIndexes.indexes?.some(i => i.name === indexName)) {
            console.log(`✅ Index '${indexName}' already exists.`);
            return;
        }

        console.log(`Creating index '${indexName}' with dimension 1536...`);
        await pc.createIndex({
            name: indexName,
            dimension: 1536,
            metric: 'cosine',
            spec: {
                serverless: {
                    cloud: 'aws',
                    region: 'us-east-1'
                }
            }
        });
        console.log(`✅ Index '${indexName}' created successfully.`);
        
    } catch (error) {
        console.error('Error setting up Pinecone:', error);
    }
}

main();
