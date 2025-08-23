// /app/scripts/warm-models.js
const { Ollama } = require('ollama');

const ollama = new Ollama({ host: 'http://localhost:11434' });

async function warmUpModels() {
    console.log('🔥 Warming up AI models...');
    
    try {
        // Warm up text model
        console.log('📝 Warming tinyllama...');
        await ollama.chat({
            model: 'tinyllama',
            messages: [{ role: 'user', content: 'System warming up. Please respond briefly.' }],
            keep_alive: '120m'
        });
        console.log('✅ tinyllama warmed up');

        // Warm up vision model  
        console.log('👁️ Warming moondream...');
        await ollama.chat({
            model: 'moondream',
            messages: [{ role: 'user', content: 'System warming up. Ready for images.' }],
            keep_alive: '120m'
        });
        console.log('✅ moondream warmed up');
        
        console.log('🚀 All models ready for fast responses!');
        
    } catch (error) {
        console.error('❌ Model warming failed:', error.message);
    }
}

// Run warming
// warmUpModels();

module.exports = { warmUpModels }; 