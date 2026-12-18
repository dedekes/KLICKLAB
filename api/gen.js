module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ raw: "Method not allowed" });

  try {
    const {
      action, mode, era, recentIdeas,
      subj, cond, style, scOpt, bpLock, captionOpt, extraNote,
      apiKey, model
    } = req.body || {};

    const key = (apiKey || process.env.AI_API_KEY || "").trim();
    const jarvisKey = (process.env.JARVIS_API_KEY || "").trim();
    const jarvisUrl = (process.env.JARVIS_API_URL || "").trim();
    const jarvisModel = (process.env.JARVIS_MODEL || "gpt-4o-mini").trim();

    if (!key && (!jarvisKey || !jarvisUrl)) {
      return res.status(200).json({ raw: "API Key server belum dipasang di Vercel Environment Variables (AI_API_KEY atau JARVIS_API_KEY)." });
    }

    const modeDesc = {
      car: `1:64 Diecast Car Customization on green self-healing cutting mat with warm side desk lamp`,
      beast: `Inanimate Miniature Painted Resin/PVC Animal Figurine Tactical Armor & Custom Gear Build on green self-healing cutting mat with warm side desk lamp. CRITICAL: This MUST be a STATIC TOY/COLLECTIBLE FIGURINE (NOT a living animal!). Keep the figurine's sculpted cute/natural face, painted fur/feather/scale texture, eyes, paws, and tail 100% UNCHANGED—ZERO robot head, ZERO cyborg limbs! ONLY add external miniature snap-on gunmetal/brass tactical armor plates, tiny chest/back harness, shoulder guards, miniature side-mounted gear/accessories (like micro gatling, brass canisters, saddle pack, visor), and tactical straps attached carefully with tweezers`,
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

    async function callJarvis(promptText, isJson, temp) {
      if (!jarvisKey || !jarvisUrl) return { ok: false, error: "JARVIS_API_KEY atau JARVIS_API_URL belum diisi di Vercel." };
      const body = {
        model: jarvisModel,
        messages: [{ role: "user", content: promptText }],
        temperature: temp
      };
      if (isJson) body.response_format = { type: "json_object" };

      const jRes = await fetch(jarvisUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${jarvisKey}`
        },
        body: JSON.stringify(body)
      });
      const jData = await jRes.json();
      if (!jRes.ok) {
        return { ok: false, status: jRes.status, error: jData?.error?.message || JSON.stringify(jData) };
      }
      const txt = jData?.choices?.[0]?.message?.content || "";
      return { ok: true, text: txt, provider: "jarvis" };
    }

    async function callGeminiWithFallback(promptText, isJson, temp) {
      if (key) {
        const bodyObj = {
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: isJson
            ? { responseMimeType: "application/json", temperature: temp }
            : { temperature: temp }
        };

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

        if (lastRes.ok) {
          const txt = lastData?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          return { ok: true, text: txt, provider: "gemini" };
        }

        if ((lastRes.status === 503 || lastRes.status === 429) && jarvisKey && jarvisUrl) {
          const jOut = await callJarvis(promptText, isJson, temp);
          if (jOut.ok) return jOut;
          return {
            ok: false,
            raw: `Gemini Error (${lastRes.status}) & Fallback Jarvis gagal (${jOut.status || "CFG"}):\n${jOut.error}`
          };
        }

        return {
          ok: false,
          status: lastRes.status,
          raw: "Gemini API Error (" + lastRes.status + "):\n" + JSON.stringify(lastData, null, 2)
        };
      }

      const jOut = await callJarvis(promptText, isJson, temp);
      if (jOut.ok) return jOut;
      return { ok: false, raw: `Jarvis Error:\n${jOut.error}` };
    }

    // 1. AUTO-GENERATE IDE (MOBIL BARU / MOBIL LAMA / MINIATUR HEWAN BERAGAM)
    if (action === "idea") {
      const avoidTxt = Array.isArray(recentIdeas) && recentIdeas.length
        ? `\nDO NOT repeat or closely resemble ANY of these already-used ideas: ${recentIdeas.slice(0, 45).join(", ")}.`
        : "";

      let eraRule = "Pick a surprise vehicle/subject from either MODERN (2022-2026) or CLASSIC (1960-1999).";
      if (mode === "beast") {
        eraRule = `Pick ONE highly varied, lovable, inanimate miniature painted resin/PVC animal FIGURINE (MUST explicitly include the word "Figurine" or "Miniature"). Rotate across ALL animal groups—do NOT keep repeating dogs or cats! Choose from ideas like:
- Cats: Orange Tabby Cat, Tuxedo Cat, Calico Cat, British Shorthair, Sphynx Cat
- Dogs: Fluffy Corgi, Shiba Inu, Pug, French Bulldog, Golden Retriever, Dachshund
- Small & Cute: Capybara, Red Panda, Raccoon, Sea Otter, Hedgehog, Hamster, Lop-Eared Rabbit, Sugar Glider, Squirrel
- Birds: Little Yellow Duckling, Rooster, Snowy Owl, Emperor Penguin, Toucan, Bald Eagle, Kiwi Bird
- Farm & Big Mammals: Highland Cow, Baby Goat, Alpine Sheep, Brown Grizzly Bear, Polar Bear, Giant Panda, White Tiger, Lion, Arctic Fox, Grey Wolf, Hippo, Rhino, Elephant
- Reptiles & Amphibians: Green Tree Frog, Chameleon, Baby Crocodile, Tortoise, Axolotl
Strictly label it as a miniature painted figurine (e.g., "Miniature Capybara Figurine", "Orange Tabby Cat Figurine", "Miniature Snowy Owl Figurine").`;
      } else if (era === "new") {
        eraRule = "STRICTLY MODERN 2022-2026 ONLY! Pick a brand-new supercar, hypercar, electric off-roader, boxy SUV, Dakar rally truck, or current-gen street performance car (NO cars older than 2021).";
      } else if (era === "old") {
        eraRule = "STRICTLY CLASSIC 1960s-1999 ONLY! Pick an iconic vintage JDM, American muscle car, Group B rally legend, retro European coupe, or classic 4x4 (NO cars newer than 2000).";
      }

      const ideaPrompt = `Generate 1 highly specific, creative, viral-worthy ASMR video subject name for this category:
Category: ${modeDesc}
Requirement: ${eraRule}
Rules:
- Specific breed, color, or markings so it looks ultra-realistic on camera.
- Vary species/brands every single time.
- Keep it concise (3 to 6 words max).
- Return ONLY the subject name text itself. No quotes, no numbering, no explanation.${avoidTxt}`;

      const iOut = await callGeminiWithFallback(ideaPrompt, false, 1.35);
      if (!iOut.ok) return res.status(200).json({ error: iOut.raw || "Gagal mengambil ide AI" });
      const ideaText = (iOut.text || "").replace(/^["'\-\*\d\.\s]+|["'\s]+$/g, "").trim();
      return res.status(200).json({ idea: ideaText, provider: iOut.provider, era: era || "new" });
    }

    // 2. 5 STORY BLUEPRINTS
    const blueprintMap = {
      A: "BLUEPRINT A (CLASSIC BUILD-UP): Strictly chronological order. Scene 1 = initial bare miniature/sealed state → Scenes 2-5 = logical step-by-step physical attachment of custom tactical gear/armor plates or detailing (1 action per scene with hands/tweezers) → Scene 6 = full Hero Reveal in stable 3200K warm light with slow macro push-in.",
      B: "BLUEPRINT B (HOOK-FIRST FLASH-FORWARD — STRICT ORDER): Scene 1 = brief 1.5s teaser flash of the FINISHED armored figurine/car (ZERO hands, complete armor & tiny gear reveal) → Scene 2 = hard cut back to the BEGINNING (bare unpainted/unarmored figurine or sealed box on cutting mat) → Scenes 3-5 = logical chronological attachment steps with fingers and tweezers → Scene 6 = full prolonged Hero Reveal (3-4s) matching Scene 1 for a seamless loop.",
      C: "BLUEPRINT C (OUTDOOR / RAW SURFACE TRANSITION): Scene 1 = initial miniature on outdoor concrete bench or garage ledge → Scenes 2-4 = logical prep & harness attachment → Scene 5 = attaching mini side gear/armor plates → Scene 6 = clean low-angle Hero Reveal.",
      D: "BLUEPRINT D (EXTREME CONTRAST / DUAL SUBJECT): Scene 1 = crisp visual contrast hook (bare figurine vs finished tactical armored figurine) → Scenes 2-5 = step-by-step gear attachment (strictly 1 single hand action per scene with tweezers/glue) → Scene 6 = dramatic Hero Reveal showcasing the cute painted figurine wearing finished tactical gear.",
      E: "BLUEPRINT E (PURE SOUND / DARK MOOD): Low-key moody lighting with a single focused desk lamp/spotlight in Scenes 1-4 maximizing crisp metallic click, strap tug, and tweezer foley → Scene 5 = peak tactile armor placement → Scene 6 = dramatic low-angle Hero Reveal with zero hands."
    };
    const bpKeys = Object.keys(blueprintMap);
    const chosenBpKey = (bpLock && blueprintMap[bpLock]) ? bpLock : bpKeys[Math.floor(Math.random() * bpKeys.length)];
    const pickedBlueprint = blueprintMap[chosenBpKey];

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
      AUTO: "AI AUTONOMOUS FLOW: Strictly follow the assigned STORY BLUEPRINT below to keep every generation fresh and structurally logical.",
      DETAIL_MACRO: "EXTREME MACRO & TEXTURE FOCUS: Prioritize ultra-close-up tactile shots of fine materials, surface grains, micro-scratches, paint layers, switches, and delicate tool/finger contact.",
      MECHANICAL_STEP: "PRECISION MECHANICAL & DISASSEMBLY FLOW: Emphasize screws, rivets, gears, interlocking joints, ratchets, linkages, and step-by-step hardware action.",
      BEFORE_AFTER: "DRAMATIC BEFORE-AND-AFTER CONTRAST: Start with raw/cold/sealed condition, escalate physical transformation logically through Scenes 2-5, and deliver a jaw-dropping Hero Reveal in Scene 6.",
      SENSORY_SLOW: "DEEP RELAXATION & SLOW TACTILE ASMR: Unhurried, deliberate single hand movements with prolonged contact sounds (blister crinkle, precision slit, heavy latch clicks, key turns).",
      FAST_RHYTHM: "HIGH-RETENTION RHYTHMIC CUTS: Snappy, decisive single actions in every 3-second cut—zero wasted motion, rapid visual & audio payoff per scene.",
      FIELD_TEST: "BUILD + FUNCTIONAL TEST / DEMO: Complete opening/assembly in Scenes 1-3, physically test rolling wheels, steering servo, switches, or FPV drift in Scenes 4-5, finish with Scene 6 Hero Reveal."
    };
    const flowInstruction = flowMap[scOpt] || scOpt || flowMap.AUTO;

    const useTextOverlay = captionOpt !== "no";
    const textOverlayRule = useTextOverlay
      ? `ON-SCREEN CAPTIONS, FOLEY, J-CUT SOUND BRIDGE & CAPCUT SFX ("script"): Write silent-storytelling on-screen text overlays (max 3-5 punchy English words per scene, NO spoken voiceover) + key ASMR foley cue + brief J-Cut audio bridge tip per transition, followed by exact English CapCut Sound Effects search keywords:
- 0:00-0:03 (Scene 1): [On-Screen Text] | [Key Foley Cue]
- 0:03-0:06 (Scene 2): [On-Screen Text] | [Key Foley Cue] | [J-Cut: start SFX 0.3s early]
- 0:06-0:10 (Scene 3): [On-Screen Text] | [Key Foley Cue] | [J-Cut: audio bridge tip]
- 0:10-0:14 (Scene 4): [On-Screen Text] | [Key Foley Cue] | [J-Cut: audio bridge tip]
- 0:14-0:17 (Scene 5): [On-Screen Text] | [Key Foley Cue] | [J-Cut: audio bridge tip]
- 0:17-0:20 (Scene 6 - Hero Reveal): [On-Screen Text] | [Key Foley Cue]

CAPCUT SFX SEARCH KEYWORDS: [5-6 short English search terms]`
      : `PURE VISUAL & ASMR — NO ON-SCREEN TEXT ALLOWED ("script"): The user disabled on-screen captions. Do NOT add any text overlays in the video prompts or storyboard panel descriptions. Provide ONLY key ASMR foley cues + J-Cut audio bridge tips + exact English CapCut SFX search keywords:
- 0:00-0:03 (Scene 1): [Pure Foley Cue — NO text overlay]
- 0:03-0:06 (Scene 2): [Pure Foley Cue] | [J-Cut: start SFX 0.3s early]
- 0:06-0:10 (Scene 3): [Pure Foley Cue] | [J-Cut: audio bridge tip]
- 0:10-0:14 (Scene 4): [Pure Foley Cue] | [J-Cut: audio bridge tip]
- 0:14-0:17 (Scene 5): [Pure Foley Cue] | [J-Cut: audio bridge tip]
- 0:17-0:20 (Scene 6 - Hero Reveal): [Pure Foley Cue]

CAPCUT SFX SEARCH KEYWORDS: [5-6 short English search terms]`;

    const extraLine = extraNote ? `Additional Details / Special Request (MUST incorporate faithfully across relevant scenes): ${extraNote}\n` : "";
    const loopAndCheckRule = `Include inside "story":
1) ACTIVE STORY BLUEPRINT USED: Blueprint ${chosenBpKey}
2) 3 A/B ON-SCREEN HOOK OPTIONS (max 5 words each):
   - Curiosity Hook: ...
   - Satisfying/Sensory Hook: ...
   - Before-After/Contrast Hook: ...
   + LOOP HOOK PAYOFF (how Scene 6 Hero Reveal wraps smoothly back to Scene 1)
3) 6-Scene Storyboard (0:00-0:20) — explicitly name the ONE single physical action, tool, and camera rule (locked-off static vs camera glide) per scene.
4) REAL-PROCESS CHECKLIST (4 short checks: chronological logic verified, inanimate miniature toy verified if beast mode, clean ASMR audio without music, FB Pro originality).`;

    const pSchema = `"prompts":[
  {"img":"Scene 1 ultra-detailed 70-95 word candid 9:16 still photo prompt","vid":"Scene 1 ultra-detailed 70-95 word Veo image-to-video single-action motion & 3-layer ASMR audio prompt (0:00-0:03)","i2v":"Scene 1 45-60 word single-action motion-only prompt assuming img is loaded"},
  {"img":"Scene 2 starting with Visual Reference Lock ('Using the exact same subject, lighting, and surface from Scene 1...') + 70-95 word still photo prompt","vid":"Scene 2 ultra-detailed 70-95 word single-action motion & ASMR audio prompt (0:03-0:06)","i2v":"Scene 2 45-60 word single-action motion-only prompt"},
  {"img":"Scene 3 starting with Visual Reference Lock + 70-95 word still photo prompt continuing logically from Scene 2","vid":"Scene 3 ultra-detailed 70-95 word single-action motion & ASMR audio prompt (0:06-0:10)","i2v":"Scene 3 45-60 word single-action motion-only prompt"},
  {"img":"Scene 4 starting with Visual Reference Lock + 70-95 word still photo prompt continuing logically from Scene 3","vid":"Scene 4 ultra-detailed 70-95 word single-action motion & ASMR audio prompt (0:10-0:14)","i2v":"Scene 4 45-60 word single-action motion-only prompt"},
  {"img":"Scene 5 starting with Visual Reference Lock + 70-95 word still photo prompt continuing logically from Scene 4","vid":"Scene 5 ultra-detailed 70-95 word single-action motion & ASMR audio prompt (0:14-0:17)","i2v":"Scene 5 45-60 word single-action motion-only prompt"},
  {"img":"Scene 6 starting with Visual Reference Lock + 70-95 word final Hero Reveal still photo prompt in steady warm 3200K lighting (no harsh purple UV light jump)","vid":"Scene 6 ultra-detailed 70-95 word cinematic 9:16 Hero Reveal (slow macro push-in / 3/4 glide, ZERO hands) for satisfying ending & seamless loop (0:17-0:20)","i2v":"Scene 6 45-60 word smooth camera-only Hero Reveal glide with zero hand motion"}
]`;

    const prompt = `Create a hyper-realistic 9:16 vertical (20s) ASMR video pack for US/EU Facebook Reels & YouTube Shorts.
