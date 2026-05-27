const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const { v4: uuidv4 } = require("uuid");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const pdfParse = require("pdf-parse");
const { spawn } = require("child_process");

const { connectDB } = require("./config/db");
const User = require("./models/User");
const Project = require("./models/Project");
const Comic = require("./models/Comic");
const Lore = require("./models/Lore");
const { generateComicWithAgents, CHARACTERS, getEmbedding, cosineSimilarity } = require("./services/agentFlow");

require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 8000;
const JWT_SECRET = process.env.JWT_SECRET || "cyber-manga-secret-key-99";

app.use(cors());
app.use(express.json());

// Ensure uploads folder exists
const UPLOADS_DIR = path.join(__dirname, "uploads");
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Multer configuration for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  }
});
const upload = multer({ storage });

// JWT Authentication Middleware
const authenticate = (req, res, next) => {
  const header = req.headers["authorization"];
  const token = header && header.split(" ")[1];
  if (!token) return res.status(401).json({ error: "Access denied" });
  try {
    const verified = jwt.verify(token, JWT_SECRET);
    req.user = verified;
    next();
  } catch (err) {
    res.status(400).json({ error: "Invalid token" });
  }
};

// Connect to MongoDB
connectDB();

// ==========================================
// AUTH ENDPOINTS
// ==========================================

app.post("/api/auth/register", async (req, res) => {
  const { username, email, password } = req.body;
  if (!username || !email || !password) {
    return res.status(400).json({ error: "All fields are required" });
  }
  
  try {
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: "Email already registered" });
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    const newUser = new User({
      username,
      email,
      password: hashedPassword
    });

    await newUser.save();

    const token = jwt.sign({ id: newUser._id, username: newUser.username }, JWT_SECRET);
    res.json({ token, username: newUser.username });
  } catch (err) {
    console.error("Registration error:", err);
    res.status(500).json({ error: "Failed to register user" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Missing email or password" });
  }

  try {
    const user = await User.findOne({ email });
    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(400).json({ error: "Invalid credentials" });
    }

    const token = jwt.sign({ id: user._id, username: user.username }, JWT_SECRET);
    res.json({ token, username: user.username });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Failed to sign in" });
  }
});

// ==========================================
// WORKSPACE / PROJECT ENDPOINTS
// ==========================================

app.get("/api/projects", authenticate, async (req, res) => {
  try {
    const projects = await Project.find({ userId: req.user.id }).sort({ createdAt: -1 });
    res.json(projects);
  } catch (err) {
    console.error("Fetch projects error:", err);
    res.status(500).json({ error: "Failed to retrieve projects" });
  }
});

app.post("/api/projects/upload", authenticate, upload.single("file"), async (req, res) => {
  const file = req.file;
  const title = req.body.title || "Untitled Project";
  if (!file) return res.status(400).json({ error: "No file uploaded" });

  let documentText = "";
  try {
    if (file.mimetype === "application/pdf") {
      const dataBuffer = fs.readFileSync(file.path);
      const pdfData = await pdfParse(dataBuffer);
      documentText = pdfData.text;
    } else {
      documentText = fs.readFileSync(file.path, "utf8");
    }
  } catch (err) {
    console.error("Document parsing failed:", err);
    documentText = "Failed to parse document text. Loaded metadata only.";
  }

  try {
    const newProject = new Project({
      userId: req.user.id,
      title,
      documentName: file.originalname,
      summary: documentText.slice(0, 500) + (documentText.length > 500 ? "..." : ""),
      fullText: documentText,
      status: "pending"
    });

    await newProject.save();
    res.json(newProject);
  } catch (err) {
    console.error("Project save error:", err);
    res.status(500).json({ error: "Failed to create project" });
  }
});

// ==========================================
// COMIC ENDPOINTS
// ==========================================

app.get("/api/comics/:projectId", authenticate, async (req, res) => {
  try {
    const projectComic = await Comic.findOne({ projectId: req.params.projectId });
    if (!projectComic) return res.status(404).json({ error: "No comic generated yet for this project" });
    res.json(projectComic);
  } catch (err) {
    console.error("Get comic error:", err);
    res.status(500).json({ error: "Failed to retrieve comic" });
  }
});

