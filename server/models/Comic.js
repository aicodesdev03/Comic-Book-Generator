const mongoose = require("mongoose");

const BubbleSchema = new mongoose.Schema({
  char: { type: String, required: true },
  text: { type: String, required: true },
  x: { type: Number, required: true },
  y: { type: Number, required: true }
});

const PanelSchema = new mongoose.Schema({
  panelId: { type: Number, required: true },
  focus: { type: String },
  image: { type: String },
  caption: { type: String },
  prompt: { type: String },
  bubbles: [BubbleSchema]
});

const PageSchema = new mongoose.Schema({
  pageNumber: { type: Number, required: true },
  layout: { type: String, default: "regular" },
  panels: [PanelSchema]
});

const SubtitleSchema = new mongoose.Schema({
  start: { type: Number, required: true },
  end: { type: Number, required: true },
  char: { type: String, required: true },
  text: { type: String, required: true }
});

const ComicSchema = new mongoose.Schema({
  projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
  title: { type: String, required: true },
  desc: { type: String },
  pages: [PageSchema],
  video_url: { type: String },
  subtitles: [SubtitleSchema],
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("Comic", ComicSchema);