Category: ${modeDesc}
Subject: ${subj}
Condition/Focus: ${cond || "Standard"}
Style/Environment: ${styleInstruction}
Scene Flow Preference: ${flowInstruction}
On-Screen Caption Mode: ${useTextOverlay ? "WITH SHORT TEXT OVERLAYS" : "PURE VISUAL ASMR — ZERO TEXT IN IMAGE/VIDEO"}
ASSIGNED STORY BLUEPRINT: ${pickedBlueprint}
${mode === "rcdrift" ? `ASSIGNED FPV DRIFT CAMERA ANGLE FOR ACTION SCENES: ${pickedFpv}\n` : ""}${extraLine}
REQUIRED NEW MASTER FIELDS:
1) "identity": A single crisp 1-line MASTER IDENTITY SPEC (18-30 words) locking the exact object color, material (e.g., inanimate painted resin/PVC animal figurine or 1:64 diecast), surface material, and lighting direction/temperature (e.g., 3200K warm desk lamp on left) so every panel and scene stays 100% consistent.
2) "storyboardPrompt": ONE single ready-to-copy 140-190 word prompt to generate a vertical 9:16 **6-panel storyboard grid (2 columns x 3 rows)** in one single image generation! Include: the exact MASTER IDENTITY SPEC, realistic candid smartphone photography aesthetic, natural Southeast Asian / Indonesian sawo matang hands (only when hands are needed), numbered panels 1 to 6 with timestamps (0:00-0:20), strictly chronological logical order, ONE clear action per panel, ${useTextOverlay ? "subtle hook cue in Panel 1" : "ZERO text overlays anywhere inside the panels"}, and a clean 3200K Hero Reveal in Panel 6. End storyboardPrompt with: "Avoid: extra fingers, deformed hands, living animal, real breathing animal, animal abuse, inconsistent color, overlapping actions, robotic animal face, cybernetic limbs, CGI gloss, floating tools, watermark, gibberish text."