app.post("/api/comics/generate", authenticate, async (req, res) => {
  const { projectId } = req.body;
  if (!projectId) return res.status(400).json({ error: "Project ID is required" });

  try {
    const project = await Project.findOne({ _id: projectId, userId: req.user.id });
    if (!project) return res.status(404).json({ error: "Project not found" });

    // Update status to generating
    project.status = "generating";
    await project.save();

    // Start background agent generation
    console.log(`Starting AI Swarm for Project ${project.title}`);
    
    // We launch JavaScript Multi-Agent flow as it is robust and does not require python installed
    generateComicWithAgents(project._id, project.fullText, project.title)
      .then(async (generatedComic) => {
        // Save generated comic
        await Comic.findOneAndUpdate(
          { projectId: project._id },
          generatedComic,
          { upsert: true, new: true }
        );

        // Save concept to Lore index
        const newLore = new Lore({
          projectId: project._id,
          concept: project.title,
          explanation: generatedComic.desc
        });
        await newLore.save();

        // Update project status to completed
        project.status = "completed";
        project.summary = generatedComic.desc;
        await project.save();
        console.log(`AI Swarm complete for Project ${project.title}`);
      })
      .catch(async (err) => {
        console.error("AI Swarm generation failed:", err);
        project.status = "failed";
        await project.save();
      });

    res.json({ message: "Generation started in the background", status: "generating" });

  } catch (err) {
    console.error("Trigger generate error:", err);
    res.status(500).json({ error: "Failed to start generation" });
  }
});

app.post("/api/comics/save", authenticate, async (req, res) => {
  const { projectId, comic } = req.body;
  if (!projectId || !comic) return res.status(400).json({ error: "Missing fields" });

  try {
    const project = await Project.findOne({ _id: projectId, userId: req.user.id });
    if (!project) return res.status(404).json({ error: "Project not found" });

    const updatedComic = await Comic.findOneAndUpdate(
      { projectId },
      { 
        $set: { 
          pages: comic.pages, 
          subtitles: comic.subtitles, 
          title: comic.title, 
          desc: comic.desc 
        } 
      },
      { new: true }
    );
    res.json(updatedComic);
  } catch (err) {
    console.error("Save comic error:", err);
    res.status(500).json({ error: "Failed to save comic layout" });
  }
});

// ==========================================
// QDRANT LORE ENDPOINTS (Uses local vector indexing)
// ==========================================

app.get("/api/lore", async (req, res) => {
  const query = req.query.query || "";
  try {
    const allLore = await Lore.find({});
    if (!query) return res.json(allLore);

    // Perform local Vector Similarity (Qdrant mock using md5 embeddings)
    const queryVector = getEmbedding(query);
    const scoredLore = allLore.map(item => {
      const itemVector = getEmbedding(`${item.concept}: ${item.explanation}`);
      const score = cosineSimilarity(queryVector, itemVector);
      return { item, score };
    });

    // Sort by descending similarity and filter relevant ones
    const results = scoredLore
      .filter(r => r.score > 0.15) // threshold
      .sort((a, b) => b.score - a.score)
      .map(r => ({
        concept: r.item.concept,
        explanation: r.item.explanation,
        score: r.score
      }));

    res.json(results);
  } catch (err) {
    console.error("Get lore error:", err);
    res.status(500).json({ error: "Failed to retrieve lore" });
  }
});

app.post("/api/lore/add", authenticate, async (req, res) => {
  const { concept, explanation } = req.body;
  if (!concept || !explanation) return res.status(400).json({ error: "Missing fields" });

  try {
    const newLore = new Lore({
      concept,
      explanation
    });
    await newLore.save();
    res.json(newLore);
  } catch (err) {
    console.error("Add lore error:", err);
    res.status(500).json({ error: "Failed to add lore entry" });
  }
});

// ==========================================
// CHARACTER PROFILES ENDPOINT
// ==========================================
app.get("/api/characters", (req, res) => {
  res.json(CHARACTERS);
});

// Serve static assets correctly
const STATIC_ASSETS_DIR = path.join(__dirname, "public/assets");
if (!fs.existsSync(STATIC_ASSETS_DIR)) {
  fs.mkdirSync(STATIC_ASSETS_DIR, { recursive: true });
}
app.use("/assets", express.static(STATIC_ASSETS_DIR));

app.listen(PORT, () => {
  console.log(`Express MERN Server running on port ${PORT}`);
});
