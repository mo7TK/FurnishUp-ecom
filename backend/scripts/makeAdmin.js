// Donne le rôle admin à un compte existant : npm run make-admin -- email@exemple.com
require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/userModel");

(async () => {
  const email = process.argv[2];
  if (!email) throw new Error("Usage : npm run make-admin -- email@exemple.com");

  await mongoose.connect(process.env.MONGO_URI);
  const user = await User.findOneAndUpdate({ email }, { role: "admin" });
  if (!user) throw new Error(`Aucun compte avec l'email ${email}`);
  console.log(`${email} est maintenant administrateur`);
})()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
