const express = require("express");
const multer = require("multer");
const path = require("path");
const DocumentIntelligence = require("@azure-rest/ai-document-intelligence").default;
const { getLongRunningPoller, isUnexpected } = require("@azure-rest/ai-document-intelligence");

const app = express();
const port = 3000;

// Configuración de multer para subir archivos
const upload = multer({ storage: multer.memoryStorage() });

// Configuración de Azure
const endpoint = "";
const key = "";

// Servir archivos estáticos (index.html, CSS, JS)
app.use(express.static(path.join(__dirname, "public")));

// Función para obtener texto de spans
function* getTextOfSpans(content, spans) {
  for (const span of spans) {
    yield content.slice(span.offset, span.offset + span.length);
  }
}

// Ruta para recibir PDF desde fetch()
app.post("/api/analyze-pdf", upload.single("pdfFile"), async (req, res) => {
  try {
    const fileBuffer = req.file.buffer;
    const contentType = req.file.mimetype;

    const client = DocumentIntelligence(endpoint, { key });

    const initialResponse = await client
      .path("/documentModels/{modelId}:analyze", "prebuilt-read")
      .post({
        headers: { "Content-Type": contentType },
        body: fileBuffer,
      });

    if (isUnexpected(initialResponse)) {
      throw initialResponse.body.error;
    }

    const poller = getLongRunningPoller(client, initialResponse);
    const analyzeResult = (await poller.pollUntilDone()).body.analyzeResult;

    const pages = analyzeResult?.pages || [];

    res.json({ pages }); // Devuelve JSON con las páginas y líneas
  } catch (error) {
    console.error("Ocurrió un error:", error);
    res.status(500).json({ error: error.message || "Error al procesar PDF" });
  }
});

// Iniciar servidor
app.listen(port, () => {
  console.log(`Servidor corriendo en http://localhost:${port}`);
});
