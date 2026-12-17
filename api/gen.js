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
      realreview: `Full-Scale 1:1 Real Automotive Review & Mechanical ASMR (real garage/road, real steel handles/hood/engine bay, NO cutting mat)`,
      engine: `Ultra-Satisfying ASMR Engine Cold Start, Mechanical Feature & Functional Testing Review (car/motorcycle/miniature scaled realistically—key turn ignition clicks, gauge needle sweep, exhaust rumble, pop-up headlights, doors/hood/trunk latches, switches, gear shifter clicks, suspension bounce, moving pistons/fans)`,
      unboxing: `Ultra-Satisfying 1:64 Hot Wheels & Diecast Unboxing ASMR on green self-healing cutting mat with warm side desk lamp (crisp blister plastic crinkle, precision craft-knife slit, peeling blister cleanly, sliding miniature car out, metallic body tap, free-wheel rolling test)`,
      rcdrift: `High-Adrenaline ASMR Pocket RC Drift Car Unboxing, Function Check & Ultra-Low FPV Drone Chase Drift (1:24 / 1:18 / 1:10 scale RC car with LED headlights/taillights, steering servo clicks, transmitter trigger throttle blip, and aggressive floor-hugging FPV drone chase camera tracking sideways drifts)`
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

    const blueprints = [
      "BLUEPRINT A (CLASSIC BUILD-UP): Start calm with sealed box/initial state in Scene 1 → tactile prep/unbox/switch check in Scenes 2-3 → physical action/test escalation in Scene 4-5 → dramatic hero reveal/loop in Scene 6.",
      "BLUEPRINT B (HOOK-FIRST FLASH-FORWARD): Scene 1 opens IMMEDIATELY in the middle of peak dynamic action/FPV speed/satisfying payoff to shock the viewer → Scenes 2-4 cut back to unboxing/setup/function check → Scene 5 escalates back to peak action → Scene 6 locks the seamless loop.",
      "BLUEPRINT C (OUTDOOR / RAW SURFACE TRANSITION): Begin unboxing/inspecting on a real outdoor concrete bench, car hood, or garage ledge → drop straight onto raw asphalt/concrete/gravel for gritty tactile motion & sound → sweeping low-angle finale.",
      "BLUEPRINT D (EXTREME CONTRAST / DUAL SUBJECT): Feature a sharp visual contrast—stock vs custom, sealed vs unlocked, or matte dark shell vs blazing LED light-up—building tension across Scenes 1-4 before unleashing full speed/finish in Scenes 5-6.",
      "BLUEPRINT E (PURE SOUND / DARK MOOD): Moody low-key lighting with a single focused desk lamp/spotlight/headlight glow in Scenes 1-3 maximizing crisp click/crinkle/servo foley → dramatic glowing taillight/reflection drift or macro sweep in Scenes 4-6."
    ];
    const pickedBlueprint = blueprints[Math.floor(Math.random() * blueprints.length)];

    const fpvAngles = [
      "FPV REAR-QUARTER CHASE: Ultra-low drone camera hugging inches above the floor behind-and-beside the rear bumper, banking sideways matching the drift angle with crisp taillight streaks.",
      "FPV LEAD / NOSE-CAM: Aggressive ultra-low drone camera flying backward inches ahead of the front bumper, headlights flaring straight into the lens while tires scrub sideways.",
      "FPV WHIP-ORBIT 180°: Fluid low-angle drone orbit swooping tightly from the rear bumper around the side to the front three-quarter angle in one continuous take.",
      "GROUND-LEVEL PASS-BY: Camera skimming flat on the concrete floor as the RC car whips inches past the lens with loud Doppler motor whine and tire hiss."
    ];
    const pickedFpv = fpvAngles[Math.floor(Math.random() * fpvAngles.length)];

    const styleInstruction = (!style || style === "AUTO_STYLE")
      ? "AUTO-DESIGNED BY AI: Analyze the exact subject and category, then invent the most iconic, visually striking, authentic build style, environment, material finish, and texture palette that fits it best."
      : style;

    const flowMap = {
      AUTO: "AI AUTONOMOUS FLOW: Strictly follow the assigned STORY BLUEPRINT below to keep every generation fresh and structurally unique.",
      DETAIL_MACRO: "EXTREME MACRO & TEXTURE FOCUS: Prioritize ultra-close-up tactile shots of fine materials, surface grains, micro-scratches, paint layers, switches, and delicate tool/finger contact.",
      MECHANICAL_STEP: "PRECISION MECHANICAL & DISASSEMBLY FLOW: Emphasize screws, rivets, gears, interlocking joints, ratchets, linkages, and step-by-step hardware action.",
      BEFORE_AFTER: "DRAMATIC BEFORE-AND-AFTER CONTRAST: Start with raw/cold/sealed condition in Scene 1, escalate physical transformation or wake-up sequence rapidly through Scenes 2-5, and deliver a jaw-dropping reveal in Scene 6.",
      SENSORY_SLOW: "DEEP RELAXATION & SLOW TACTILE ASMR: Unhurried, deliberate hand movements with prolonged contact sounds (blister crinkle, precision slit, heavy latch clicks, key turns, gentle revs).",
      FAST_RHYTHM: "HIGH-RETENTION RHYTHMIC CUTS: Snappy, decisive actions in every 3-second cut—zero wasted motion, rapid visual & audio payoff per scene.",
      FIELD_TEST: "BUILD + FUNCTIONAL TEST / DEMO: Complete the opening/assembly in Scenes 1-3, then physically test rolling wheels, steering servo, switches, or FPV drift in Scenes 4-5 before the Scene 6 hero reveal."
    };
    const flowInstruction = flowMap[scOpt] || scOpt || flowMap.AUTO;

    const extraLine = extraNote ? `Additional Details / Special Request (MUST incorporate faithfully across relevant scenes): ${extraNote}\n` : "";
    const loopAndCheckRule = `Include inside "story":
1) ACTIVE STORY BLUEPRINT USED: ${pickedBlueprint.split(":")[0]}
2) 3 A/B ON-SCREEN HOOK OPTIONS (max 5 words each):
   - Curiosity Hook: ...
   - Satisfying/Sensory Hook: ...
   - Before-After/Contrast Hook: ...
   + LOOP HOOK PAYOFF (how Scene 6 wraps smoothly back to the opening hook to trigger replays)
3) 6-Scene Storyboard (0:00-0:20) — explicitly name the DISTINCT tool/action/camera angle used in each scene (Scenes 1-5 must use 5 completely different physical actions!)
4) REAL-PROCESS CHECKLIST (4 short checks: step-by-step physical/environmental continuity, clean non-copyright ASMR audio without music, distinct variation from prior uploads, safe FB Pro originality).`;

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
ASSIGNED STORY BLUEPRINT (MUST FOLLOW TO PREVENT REPETITIVE STRUCTURE): ${pickedBlueprint}
${mode === "rcdrift" ? `ASSIGNED FPV DRIFT CAMERA ANGLE FOR ACTION SCENES: ${pickedFpv}\n` : ""}${extraLine}
ANTI-LAZY AI / HIGH-VARIETY MANDATE (CRITICAL — DO NOT IGNORE):
- THINK HARD like a real master craftsman / collector. BANNED LAZY CLICHÉS: Do NOT default to "dipping in water bowl + brushing with a paintbrush" or generic "wiping with a wet rag".
- RC DRIFT & FPV CHASE RULE (for "rcdrift" mode): NEVER make it a boring static tripod shot! Combine crisp tactile unboxing/switch-click/servo steering test/remote throttle blip with high-speed ground-level FPV drone chase shots (banking tilt, floor motion blur, sharp tire slide hiss, high-pitched electric RC motor whine, glowing LED headlights/taillights). Use the ASSIGNED FPV DRIFT CAMERA ANGLE above so every video feels uniquely filmed!
- UNBOXING ASMR RULE (for "unboxing" mode): Make opening the Hot Wheels / diecast packaging deeply satisfying! Use 5 distinct tactile steps: tapping/inspecting sealed blister, razor-clean precision slit or acetone card-saver peel, crinkling molded shell, metallic body tap/light sheen, and free-wheel rolling test.
- ENGINE START & FEATURE REVIEW RULE (for "engine" mode): Include crisp tactile actions like door latch pull, key turn click, gauge sweep, hood prop click, cold-start rumble with exhaust puff, pop-up headlights, gated manual shifter click, or suspension bounce.
- EXTREME MODIFICATION RULE: For "car", "realmod", or "beast" modes involving extreme builds, force radical physical fabrication steps (Dremel fender cutting, epoxy putty widebody sculpting, brass wire roll-cage bending/soldering, UV-resin aero curing, custom exhaust/suspension assembly)—NEVER just swap wheels or brush paint.
- NO two consecutive scenes may share the same hand motion, tool/button, or camera angle! Vary between tight macro focus, low side rake, overhead flat-lay alignment, and 45-degree depth.