CRITICAL STUDIO QUALITY MANDATES (DO NOT VIOLATE):
1) INANIMATE MINIATURE FIGURINE MANDATE (FOR "beast" MODE): The subject MUST ALWAYS be described as an **inanimate miniature painted resin/PVC animal figurine (static collectible toy model, NOT a real living animal)**. NEVER describe breathing, blinking, or living flesh! Keep the figurine's sculpted cute face, painted fur/feather/scale texture, legs, ears, and tail completely intact (ZERO robot head, ZERO cyborg body!). Only attach external snap-on/strap-on miniature gunmetal/brass tactical armor plates, shoulder guards, canisters, or side-mounted mini accessories using tweezers and fingers on a green self-healing cutting mat.
2) SINGLE-ACTION LOCK (ANTI-OVERLAP): Each scene (1 to 6) MUST contain EXACTLY ONE simple physical action. NEVER combine two tasks in one clip. Explicitly specify left hand stabilizing vs right hand acting whenever hands appear.
3) CAMERA vs HAND RULE: During precision handwork scenes, lock the camera completely still ("static locked-off macro camera"). During dynamic camera movement (FPV chase or Scene 6 Hero Reveal), ZERO human hands may appear in the frame.
4) ENGINEERING SANITY CHECK: Every mechanical part MUST be placed on its physically correct side.
5) HERO REVEAL LIGHTING STABILITY (SCENE 6): Scene 6 MUST return to balanced warm 3200K lighting. Use a smooth slow macro push-in or gentle 3/4 orbit showcasing realistic painted sheen and finished tactical details.
6) ANTI-LAZY AI: BANNED clichés ("dipping in water bowl + paintbrush", "wet rag wipe").
7) INDONESIAN HAND & SKIN TONE LOCK: Whenever hands appear, explicitly describe natural Southeast Asian / Indonesian warm medium-tan (sawo matang) skin tone, realistic skin pores, knuckles, and clean short fingernails.
8) VISUAL REFERENCE LOCK: Scenes 2-6 'img' prompts MUST explicitly lock the exact MASTER IDENTITY SPEC from Scene 1.
9) End EVERY 'img', 'vid', and 'i2v' prompt with: "Avoid: extra fingers, deformed hands, skin tone shift, living animal, breathing animal, blinking eyes, cybernetic animal face, robotic limbs, cyborg transformation, overlapping actions, parts placed on wrong side, floating tools, teleported parts, morphing metal, CGI gloss, background music, voiceover${useTextOverlay ? "" : ", on-screen text, subtitles"}."
10) CAPTION, HASHTAGS & EPISODIC PINNED COMMENT ("tag"): 1 short casual American English caption (max 15 words) + exactly 5 high-intent US/EU English hashtags (NO #fyp #viral #reels) + newline "PINNED COMMENT: [1 short casual English series-building question inviting viewers to pick the next miniature figurine/build, max 12 words]".
11) ${textOverlayRule}

${loopAndCheckRule}

Return ONLY valid JSON (no markdown fences) with exact keys:
{"identity":"...","storyboardPrompt":"...","story":"...",${pSchema},"script":"...","tag":"caption + 5 hashtags + pinned comment"}`;

    const gOut = await callGeminiWithFallback(prompt, true, 1.02);
    if (!gOut.ok) return res.status(200).json({ raw: gOut.raw });

    let cleanTxt = (gOut.text || "").replace(/```json|```/gi, "").trim();
    const jm = cleanTxt.match(/\{[\s\S]*\}/);
    let obj = { raw: cleanTxt };
    if (jm) {
      try { obj = JSON.parse(jm[0]); }
      catch { try { obj = JSON.parse(jm[0].replace(/,[\s]*([}\]])/g, "$1")); } catch {} }
    }
    obj._provider = gOut.provider || "gemini";
    obj._bp = chosenBpKey;
    return res.status(200).json(obj);
  } catch (e) {
    return res.status(200).json({ raw: "Server Error: " + e.message });
  }
};
