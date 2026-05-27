const crypto = require("crypto");
const OpenAI = require("openai");
const Replicate = require("replicate");
const Project = require("../models/Project");
const Comic = require("../models/Comic");
const Lore = require("../models/Lore");

// Vector Configuration
const VECTOR_SIZE = 384;

/**
 * Generates a deterministic vector representation for text locally (exact match to Python implementation).
 */
function getEmbedding(text) {
  let vector = new Array(VECTOR_SIZE).fill(0.0);
  const words = text.toLowerCase().split(/\s+/).filter(w => w.length > 0);
  if (words.length === 0) return vector;

  for (const word of words) {
    const h = crypto.createHash("md5").update(word, "utf-8").digest("hex");
    for (let i = 0; i < 4; i++) {
      const part = h.slice(i * 8, (i + 1) * 8);
      const val = parseInt(part, 16) % VECTOR_SIZE;
      const sign = i % 2 === 0 ? 1.0 : -1.0;
      vector[val] += sign * (1.0 / words.length);
    }
  }

  let sumSq = 0.0;
  for (let i = 0; i < VECTOR_SIZE; i++) {
    sumSq += vector[i] * vector[i];
  }
  const magnitude = Math.sqrt(sumSq);
  if (magnitude > 0) {
    vector = vector.map(x => x / magnitude);
  }
  return vector;
}

/**
 * Calculates cosine similarity between two vectors.
 */
