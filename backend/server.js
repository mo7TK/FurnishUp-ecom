require("dotenv").config();

const path = require("path");
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const connectDB = require("./config/db");
const produitRoutes = require("./routes/produitRoutes");
const userRoutes = require("./routes/userRoutes");
const commandeRoutes = require("./routes/commandeRoutes");
const chatbotRoute = require("./routes/chatbotRoute");

for (const variable of ["MONGO_URI", "JWT_SECRET"]) {
  if (!process.env[variable]) {
    console.error(`Variable d'environnement manquante : ${variable}`);
    process.exit(1);
  }
}

connectDB();

const app = express();

// Derrière le proxy de Render, pour que la limite de requêtes voie la vraie IP
app.set("trust proxy", 1);

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use("/api/produits", produitRoutes);
app.use("/api/auth", userRoutes);
app.use("/api/commande", commandeRoutes);
app.use("/api/chatbot", chatbotRoute);

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError || err.status === 400) {
    return res.status(400).json({ message: err.message });
  }
  console.error("Erreur non gérée :", err);
  res.status(500).json({ message: "Erreur serveur" });
});

const PORT = process.env.PORT || 5005;
app.listen(PORT, () => {
  console.log(`Serveur lancé sur http://localhost:${PORT}`);
});
