module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ raw: "Method not allowed" });

  try {
    const { action, mode, recentIdeas, subj, cond, style, scOpt, extraNote, apiKey, model } = req.body || {};
    const key = (apiKey || process.env.AI_API_KEY || "").trim();
    if (!key) return res.status(200).json({ raw: "API Key server belum dipasang di Vercel Environment Variables (AI_API_KEY)." });

    const modeDesc = {
      car: `1:64 Diecast Car Customization on green self-healing cutting mat with warm side desk lamp`,
      beast: `Bio-Mechanical Dinosaur/Animal Figure Armor Build on green self-healing cutting mat with warm side desk lamp`,
      restore: `Deep Technical ASMR Restoration (mechanical disassembly, chemical/thermal/rotary treatment, real precision tools—NO lazy water+brush cliché) on green cutting mat`,
      antique: `Precision Vintage/Antique Mechanical Restoration on green cutting mat`,
      tinyfix: `Miniature Tiny-Fix ASMR Micro-Engineering Repair on green cutting mat`,
      slicing: `Hyper-Realistic Tactile Slicing ASMR with varied blades and layered physics on green cutting mat`,
      nature: `Hyper-Realistic Nature & Atmospheric ASMR (dew, stream, forest breeze, macro droplets)`,
      rain: `Hyper-Realistic Cozy Rain ASMR (heavy droplets, wet reflections, authentic shelter foley)`,
      transform: `Mechanical Toy Transformation ASMR (physical brass gears, sliding rails, click-locks, zero CGI morphing)`,
      carreview: `Tactile ASMR 1:64 Scale Car Review & Inspection on green cutting mat`,
      realmod: `Full-Scale 1:1 Real Car Garage Modification & Installation (real garage/driveway, real wrenches/ratchets, NO cutting mat)`,
      realreview: `Full-Scale 1:1 Real Automotive Review & Mechanical ASMR (real garage/road, real steel handles/hood/engine bay, NO cutting mat)`
    }[mode] || mode;

    const mName = (model || "gemini-3.5-flash-lite").trim();
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(mName)}:generateContent?key=${encodeURIComponent(key)}`;

    async function callGemini(bodyObj) {
      let lastRes, lastData;
      for (let attempt = 0; attempt < 3; attempt++) {
        lastRes = await fetch(apiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(bodyObj)
        });
        lastData = await lastRes.json();
        if (lastRes.ok || (lastRes.status !== 503 && lastRes.status !== 429)) break;
        await new Promise(r => setTimeout(r, 1500));
      }
      return { res: lastRes, data: lastData };
    }

    if (action === "idea") {
      const avoidTxt = Array.isArray(recentIdeas) && recentIdeas.length
        ? `\nDO NOT repeat or closely resemble any of these previous ideas: ${recentIdeas.slice(0, 25).join(", ")}.`
        : "";
      const ideaPrompt = `Generate 1 highly specific, creative, viral-worthy ASMR video subject name for this category:
Category: ${modeDesc}
Rules:
- Specific year/brand/model/material/texture so it looks ultra-realistic on camera.
- Keep it concise (3 to 8 words max).
- Return ONLY the subject name text itself. No quotes, no numbering, no explanation.${avoidTxt}`;

      const { res: iRes, data: iData } = await callGemini({
        contents: [{ parts: [{ text: ideaPrompt }] }],
        generationConfig: { temperature: 1.25 }
      });
      if (!iRes.ok) return res.status(200).json({ error: iData?.error?.message || "Gagal mengambil ide AI" });
      const ideaText = (iData?.candidates?.[0]?.content?.parts?.[0]?.text || "").replace(/^["'\-\*\d\.\s]+|["'\s]+$/g, "").trim();
      return res.status(200).json({ idea: ideaText });
    }

    const styleInstruction = (!style || style === "AUTO_STYLE")
      ? "AUTO-DESIGNED BY AI: Analyze the exact subject and category, then invent the most iconic, visually striking, authentic build style, material finish, and texture palette that fits it best."
      : style;

    const flowMap = {
      AUTO: "AI AUTONOMOUS FLOW: Design the smartest, most inventive, non-generic 6-scene chronological progression tailored specifically to this subject's exact material and engineering.",
      DETAIL_MACRO: "EXTREME MACRO & TEXTURE FOCUS: Prioritize ultra-close-up tactile shots of fine materials, surface grains, micro-scratches, paint layers, and delicate tool contact.",
      MECHANICAL_STEP: "PRECISION MECHANICAL & DISASSEMBLY FLOW: Emphasize screws, rivets, gears, interlocking joints, ratchets, and step-by-step hardware assembly.",
      BEFORE_AFTER: "DRAMATIC BEFORE-AND-AFTER CONTRAST: Start with raw/worn/stock condition in Scene 1, escalate physical transformation rapidly through Scenes 2-5, and deliver a jaw-dropping mint reveal in Scene 6.",
      SENSORY_SLOW: "DEEP RELAXATION & SLOW TACTILE ASMR: Unhurried, deliberate hand movements with prolonged contact sounds (scraping, peeling, gentle clicks, precision torque).",
      FAST_RHYTHM: "HIGH-RETENTION RHYTHMIC BUILD: Snappy, decisive tool actions in every 3-second cut—zero wasted motion, rapid visual payoff per scene.",
      FIELD_TEST: "BUILD + FUNCTIONAL TEST / DEMO: Complete the assembly/restoration in Scenes 1-4, then physically test rolling wheels, moving joints, switches, or durability in Scene 5 before the Scene 6 hero reveal."
    };
    const flowInstruction = flowMap[scOpt] || scOpt || flowMap.AUTO;

    const extraLine = extraNote ? `Additional Details / Special Request (MUST incorporate faithfully across relevant scenes): ${extraNote}\n` : "";
    const loopAndCheckRule = `Include inside "story":
