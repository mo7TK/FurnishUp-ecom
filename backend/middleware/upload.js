const crypto = require("crypto");
const path = require("path");
const multer = require("multer");

// L'extension vient du type du fichier, jamais du nom envoyé par le client
const EXTENSIONS = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const storage = multer.diskStorage({
  destination: path.join(__dirname, "..", "uploads"),
  filename: (req, file, cb) => {
    const suffixe = crypto.randomBytes(4).toString("hex");
    cb(null, `${Date.now()}-${suffixe}${EXTENSIONS[file.mimetype]}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (EXTENSIONS[file.mimetype]) return cb(null, true);
  const erreur = new Error("Seules les images JPG, PNG, WebP et GIF sont autorisées");
  erreur.status = 400;
  cb(erreur);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 Mo
});

// Chemin enregistré en base : toujours avec "/", quel que soit le système
upload.cheminPublic = (file) => `uploads/${file.filename}`;

module.exports = upload;
