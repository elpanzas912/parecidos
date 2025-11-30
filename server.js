require('dotenv').config();
const express = require('express');
const multer = require('multer');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { getCelebrityImage } = require('./imageSearch');

const app = express();
const port = process.env.PORT || 3000;

// Configuración de subida
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

app.use(express.static('public'));

// --- CONFIGURACIÓN DEL SISTEMA BIOMÉTRICO ---
const biometricService = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// NOTA: Configuración del motor de análisis
const ENGINE_VERSION = "gemini-3-pro-preview";

function fileToGenerativePart(buffer, mimeType) {
    return {
        inlineData: {
            data: buffer.toString("base64"),
            mimeType
        },
    };
}

app.post('/analyze', upload.single('photo'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No se subió ninguna imagen' });
        }

        const model = biometricService.getGenerativeModel({ model: ENGINE_VERSION });

        const prompt = `
      Actúa como un sistema avanzado de análisis biométrico. Analiza los rasgos faciales de esta imagen y encuentra las 3 celebridades o figuras públicas MÁS parecidas físicamente.
      
      Responde SOLAMENTE con un array JSON válido. Formato:
      [
        {
            "celebrity": "Nombre del Sujeto 1 (en inglés)",
            "percentage": "95",
            "reason": "Breve nota técnica"
        },
        {
            "celebrity": "Nombre del Sujeto 2 (en inglés)",
            "percentage": "88",
            "reason": "Breve nota técnica"
        },
        {
            "celebrity": "Nombre del Sujeto 3 (en inglés)",
            "percentage": "75",
            "reason": "Breve nota técnica"
        }
      ]
      NO añadas markdown, ni comillas extra, solo el JSON crudo.
    `;

        const imagePart = fileToGenerativePart(req.file.buffer, req.file.mimetype);
        const result = await model.generateContent([prompt, imagePart]);
        const response = await result.response;

        let text = response.text();
        // Limpieza extra por si el modelo pone bloques de código
        text = text.replace(/```json/g, '').replace(/```/g, '').trim();

        let jsonResponse;
        try {
            jsonResponse = JSON.parse(text);
            // Si devuelve un objeto en lugar de array, lo metemos en un array
            if (!Array.isArray(jsonResponse)) {
                jsonResponse = [jsonResponse];
            }
        } catch (e) {
            console.error("Error parseando JSON:", text);
            return res.status(500).json({ error: 'Error analizando respuesta biométrica.' });
        }

        // Paso extra: Buscar la foto de cada famoso
        // Usamos Promise.all para hacerlo en paralelo
        const resultsWithImages = await Promise.all(jsonResponse.map(async (item) => {
            const imgUrl = await getCelebrityImage(item.celebrity);
            return {
                ...item,
                imageUrl: imgUrl
            };
        }));

        res.json(resultsWithImages);

    } catch (error) {
        console.error("Error en el servidor:", error);
        res.status(500).json({ error: 'Error procesando la solicitud.' });
    }
});

app.listen(port, () => {
    console.log(`App corriendo en http://localhost:${port}`);
});