1) 3 A/B ON-SCREEN HOOK OPTIONS (max 5 words each):
   - Curiosity Hook: ...
   - Satisfying/Sensory Hook: ...
   - Before-After/Contrast Hook: ...
   + LOOP HOOK PAYOFF (how Scene 6 wraps smoothly back to the opening hook to trigger replays)
2) 6-Scene Storyboard (0:00-0:20) — explicitly name the DISTINCT tool/technique used in each scene (Scenes 1-5 must use 5 completely different physical tools/actions!)
3) REAL-PROCESS CHECKLIST (4 short checks: step-by-step physical/environmental continuity, clean non-copyright ASMR audio without music, distinct variation from prior uploads, safe FB Pro originality).`;

    const pSchema = `"prompts":[
  {"img":"Scene 1 ultra-detailed 70-95 word candid 9:16 still photo prompt","vid":"Scene 1 ultra-detailed 70-95 word Veo image-to-video motion & 3-layer ASMR audio prompt (0:00-0:03)","i2v":"Scene 1 45-60 word motion-only prompt assuming img is loaded"},
  {"img":"Scene 2 starting with Visual Reference Lock ('Using the exact same subject, lighting, and surface from Scene 1...') + 70-95 word still photo prompt","vid":"Scene 2 ultra-detailed 70-95 word motion & ASMR audio prompt (0:03-0:06)","i2v":"Scene 2 45-60 word motion-only prompt"},
  {"img":"Scene 3 starting with Visual Reference Lock + 70-95 word still photo prompt continuing from Scene 2","vid":"Scene 3 ultra-detailed 70-95 word motion & ASMR audio prompt (0:06-0:10)","i2v":"Scene 3 45-60 word motion-only prompt"},
  {"img":"Scene 4 starting with Visual Reference Lock + 70-95 word still photo prompt continuing from Scene 3","vid":"Scene 4 ultra-detailed 70-95 word motion & ASMR audio prompt (0:10-0:14)","i2v":"Scene 4 45-60 word motion-only prompt"},
  {"img":"Scene 5 starting with Visual Reference Lock + 70-95 word still photo prompt continuing from Scene 4","vid":"Scene 5 ultra-detailed 70-95 word motion & ASMR audio prompt (0:14-0:17)","i2v":"Scene 5 45-60 word motion-only prompt"},
  {"img":"Scene 6 starting with Visual Reference Lock + 70-95 word final hero reveal still photo prompt","vid":"Scene 6 ultra-detailed 70-95 word cinematic 9:16 macro reveal shot for opening visual hook & seamless loop (0:17-0:20)","i2v":"Scene 6 45-60 word smooth camera-only reveal motion with zero hand motion"}
]`;

    const prompt = `Create a hyper-realistic 9:16 vertical (20s) ASMR video pack for US/EU Facebook Reels.
