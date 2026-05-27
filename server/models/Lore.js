const mongoose = require("mongoose");

const LoreSchema = new mongoose.Schema({
  projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project" },
  concept: { type: String, required: true },
  explanation: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("Lore", LoreSchema);