function cosineSimilarity(vecA, vecB) {
  let dotProduct = 0.0;
  let normA = 0.0;
  let normB = 0.0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

// Character Profiles
const CHARACTERS = [
  {
    id: 1,
    name: "LLM",
    role: "Overconfident Genius",
    visual_desc: "Male anime character, spiky white hair with electric cyan tips, bright glowing cyan eyes, smug smirk, futuristic cyberpunk black suit with glowing trim, dramatic poses.",
    personality: "Fast talker, highly dramatic, hates admitting when wrong, tries to make everything sound creative.",
    color: "#00f0ff"
  },
  {
    id: 2,
    name: "RAG",
    role: "Quiet Fact-Checker",
    visual_desc: "Male anime character, sleek jet-black hair, rectangular glasses, deadpan expression, dark corporate vest, holding a glowing holographic book.",
    personality: "Quiet, literal, relies entirely on written documentation, always correct but boring.",
    color: "#ff007f"
  },
  {
    id: 3,
    name: "Vector DB",
    role: "Memory Whisperer",
    visual_desc: "Male anime character, dark grey hoodie pulled up, glowing green neon symbols on fabric, floating geometric vector dots and spatial matrices.",
    personality: "Mysterious, talks in short lines, philosophical about space and dimensions, searches by vibes.",
    color: "#39ff14"
  },
  {
    id: 4,
    name: "Engineer",
    role: "Confused Human Developer",
    visual_desc: "Male anime character, messy brown hair, eye twitching, holding a large coffee mug, glowing red error holograms around him.",
    personality: "Stressed, trying to keep the team from crashing production, just wants a stable deploy.",
    color: "#ffaa00"
  }
];

// Seed default stories for specific concepts to guarantee beautiful mock outputs
const PRESET_EPISODES = {
  hallucinations: {
    title: "Episode: The Intergalactic Delusion",
    desc: "How temperature and context grounding affect hallucination rates in neural architectures.",
    pages: [
      {
        pageNumber: 1,
        layout: "slanted-left",
        panels: [
          {
            panelId: 1,
            focus: "Engineer",
            image: "/assets/panels/engineer_panic.png",
            caption: "Stressed developer requests urgent server diagnostics.",
            prompt: "stressed engineer staring at error console in futuristic server room",
            bubbles: [{ char: "Engineer", text: "LLM, what do the security reports say?", x: 15, y: 30 }]
          },
          {
            panelId: 2,
            focus: "LLM",
            image: "/assets/panels/llm_smug.png",
            caption: "Overconfident LLM stands on desk posing.",
            prompt: "smug white haired anime LLM guy with glowing cyan eyes posing on desk",
            bubbles: [{ char: "LLM", text: "All logs completely clean! Certified by the Intergalactic Security Alliance of 2035!", x: 45, y: 20 }]
          }
        ]
      },
      {
        pageNumber: 2,
        layout: "regular",
        panels: [
          {
            panelId: 3,
            focus: "RAG",
            image: "/assets/panels/rag_alert.png",
            caption: "RAG runs in holding references.",
            prompt: "RAG anime character with sleek black hair and glasses running holding holographic book",
            bubbles: [{ char: "RAG", text: "Lies! Similarity to Intergalactic index is zero! He hallucinated!", x: 20, y: 35 }]
          },
          {
            panelId: 4,
            focus: "LLM",
            image: "/assets/panels/grounding.png",
            caption: "RAG adjusts temperature to 0.1 and feeds document context.",
            prompt: "RAG slides documents, LLM sweating and dizzy with loading symbols in eyes",
            bubbles: [
              { char: "RAG", text: "Grounding in actual documents. Try again.", x: 10, y: 20 },
              { char: "LLM", text: "Ah... actually, we have a minor firewall warning on port 8080.", x: 55, y: 65 }
            ]
          }
        ]
      }
    ],
    video_url: "/assets/reels/mock_reel.mp4",
    subtitles: [
      { start: 0, end: 3, char: "Engineer", text: "LLM, check our database logs fast!" },
      { start: 3.1, end: 6.5, char: "LLM", text: "All secure! Certified by the Intergalactic Security Alliance!" },
      { start: 6.6, end: 9.5, char: "RAG", text: "Lies! He's hallucinating! Stop!" },
      { start: 9.6, end: 12.0, char: "LLM", text: "Ah... Port 8080 has a firewall error." }
    ]
  }
};

/**
 * Custom JavaScript-based agent workflow using Featherless AI and Replicate APIs.
 * Automatically falls back to mock procedural generator if API keys are missing.
 */
async function generateComicWithAgents(projectId, docText, title) {
  const apiKey = process.env.FEATHERLESS_API_KEY;
  const replicateKey = process.env.REPLICATE_API_TOKEN;

  if (!apiKey || !replicateKey) {
    console.log("AI API Keys missing. Running JS Procedural/Mock Agent Flow.");
    return generateLocalMockComic(projectId, title, docText);
  }

  try {
    const openai = new OpenAI({
      apiKey: apiKey,
      baseURL: "https://api.featherless.ai/v1"
    });

    const replicate = new Replicate({
      auth: replicateKey
    });

    const modelName = process.env.FEATHERLESS_DEFAULT_MODEL || "Qwen/Qwen2.5-72B-Instruct";

    // ----------------------------------------------------
    // AGENT 1: Document Analyzer Agent
    // ----------------------------------------------------
    console.log("[AGENT 1] Document Analyzer extracting insights...");
    const analyzerPrompt = `
      You are the Document Analyzer Agent. Your task is to analyze the following text and extract:
      1. The main technical concept.
      2. 2-3 core insights or key facts.
      3. A simple, funny office metaphor representing how these components interact.
      
      Document Content:
      ${docText.slice(0, 4000)}

      Format your response strictly as JSON with keys: "concept", "insights" (array of strings), "metaphor".
    `;

    const analyzerRes = await openai.chat.completions.create({
      model: modelName,
      messages: [{ role: "user", content: analyzerPrompt }],
      response_format: { type: "json_object" }
    });
    const analysis = JSON.parse(analyzerRes.choices[0].message.content);

    // ----------------------------------------------------
    // AGENT 2: Story Writer Agent
    // ----------------------------------------------------
    console.log("[AGENT 2] Story Writer crafting script...");
    const writerPrompt = `
      You are the Story Writer Agent. Based on this technical concept analysis:
      Concept: ${analysis.concept}
      Insights: ${analysis.insights.join(", ")}
      Metaphor: ${analysis.metaphor}

      Write a comedic 4-panel manga script. The script should feature our core cast of characters:
      - Engineer (worried, developer)
      - LLM (overconfident genius)
      - RAG (fact-checking nerd, loves documentation)
      - Vector DB (mysterious vector memory whisperer)
      
      Generate dialogue and reactions (like sweat-drops, eye-twitches, dramatic poses).
      Format your response strictly as JSON with keys:
      "script": [
        { "panelId": 1, "characterFocus": "...", "dialogue": "...", "caption": "...", "action": "..." },
        ...
      ]
    `;

    const writerRes = await openai.chat.completions.create({
      model: modelName,
      messages: [{ role: "user", content: writerPrompt }],
      response_format: { type: "json_object" }
    });
    const scriptObj = JSON.parse(writerRes.choices[0].message.content);

    // ----------------------------------------------------
    // AGENT 3: Scene Planner Agent
    // ----------------------------------------------------
    console.log("[AGENT 3] Scene Planner designing page layouts...");
    const plannerPrompt = `
      You are the Scene Planner Agent. Take this 4-panel script and arrange it into a 2-page manga comic book.
      Arrange:
      - Page 1 layout: "slanted-left" or "slanted-right" (contains Panel 1 and Panel 2)
      - Page 2 layout: "regular" or "wide" (contains Panel 3 and Panel 4)
      
      Script:
      ${JSON.stringify(scriptObj)}

      For each panel, also place speech bubbles. A speech bubble needs coordinate offsets (x: 0 to 100, y: 0 to 100) representing percentage positions overlaying the generated panel image.
      Format your response strictly as JSON matching this schema:
      {
        "pages": [
          {
            "pageNumber": 1,
            "layout": "slanted-left",
            "panels": [
              {
                "panelId": 1,
                "focus": "character name",
                "caption": "...",
                "action": "...",
                "bubbles": [
                  { "char": "character name", "text": "dialogue text", "x": 20, "y": 30 }
                ]
              },
              ...
            ]
          },
          ...
        ]
      }
    `;

    const plannerRes = await openai.chat.completions.create({
      model: modelName,
      messages: [{ role: "user", content: plannerPrompt }],
      response_format: { type: "json_object" }
    });
    const pagesObj = JSON.parse(plannerRes.choices[0].message.content);

    // ----------------------------------------------------
    // AGENT 4 & 5: Character & Prompt Engineering Agent
    // ----------------------------------------------------
    console.log("[AGENTS 4 & 5] Generating consistent visual prompts...");
    const promptsPrompt = `
      You are the Prompt Engineering Agent. Take these comic pages and generate a descriptive anime prompt for each panel.
      Keep character descriptions consistent:
      - LLM: male anime, white spiky hair, cyan eyes, smug smirk, futuristic cyberpunk suit.
      - RAG: male anime, sleek black hair, glasses, calm deadpan expression, holding a floating glowing holographic book.
      - Vector DB: male anime, dark grey hoodie, glowing green neon symbols.
      - Engineer: male anime, messy brown hair, coffee mug.

      Input Pages Data:
      ${JSON.stringify(pagesObj)}

      Add artistic styles: "manga style, cyberpunk aesthetic, masterpiece, detailed line-art, vibrant accents".
      Format your response strictly as JSON with keys:
      "prompts": [
        { "panelId": 1, "prompt": "complete text-to-image prompt string..." },
        ...
      ]
    `;

    const promptsRes = await openai.chat.completions.create({
      model: modelName,
      messages: [{ role: "user", content: promptsPrompt }],
      response_format: { type: "json_object" }
    });
    const promptsObj = JSON.parse(promptsRes.choices[0].message.content);

    // Map prompts back into panels
    for (const page of pagesObj.pages) {
      for (const panel of page.panels) {
        const match = promptsObj.prompts.find(p => p.panelId === panel.panelId);
        panel.prompt = match ? match.prompt : `cyberpunk anime scene focusing on ${panel.focus}`;
      }
    }

    // ----------------------------------------------------
    // AGENT 6: Comic Panel Generator Agent (Replicate synthesis)
    // ----------------------------------------------------
    console.log("[AGENT 6] Panel Generator invoking Replicate...");
    const mangaModel = process.env.REPLICATE_MANGA_MODEL || "byhal/animagine-xl-3.1";
    for (const page of pagesObj.pages) {
      for (const panel of page.panels) {
        try {
          console.log(`Synthesizing image for Panel ${panel.panelId}...`);
          const output = await replicate.run(mangaModel, {
            input: {
              prompt: panel.prompt,
              negative_prompt: "nsfw, lowres, bad anatomy, bad hands, text, error, missing fingers, extra digits, cropped, worst quality, low quality",
              width: 1024,
              height: 1024,
              num_inference_steps: 28,
              guidance_scale: 7
            }
          });
          panel.image = Array.isArray(output) ? output[0] : String(output);
        } catch (err) {
          console.error(`Image synthesis failed for Panel ${panel.panelId}:`, err.message);
          panel.image = "/assets/office_bg.png"; // Fallback
        }
      }
    }

    // ----------------------------------------------------
    // AGENT 7: Narration Agent (Subtitle sync & Motion video synthesis)
    // ----------------------------------------------------
    console.log("[AGENT 7] Narration Agent synthesizing video reel and subtitles...");
    const subtitlesPrompt = `
      You are the Narration Agent. Based on the story panels, create a subtitle script for a 15-second animated reel.
      Each entry needs: "char" (speaker), "text" (spoken dialogue), "start" (start second e.g. 0.0), "end" (end second e.g. 3.5).
      Ensure total duration is under 15 seconds.
      
      Story Panels:
      ${JSON.stringify(pagesObj)}

      Format response strictly as JSON with keys:
      "subtitles": [
        { "char": "...", "text": "...", "start": 0.0, "end": 3.0 },
        ...
      ]
    `;

    const subRes = await openai.chat.completions.create({
      model: modelName,
      messages: [{ role: "user", content: subtitlesPrompt }],
      response_format: { type: "json_object" }
    });
    const subObj = JSON.parse(subRes.choices[0].message.content);

    // Generate reel short loop via Replicate video models if available
    let videoUrl = "/assets/reels/mock_reel.mp4";
    const videoModel = process.env.REPLICATE_VIDEO_MODEL;
    if (videoModel) {
      try {
        const firstPanelImage = pagesObj.pages[0].panels[0].image;
        if (firstPanelImage && firstPanelImage !== "/assets/office_bg.png") {
          console.log("Generating motion video from panel image...");
          const videoOutput = await replicate.run(videoModel, {
            input: {
              prompt: `cyberpunk anime motion loop, active movements, explaining ${analysis.concept}`,
              input_image: firstPanelImage,
              duration: 5
            }
          });
          videoUrl = String(videoOutput);
        }
      } catch (err) {
        console.error("Video synthesis failed:", err.message);
      }
    }

    // Assemble full Comic structure
    const newComic = {
      projectId,
      title: `Comic: ${analysis.concept}`,
      desc: analysis.metaphor,
      pages: pagesObj.pages,
      video_url: videoUrl,
      subtitles: subObj.subtitles
    };

    return newComic;

  } catch (error) {
    console.error("Agent Flow error:", error);
    console.log("Falling back to JS Local/Mock pipeline.");
    return generateLocalMockComic(projectId, title, docText);
  }
}

/**
 * Generates high quality procedural/mock comic structure if keys are unavailable.
 */
function generateLocalMockComic(projectId, title, text) {
  const cleanText = text.toLowerCase();
  const cleanTitle = title.toLowerCase();

  const isHallucination = cleanText.includes("hallucination") || cleanTitle.includes("hallucination");
  
  if (isHallucination && PRESET_EPISODES.hallucinations) {
    // Return high quality hallucination preset
    const preset = JSON.parse(JSON.stringify(PRESET_EPISODES.hallucinations));
    return {
      projectId,
      title: `Comic: ${title}`,
      desc: preset.desc,
      pages: preset.pages,
      video_url: preset.video_url,
      subtitles: preset.subtitles
    };
  }

  // General procedural fallback for custom topics
  const pages = [
    {
      pageNumber: 1,
      layout: "regular",
      panels: [
        {
          panelId: 1,
          focus: "Engineer",
          image: "/assets/panels/engineer_panic.png",
          caption: `Analyzing uploaded document about ${title}...`,
          prompt: "stressed anime developer looking at documentation",
          bubbles: [{ char: "Engineer", text: `I need to quickly summarize what this document says about ${title}!`, x: 15, y: 30 }]
        },
        {
          panelId: 2,
          focus: "LLM",
          image: "/assets/panels/llm_smug.png",
          caption: "LLM starts generating raw text immediately.",
          prompt: "confident anime LLM character speaking cyan eyes",
          bubbles: [{ char: "LLM", text: `Simple! I can generate a 10,000-page creative essay on this right now!`, x: 45, y: 20 }]
        }
      ]
    },
    {
      pageNumber: 2,
      layout: "wide",
      panels: [
        {
          panelId: 3,
          focus: "RAG",
          image: "/assets/panels/rag_alert.png",
          caption: "RAG slides documents to ensure factual consistency.",
          prompt: "cool RAG character matching text maps, glasses glowing",
          bubbles: [
            { char: "RAG", text: "Wait. We must anchor your output in the specific uploaded segments.", x: 10, y: 25 },
            { char: "Vector DB", text: "Injecting embeddings context into Prompt context template...", x: 60, y: 65 }
          ]
        }
      ]
    }
  ];

  const subtitles = [
    { start: 0, end: 3, char: "Engineer", text: `What does this document say about ${title}?` },
    { start: 3.1, end: 6.0, char: "LLM", text: "It is easy! I can write a huge essay right now!" },
    { start: 6.1, end: 9.0, char: "RAG", text: "Hold on. Let's lookup our document context first." }
  ];

  return {
    projectId,
    title: `Comic: ${title}`,
    desc: `An automated manga story explaining ${title} using AI Office character workflows.`,
    pages,
    video_url: "/assets/reels/mock_reel.mp4",
    subtitles
  };
}

module.exports = {
  generateComicWithAgents,
  getEmbedding,
  cosineSimilarity,
  CHARACTERS
};