Category: ${modeDesc}
Subject: ${subj}
Condition/Focus: ${cond || "Standard"}
Style/Environment: ${styleInstruction}
Scene Flow Preference: ${flowInstruction}
${extraLine}
ANTI-LAZY AI / HIGH-VARIETY MANDATE (CRITICAL — DO NOT IGNORE):
- THINK HARD like a real master craftsman / engineer. BANNED LAZY CLICHÉS: Do NOT default to "dipping in water bowl + brushing with a paintbrush" or generic "wiping with a wet rag" unless specifically requested.
- EXTREME MODIFICATION RULE: For "car", "realmod", or "beast" modes involving extreme builds, force radical physical fabrication steps (Dremel fender cutting, epoxy putty widebody sculpting, brass wire roll-cage bending/soldering, UV-resin aero curing, custom exhaust/suspension assembly)—NEVER just swap wheels or brush paint.
- Every action from Scene 1 to Scene 5 MUST use a DIFFERENT, physically authentic, visually satisfying tool or process matched to the exact material. Draw creatively from real techniques such as: precision micro-drill rivet removal, compressed air blasting dust, brass wire-wheel rotary stripping, gel paint-stripper bubbling & peeling with a scalpel, ultrasonic vibration bath, micro-sandblasting, jeweler's file chamfering, soldering iron / heat-shrink tubing, magnetic screw tray sorting, airbrush misting / candy-coat spraying, UV-resin cure lamp, toothpick micro-detailing, torque-clicking ratchet tightening, caliper measuring, buffing compound on wool rotary wheel, dry-ice / baking soda blasting, decal water-slide squeegee flattening, or brass gear oil-drop lubrication.
- NO two consecutive scenes may share the same hand motion, tool, or camera angle! Vary between top-down macro, low 30-degree side rake, tight 45-degree tool-tip focus, and crisp overhead alignment.

STRICT REALISM & CONTINUITY RULES:
1) Candid handheld smartphone footage, raw realistic textures, NO CGI gloss, NO talking voiceover, NO background music, rich 3-layer tactile ASMR foley.
2) INDONESIAN HAND & SKIN TONE LOCK: Whenever human hands/fingers appear in ANY 'img', 'vid', or 'i2v' prompt, explicitly describe natural Southeast Asian / Indonesian warm medium-tan (sawo matang) skin tone, realistic skin pores, knuckles, and clean short fingernails.
3) ANTI-GLITCH & SINGLE-INSTANCE LOCK: Every part/wheel/decal/tape MUST be physically held or moved by fingers/tweezers (never floating or snapping on its own). Keep single-instance object continuity across Scenes 1-6.
4) VISUAL REFERENCE LOCK: Scenes 2-6 'img' prompts MUST explicitly lock the exact same subject, surface, tools, and lighting from Scene 1 for image-reference consistency.
5) SCENE 6 CONSTRAINT: Cinematic 9:16 macro/low-angle hero reveal shot suitable as an opening visual hook & seamless loop payoff, smooth camera glide only, ZERO hand motion, ZERO morphing.
6) End EVERY 'img', 'vid', and 'i2v' prompt with: "Avoid: extra fingers, deformed hands, skin tone shift, floating tools, teleported parts, morphing metal, CGI gloss, background music, voiceover, repetitive back-and-forth motion."
7) CAPTION, HASHTAGS & PINNED COMMENT ("tag"): 1 short casual American English caption (max 15 words) + exactly 5 high-intent US/EU English hashtags (NO #fyp #viral #reels) + newline "PINNED COMMENT: [1 short casual English engagement question, max 10 words]".
8) ON-SCREEN CAPTIONS, FOLEY & CAPCUT SFX ("script"): Write silent-storytelling on-screen text overlays (max 3-5 punchy English words per scene, NO spoken voiceover) + key ASMR foley cue for each timestamp, followed by exact English CapCut Sound Effects search keywords:
- 0:00-0:03 (Scene 1): [On-Screen Text] | [Key Foley Cue]
- 0:03-0:06 (Scene 2): [On-Screen Text] | [Key Foley Cue]
- 0:06-0:10 (Scene 3): [On-Screen Text] | [Key Foley Cue]
- 0:10-0:14 (Scene 4): [On-Screen Text] | [Key Foley Cue]
- 0:14-0:17 (Scene 5): [On-Screen Text] | [Key Foley Cue]
- 0:17-0:20 (Scene 6): [On-Screen Text] | [Key Foley Cue]

CAPCUT SFX SEARCH KEYWORDS: [5-6 short English search terms, e.g., metal click, rotary drill whirr, tweezers tap]

${loopAndCheckRule}

Return ONLY valid JSON (no markdown fences) with exact keys:
{"story":"...",${pSchema},"script":"...","tag":"caption + 5 hashtags + pinned comment"}`;

    const { res: gRes, data: gData } = await callGemini({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 1.05
      }
    });
    if (!gRes.ok) return res.status(200).json({ raw: "Gemini API Error (" + gRes.status + "):\n" + JSON.stringify(gData, null, 2) });

    let cleanTxt = (gData?.candidates?.[0]?.content?.parts?.[0]?.text || JSON.stringify(gData)).replace(/```json|```/gi, "").trim();
    const jm = cleanTxt.match(/\{[\s\S]*\}/);
    let obj = { raw: cleanTxt };
    if (jm) {
      try { obj = JSON.parse(jm[0]); }
      catch { try { obj = JSON.parse(jm[0].replace(/,[\s]*([}\]])/g, "$1")); } catch {} }
    }
    return res.status(200).json(obj);
  } catch (e) {
    return res.status(200).json({ raw: "Server Error: " + e.message });
  }
};