STRICT REALISM & CONTINUITY RULES:
1) Candid handheld smartphone / micro FPV drone footage, raw realistic textures, NO CGI gloss, NO talking voiceover, NO background music, rich 3-layer tactile ASMR foley.
2) INDONESIAN HAND & SKIN TONE LOCK: Whenever human hands/fingers appear in ANY 'img', 'vid', or 'i2v' prompt, explicitly describe natural Southeast Asian / Indonesian warm medium-tan (sawo matang) skin tone, realistic skin pores, knuckles, and clean short fingernails.
3) ANTI-GLITCH & SINGLE-INSTANCE LOCK: Every box/knife/controller/car/part MUST be physically held or moved by fingers/tools (never floating or moving on its own). Keep single-instance object continuity across Scenes 1-6.
4) VISUAL REFERENCE LOCK: Scenes 2-6 'img' prompts MUST explicitly lock the exact same subject, surface/garage, and lighting from Scene 1 for image-reference consistency.
5) SCENE 6 CONSTRAINT: Cinematic 9:16 macro/low-angle hero reveal or FPV slide-in loop payoff, smooth camera glide only, ZERO hand motion, ZERO morphing.
6) End EVERY 'img', 'vid', and 'i2v' prompt with: "Avoid: extra fingers, deformed hands, skin tone shift, floating tools, teleported parts, morphing metal, CGI gloss, background music, voiceover, repetitive back-and-forth motion."
7) CAPTION, HASHTAGS & PINNED COMMENT ("tag"): 1 short casual American English caption (max 15 words) + exactly 5 high-intent US/EU English hashtags (NO #fyp #viral #reels) + newline "PINNED COMMENT: [1 short casual English engagement question, max 10 words]".
8) ON-SCREEN CAPTIONS, FOLEY & CAPCUT SFX ("script"): Write silent-storytelling on-screen text overlays (max 3-5 punchy English words per scene, NO spoken voiceover) + key ASMR foley cue for each timestamp, followed by exact English CapCut Sound Effects search keywords:
- 0:00-0:03 (Scene 1): [On-Screen Text] | [Key Foley Cue]
- 0:03-0:06 (Scene 2): [On-Screen Text] | [Key Foley Cue]
- 0:06-0:10 (Scene 3): [On-Screen Text] | [Key Foley Cue]
- 0:10-0:14 (Scene 4): [On-Screen Text] | [Key Foley Cue]
- 0:14-0:17 (Scene 5): [On-Screen Text] | [Key Foley Cue]
- 0:17-0:20 (Scene 6): [On-Screen Text] | [Key Foley Cue]

CAPCUT SFX SEARCH KEYWORDS: [5-6 short English search terms, e.g., tire screech hiss, electric RC motor whine, plastic click, box cutter slice]

${loopAndCheckRule}

Return ONLY valid JSON (no markdown fences) with exact keys:
{"story":"...",${pSchema},"script":"...","tag":"caption + 5 hashtags + pinned comment"}`;

    const { res: gRes, data: gData } = await callGemini({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 1.08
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
