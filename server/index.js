import express from "express";
import cors from "cors";
import analyzeRouter from "./routes/analyze.js";
import fileRouter from "./routes/file.js";
import explainRouter from "./routes/explain.js";

const app = express();

app.use(cors());
app.use(express.json());

app.use("/file", fileRouter);

// 🔥 THIS MUST MATCH THE FRONTEND
app.use("/analyze", analyzeRouter);
app.use("/api/explain-file", explainRouter);

app.listen(5174, () => {
  console.log("Proxy server listening on http://localhost:5174");
});
