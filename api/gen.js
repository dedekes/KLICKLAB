module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ raw: "Method not allowed" });

  try {
    let {
      action, mode, era, recentIdeas,
      subj, cond, style, scOpt, bpLock, captionOpt, extraNote,
      duration, apiKey, model, provider
    } = req.body || {};

    // --- Input limits & allowlists (protect server quota) ---
    const clip = (v, max) => (typeof v === "string" ? v.slice(0, max) : v);
    subj = clip(subj, 200);
    cond = clip(cond, 200);
    style = clip(style, 200);
    extraNote = clip(extraNote, 500);
    if (Array.isArray(recentIdeas)) {
      recentIdeas = recentIdeas.slice(0, 45).map(x => String(x).slice(0, 120));
    } else {
      recentIdeas = [];
    }
    const ALLOWED_MODES = ["car","beast","restore","antique","tinyfix","slicing","nature","rain","transform","carreview","realmod","realreview","engine","unboxing","rcdrift"];
    if (!ALLOWED_MODES.includes(mode)) mode = "car";
    if (action && action !== "idea") action = undefined;
    const ALLOWED_MODELS = ["gemini-3.5-flash-lite", "gemini-2.5-flash"];
    if (model && !ALLOWED_MODELS.includes(String(model).trim())) {
      return res.status(200).json({ raw: "Model tidak diizinkan: " + String(model).slice(0, 80) + ". Pilihan: " + ALLOWED_MODELS.join(", ") });
    }
    const prefProvider = String(provider || "auto").toLowerCase();
    if (!["auto", "gemini", "jarvis"].includes(prefProvider)) provider = "auto";

    const key = (apiKey || process.env.AI_API_KEY || "").trim();
    const jarvisKey = (process.env.JARVIS_API_KEY || "").trim();
    let jarvisUrl = (process.env.JARVIS_API_URL || "https://jarvisai.to/v1/responses").trim();
    const jarvisModel = (process.env.JARVIS_MODEL || "gpt-6.1-sol").trim();

    if (prefProvider === "gemini" && !key) {
      return res.status(200).json({ raw: "Provider Gemini dipilih tapi API key Gemini kosong. Isi key Gemini atau ganti provider ke Auto/Jarvis." });
    }
    if (prefProvider === "jarvis" && !jarvisKey) {
      return res.status(200).json({ raw: "Provider Jarvis dipilih tapi JARVIS_API_KEY belum dipasang di Vercel Environment Variables." });
    }
    if (!key && (!jarvisKey || !jarvisUrl)) {
      return res.status(200).json({ raw: "API Key server belum dipasang di Vercel Environment Variables (AI_API_KEY atau JARVIS_API_KEY)." });
    }

    // Duration is the single source of truth; scOpt no longer overrides it.
    const is10s = String(duration || "") === "10";

    const modeDesc = {
      car: `1:64 Diecast Car Customization on green self-healing cutting mat with warm 3200K side desk lamp. STRICT ORDER: remove wheels/body rivets before modifying axles, brakes, or decals; glue spoilers/mirrors cleanly onto solid surfaces (zero teleporting parts)`,
      beast: `Inanimate Miniature Painted Resin/PVC Animal Figurine Tactical Armor & Custom Gear Build on green self-healing cutting mat with warm 3200K side desk lamp. CRITICAL: This MUST be a STATIC TOY/COLLECTIBLE FIGURINE (NOT a living animal!). Keep the figurine's sculpted cute/natural face, painted fur/feather/scale texture, eyes, paws, and tail 100% UNCHANGED—ZERO robot head, ZERO cyborg limbs! ONLY add external miniature snap-on gunmetal/brass tactical armor plates, tiny chest/back harness, shoulder guards, miniature side-mounted gear/accessories (micro gatling, brass canisters, saddle pack, visor), and tactical straps attached carefully with tweezers`,
      restore: `Deep Technical ASMR Restoration on green cutting mat. STRICT PHYSICAL PROGRESSION: dry rust/grime first → chemical spray or paste application → wire brush/wet sanding with visible residue → clean metal finish in Scene 6 (NO instant magic wipe, NO lazy water bowl + paintbrush cliché)`,
      antique: `Precision Vintage/Antique Mechanical Restoration on green cutting mat with authentic mechanical disassembly, brass brushing, controlled heat/chemical patina treatment, and visible grime removal progression (NO magic wipe)`,
      tinyfix: `Miniature Tiny-Fix ASMR Micro-Engineering Repair on green cutting mat with precision tweezers, micro-drivers, and believable step-by-step hardware fixes`,
      slicing: `Hyper-Realistic Tactile Slicing ASMR using varied non-cliché layered materials (layered translucent resin-soap, hard-coated matte foam blocks, dense cork, beeswax layers) on green cutting mat with locked-off 45-degree macro camera`,
      nature: `Hyper-Realistic Nature & Atmospheric ASMR with constant micro-motion in every frame (falling droplets bouncing off leaves, rippling moss stream, morning mist moving across bark—NO static wallpaper shots)`,
      rain: `Hyper-Realistic Cozy Rain ASMR with constant micro-motion in every frame (heavy raindrops splashing on tin roof/window edge, wet reflections rippling, authentic shelter foley)`,
      transform: `Small Logical Mechanical Toy Transformation ASMR (realistic hinges, opening hood/trunk panels, sliding wing rails, crisp click-locks—ZERO full-body CGI morphing from car to robot)`,
      carreview: `Tactile ASMR 1:64 Scale Car Review & Inspection on dark walnut wood or leather desk mat / acrylic display base with warm 3200K side-rake lighting`,
      realmod: `Full-Scale 1:1 Real Car Garage Modification & Inspection (clean mechanical actions: pulling hood latch, pressing start/stop button, shifting manual gear lever, snapping trim panel, heavy door thud—minimize complex finger-on-bolt close-ups to avoid hand glitches)`,
      realreview: `Full-Scale 1:1 Real Automotive Review & Mechanical ASMR (real garage/driveway, authentic steel handles, hood latch, engine bay overview, interior switches, crisp exhaust/door acoustics)`,
      engine: `Ultra-Satisfying ASMR Engine Cold Start, Mechanical Feature & Functional Testing Review (key turn ignition clicks, gauge needle sweep, exhaust rumble, pop-up headlights, doors/hood/trunk latches, switches, gear shifter clicks)`,
      unboxing: `Ultra-Satisfying 1:64 Hot Wheels & Diecast Unboxing ASMR (crisp blister/box crinkle, precision opening, peeling cleanly, sliding miniature car out, metallic body tap, free-wheel rolling test)`,
      rcdrift: `Premium Collector-Grade RC Car Unboxing & Showcase Review on dark wood/leather desk mat or acrylic display base with warm 3200K side-rake lighting. NO FPV drone chase, NO CGI flying camera! Focus on lifting the premium acrylic/hardbox lid, crisp metallic/plastic clicks, LED headlights/taillights check, macro rim/body silhouette showcase, and smooth low-angle static or gentle macro pan`
    }[mode] || mode;

    const mName = (model || "gemini-3.5-flash-lite").trim();
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(mName)}:generateContent?key=${encodeURIComponent(key)}`;

    async function callJarvis(promptText, isJson, temp) {
      if (!jarvisKey) return { ok: false, error: "JARVIS_API_KEY belum diisi di Vercel." };

      let endpoint = jarvisUrl.replace(/\/chat\/completions\/?$/i, "/responses");
      if (!/\/responses\/?$/i.test(endpoint)) {
        endpoint = endpoint.replace(/\/+$/, "") + "/responses";
      }

      const body = {
        model: jarvisModel,
        input: promptText,
        temperature: temp,
        stream: true
      };

      const jRes = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${jarvisKey}`
        },
        body: JSON.stringify(body)
      });

      const jText = await jRes.text();

      if (!jRes.ok) {
        try {
          const errObj = JSON.parse(jText);
          return { ok: false, status: jRes.status, error: errObj?.error?.message || jText.slice(0, 500) };
        } catch (e) {
          return { ok: false, status: jRes.status, error: "HTTP " + jRes.status + ":\n" + jText.slice(0, 500) };
        }
      }

      // Parse SSE streaming response from Responses API
      let txt = "";
      let finalFull = "";
      const lines = jText.split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const ev = JSON.parse(payload);
          if (ev.type === "response.output_text.delta" && typeof ev.delta === "string") {
            txt += ev.delta;
          } else if (ev.type === "response.output_text.done" && typeof ev.text === "string" && !txt) {
            txt = ev.text;
          } else if (ev.type === "response.completed" && ev.response) {
            if (typeof ev.response.output_text === "string" && ev.response.output_text) {
              finalFull = ev.response.output_text;
            } else if (Array.isArray(ev.response.output)) {
              const extracted = ev.response.output
                .flatMap(item => Array.isArray(item?.content) ? item.content : [])
                .map(c => c?.text || "")
                .join("");
              if (extracted) finalFull = extracted;
            }
          } else if (ev.choices?.[0]?.delta?.content) {
            txt += ev.choices[0].delta.content;
          }
        } catch (e) {
          // ignore malformed SSE chunk
        }
      }

      const resultText = (finalFull || txt || "").trim();
      if (!resultText) {
        // Fallback jika server mengembalikan JSON non-SSE
        try {
          const jData = JSON.parse(jText);
          if (typeof jData?.output_text === "string" && jData.output_text) {
            return { ok: true, text: jData.output_text, provider: "jarvis" };
          }
          if (Array.isArray(jData?.output)) {
            const ext = jData.output
              .flatMap(item => Array.isArray(item?.content) ? item.content : [])
              .map(c => c?.text || "")
              .join("");
            if (ext) return { ok: true, text: ext, provider: "jarvis" };
          }
        } catch (e) {}
        return { ok: false, status: jRes.status, error: "Respons stream Jarvis kosong:\n" + jText.slice(0, 500) };
      }

      return { ok: true, text: resultText, provider: "jarvis" };
    }

    async function callGeminiWithFallback(promptText, isJson, temp) {
      const pref = String(provider || "auto").toLowerCase();

      if (pref === "jarvis") {
        const jOut = await callJarvis(promptText, isJson, temp);
        if (jOut.ok) return jOut;
        return { ok: false, raw: `Jarvis Error:\n${jOut.error}` };
      }

      if (pref === "gemini" && !key) {
        return { ok: false, raw: "Provider Gemini dipilih tapi API key Gemini kosong." };
      }

      if (key) {
        const bodyObj = {
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: isJson
            ? { responseMimeType: "application/json", temperature: temp }
            : { temperature: temp }
        };

        let lastRes, lastData = {};
        for (let attempt = 0; attempt < 3; attempt++) {
          lastRes = await fetch(apiUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(bodyObj)
          });

          const gText = await lastRes.text();
          try {
            lastData = JSON.parse(gText);
          } catch (e) {
            return { ok: false, status: lastRes.status, raw: "Gemini mengembalikan non-JSON (HTTP " + lastRes.status + "):\n" + gText.slice(0, 500) };
          }

          if (lastRes.ok || (lastRes.status !== 503 && lastRes.status !== 429)) break;
          await new Promise(r => setTimeout(r, 1500));
        }

        if (lastRes.ok) {
          const txt = lastData?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          return { ok: true, text: txt, provider: "gemini" };
        }

        if (pref === "auto" && (lastRes.status === 503 || lastRes.status === 429) && jarvisKey) {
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

    // 1. AUTO-GENERATE IDE
    if (action === "idea") {
      const avoidTxt = Array.isArray(recentIdeas) && recentIdeas.length
        ? `\nDO NOT repeat or closely resemble ANY of these already-used ideas: ${recentIdeas.slice(0, 45).join(", ")}.`
        : "";

      let eraRule = "Pick a surprise vehicle/subject from either MODERN (2022-2026) or CLASSIC (1960-1999).";
      if (mode === "beast") {
        eraRule = `Pick ONE highly varied, lovable, inanimate miniature painted resin/PVC animal FIGURINE (MUST explicitly include the word "Figurine" or "Miniature"). Rotate across ALL animal groups—do NOT keep repeating dogs or cats! Choose from:
- Cats: Orange Tabby Cat, Tuxedo Cat, Calico Cat, British Shorthair, Sphynx Cat
- Dogs: Fluffy Corgi, Shiba Inu, Pug, French Bulldog, Golden Retriever, Dachshund
- Small & Cute: Capybara, Red Panda, Raccoon, Sea Otter, Hedgehog, Hamster, Lop-Eared Rabbit, Sugar Glider, Squirrel
- Birds: Little Yellow Duckling, Rooster, Snowy Owl, Emperor Penguin, Toucan, Bald Eagle, Kiwi Bird
- Farm & Big Mammals: Highland Cow, Baby Goat, Alpine Sheep, Brown Grizzly Bear, Polar Bear, Giant Panda, White Tiger, Lion, Arctic Fox, Grey Wolf, Hippo, Rhino, Elephant
- Reptiles & Amphibians: Green Tree Frog, Chameleon, Baby Crocodile, Tortoise, Axolotl
Strictly label it as a miniature painted figurine.`;
      } else if (mode === "slicing") {
        eraRule = "Pick a non-cliché layered tactile material block (e.g., hard-coated matte foam cube, translucent layered resin-soap block, dense layered cork, dyed beeswax block). Avoid plain kinetic sand.";
      } else if (era === "new") {
        eraRule = "STRICTLY MODERN 2022-2026 ONLY! Pick a brand-new supercar, hypercar, electric off-roader, boxy SUV, Dakar rally truck, or current-gen street performance car (NO cars older than 2021).";
      } else if (era === "old") {
        eraRule = "STRICTLY CLASSIC 1960s-1999 ONLY! Pick an iconic vintage JDM, American muscle car, Group B rally legend, retro European coupe, or classic 4x4 (NO cars newer than 2000).";
      }

      const ideaPrompt = `Generate 1 highly specific, creative, viral-worthy ASMR video subject name for this category:
Category: ${modeDesc}
Requirement: ${eraRule}
Rules:
- Specific breed, color, finish, or material so it looks ultra-realistic on camera.
- Vary species/brands every single time.
- Keep it concise (3 to 6 words max).
- Return ONLY the subject name text itself. No quotes, no numbering, no explanation.${avoidTxt}`;

      const iOut = await callGeminiWithFallback(ideaPrompt, false, 1.35);
      if (!iOut.ok) return res.status(200).json({ error: iOut.raw || "Gagal mengambil ide AI" });
      const ideaText = (iOut.text || "").replace(/^["'\-\*\d\.\s]+|["'\s]+$/g, "").trim();
      return res.status(200).json({ idea: ideaText, provider: iOut.provider, era: era || "new" });
    }

    // 2. STORY BLUEPRINTS
    const blueprintMap = {
      A: "BLUEPRINT A (CLASSIC BUILD-UP): Strictly chronological order. Initial bare/sealed state → step-by-step physical work (1 action per scene) → Hero Reveal in stable 3200K warm light.",
      B: "BLUEPRINT B (HOOK-FIRST FLASH-FORWARD): Brief 1.5s teaser flash of finished subject (ZERO hands) → hard cut back to bare/sealed start → chronological build steps → Hero Reveal matching Scene 1 for seamless loop.",
      C: "BLUEPRINT C (CLEAN COLLECTOR BENCH): Minimalist dark walnut wood, leather desk mat, or acrylic display base with warm 3200K side-rake lighting for maximum perceived luxury.",
      D: "BLUEPRINT D (EXTREME CONTRAST): Crisp before-vs-after visual hook → logical single-action steps with hands/tweezers → dramatic final Hero Reveal.",
      E: "BLUEPRINT E (PURE SOUND / DARK MOOD): Low-key moody desk lamp maximizing crisp metallic clicks, lid vacuum-seal pops, and tweezer foley → clean final reveal."
    };
    const bpKeys = Object.keys(blueprintMap);
    const chosenBpKey = (bpLock && blueprintMap[bpLock]) ? bpLock : bpKeys[Math.floor(Math.random() * bpKeys.length)];
    const pickedBlueprint = blueprintMap[chosenBpKey];

    const styleInstruction = (!style || style === "AUTO_STYLE")
      ? "AUTO-DESIGNED BY AI: Invent the most iconic, authentic material finish, desk surface, and warm 3200K lighting palette matching the exact subject."
      : style;

    const flowMap = {
      AUTO: "AI AUTONOMOUS FLOW: Strictly follow the assigned STORY BLUEPRINT below.",
      DETAIL_MACRO: "EXTREME MACRO & TEXTURE FOCUS: Ultra-close-up tactile shots of fine materials, paint sheen, surface grains, and tool/finger contact.",
      MECHANICAL_STEP: "PRECISION MECHANICAL FLOW: Screws, hinges, latches, panels, and interlocking hardware.",
      BEFORE_AFTER: "DRAMATIC BEFORE-AND-AFTER CONTRAST: Raw/sealed start escalating logically to finished Hero Reveal.",
      SENSORY_SLOW: "DEEP RELAXATION & SLOW ASMR: Unhurried single hand movements with prolonged contact sounds.",
      FAST_RHYTHM: "HIGH-RETENTION RHYTHMIC CUTS: Snappy decisive single actions with zero wasted motion.",
      FIELD_TEST: "BUILD + FUNCTIONAL TEST: Complete opening/assembly then verify rolling wheels, LED lights, latches, or steering.",
      PREMIUM_UNBOX_10S: "FAST 10-SECOND PREMIUM UNBOX + SHOWCASE: 0:00-0:03 lifting premium acrylic/hardbox lid + 0:03-0:10 three crisp macro micro-shots showcasing car silhouette, LED/paint reflections, wheels, and clean loop."
    };
    const flowInstruction = flowMap[scOpt] || scOpt || flowMap.AUTO;

    const useTextOverlay = captionOpt !== "no";
    const extraLine = extraNote ? `Additional Details / Special Request: ${extraNote}\n` : "";

    const commonMandates = `CRITICAL STUDIO QUALITY MANDATES (DO NOT VIOLATE):
1) INANIMATE MINIATURE FIGURINE MANDATE (FOR "beast" MODE): ALWAYS describe the subject as an **inanimate miniature painted resin/PVC animal figurine (static collectible toy model, NOT a real living animal)**. NEVER describe breathing, blinking, or living flesh! Keep sculpted cute face, painted fur/feather/scale texture, legs, ears, and tail intact (ZERO robot head, ZERO cyborg body!). Only attach external snap-on/strap-on miniature gunmetal/brass tactical armor plates, shoulder guards, canisters, or side-mounted mini accessories with tweezers.
2) NO FPV DRONE / NO CGI MORPHING: NEVER write FPV drone chases, whip-orbits, nose-cams, or car-to-robot CGI morphing. Keep camera grounded, physically believable (static locked-off macro for handwork, slow gentle glide for Hero Reveal).
3) SINGLE-ACTION LOCK (ANTI-OVERLAP): Each scene MUST contain EXACTLY ONE simple physical action. Specify left hand stabilizing vs right hand acting whenever hands appear.
4) RESTORATION & DIECAST LOGIC: In restore/antique, show visible grime/residue progression (NO instant magic wipe, NO water bowl + paintbrush cliché). In car mode, remove old parts before installing new parts.
5) HERO REVEAL LIGHTING STABILITY: Final scene MUST return to balanced warm 3200K lighting with ZERO hands in frame.
6) INDONESIAN HAND & SKIN TONE LOCK: Whenever hands appear, describe natural Southeast Asian / Indonesian warm medium-tan (sawo matang) skin tone, realistic skin pores, knuckles, and clean short fingernails.
7) PURE VISUAL CLEANLINESS: ${useTextOverlay ? "Keep any on-screen hook cue brief (max 3-5 English words) in script only—avoid burning messy gibberish text into AI video frames." : "ZERO on-screen text overlays anywhere in images or videos."}
8) End EVERY 'img', 'vid', and 'i2v' prompt with: "Avoid: extra fingers, deformed hands, skin tone shift, living animal, breathing animal, blinking eyes, cybernetic animal face, robotic limbs, cyborg transformation, FPV drone chase, flying camera, magic wipe, instant rust removal, overlapping actions, parts placed on wrong side, floating tools, teleported parts, morphing metal, CGI gloss, background music, voiceover, on-screen text, subtitles, gibberish text."
9) CAPTION, HASHTAGS & EPISODIC PINNED COMMENT ("tag"): 1 short casual American English caption (max 15 words) + exactly 5 high-intent US/EU English hashtags (NO #fyp #viral #reels) + newline "PINNED COMMENT: [1 short casual English question inviting viewers to pick the next build/unboxing, max 12 words]".
10) LOGIC & PHYSICAL CAUSALITY: Every scene must follow from the previous one. Parts are removed before they are replaced, lids open before contents are shown, tools touch only what they can physically reach, scale/gravity/friction stay believable, and the subject keeps the exact same identity, color, and condition progression across all scenes (no teleporting parts, no reset damage, no size drift).
11) REALISM OVER SPECTACLE: Prefer candid smartphone realism — natural imperfections, believable materials, real contact shadows, plausible hand anatomy and grip. If a flashy action would look CGI or break physics, choose the simpler real action instead.
12) SATISFYING ASMR PAYOFF: Each scene needs one clear, close-mic tactile sound event that matches the visible material (metal click, blister crinkle, brush scrape, lid vacuum pop, wheel roll), with a short clean tail so the sound can ring. Build tension quietly, pay it off crisply, and end on the most satisfying reveal for a seamless loop.`;

    let prompt;
    if (is10s) {
      prompt = `Create a hyper-realistic 9:16 vertical **10-SECOND** ASMR Premium Unboxing & Showcase pack for US/EU Reels, TikTok & YouTube Shorts.
Category: ${modeDesc}
Subject: ${subj}
Condition/Focus: ${cond || "Sealed Collector Edition"}
Style/Environment: ${styleInstruction}
Scene Flow: ${flowInstruction}
ASSIGNED BLUEPRINT: ${pickedBlueprint}
${extraLine}
STRUCTURE (STRICTLY 4 MICRO-SCENES = 10 SECONDS TOTAL):
- Scene 1 (0:00-0:03): Unboxing the premium acrylic case / collector hardbox (lifting lid slowly, crisp click/vacuum release, ZERO extra tasks).
- Scene 2 (0:03-0:05): Shot A — Low-angle 3/4 silhouette & warm 3200K reflection / LED lights sweep across hood (ZERO hands).
- Scene 3 (0:05-0:08): Shot B — Slow macro pan over rims, brake calipers, emblem, rear wing, or key painted detail (ZERO hands).
- Scene 4 (0:08-0:10): Shot C — Clean Hero Reveal gentle pull-back / locked showcase framing seamlessly ready to loop back to 0:00 (ZERO hands).

${commonMandates}

Return ONLY valid JSON (no markdown fences) with exact keys:
{"identity":"18-30 word Master Identity Spec locking exact color, finish, display surface, and 3200K warm lighting","storyboardPrompt":"120-160 word vertical 9:16 4-panel storyboard grid (2x2) covering 0:00-0:10 with exact Master Identity Spec and candid smartphone realism","story":"Short 10-second breakdown + 3 A/B Hook options (max 5 words each) + Loop Hook Payoff","prompts":[
  {"img":"Scene 1 (0:00-0:03) 70-90 word candid still photo prompt","vid":"Scene 1 70-90 word single-action motion & ASMR audio prompt","i2v":"Scene 1 45-60 word motion-only prompt"},
  {"img":"Scene 2 (0:03-0:05) Visual Reference Lock + 70-90 word still photo prompt","vid":"Scene 2 70-90 word smooth camera-only motion & ambient ASMR prompt","i2v":"Scene 2 45-60 word motion-only prompt"},
  {"img":"Scene 3 (0:05-0:08) Visual Reference Lock + 70-90 word macro still photo prompt","vid":"Scene 3 70-90 word slow macro pan & subtle room-tone prompt","i2v":"Scene 3 45-60 word motion-only prompt"},
  {"img":"Scene 4 (0:08-0:10) Visual Reference Lock + 70-90 word Hero Reveal still photo prompt","vid":"Scene 4 70-90 word seamless loop Hero Reveal prompt","i2v":"Scene 4 45-60 word motion-only prompt"}
],"script":"0:00-0:10 pure foley cues, J-Cut bridge tips, and 5 CapCut SFX search keywords","tag":"caption + 5 hashtags + pinned comment"}`;
    } else {
      prompt = `Create a hyper-realistic 9:16 vertical **20-SECOND (6-SCENE)** ASMR video pack for US/EU Facebook Reels, TikTok & YouTube Shorts.
Category: ${modeDesc}
Subject: ${subj}
Condition/Focus: ${cond || "Standard"}
Style/Environment: ${styleInstruction}
Scene Flow Preference: ${flowInstruction}
On-Screen Caption Mode: ${useTextOverlay ? "WITH SHORT TEXT HOOKS IN SCRIPT" : "PURE VISUAL ASMR — ZERO TEXT"}
ASSIGNED STORY BLUEPRINT: ${pickedBlueprint}
${extraLine}
${commonMandates}

Include inside "story":
1) ACTIVE STORY BLUEPRINT USED: Blueprint ${chosenBpKey}
2) 3 A/B ON-SCREEN HOOK OPTIONS (max 5 words each: Curiosity, Sensory, Contrast) + LOOP HOOK PAYOFF
3) 6-Scene Storyboard (0:00-0:20) naming the ONE single physical action, tool, and camera rule per scene.
4) REAL-PROCESS CHECKLIST (4 short checks: chronological logic, no CGI/magic wipe, inanimate figurine if beast mode, clean ASMR audio).

Return ONLY valid JSON (no markdown fences) with exact keys:
{"identity":"18-30 word Master Identity Spec locking exact color, material, surface, and 3200K warm lighting","storyboardPrompt":"140-190 word vertical 9:16 6-panel storyboard grid (2x3) with exact Master Identity Spec and candid smartphone realism","story":"...","prompts":[
  {"img":"Scene 1 (0:00-0:03) 70-95 word candid still photo prompt","vid":"Scene 1 70-95 word single-action motion & 3-layer ASMR audio prompt","i2v":"Scene 1 45-60 word motion-only prompt"},
  {"img":"Scene 2 (0:03-0:06) Visual Reference Lock + 70-95 word still photo prompt","vid":"Scene 2 70-95 word single-action motion & ASMR audio prompt","i2v":"Scene 2 45-60 word motion-only prompt"},
  {"img":"Scene 3 (0:06-0:10) Visual Reference Lock + 70-95 word still photo prompt","vid":"Scene 3 70-95 word single-action motion & ASMR audio prompt","i2v":"Scene 3 45-60 word motion-only prompt"},
  {"img":"Scene 4 (0:10-0:14) Visual Reference Lock + 70-95 word still photo prompt","vid":"Scene 4 70-95 word single-action motion & ASMR audio prompt","i2v":"Scene 4 45-60 word motion-only prompt"},
  {"img":"Scene 5 (0:14-0:17) Visual Reference Lock + 70-95 word still photo prompt","vid":"Scene 5 70-95 word single-action motion & ASMR audio prompt","i2v":"Scene 5 45-60 word motion-only prompt"},
  {"img":"Scene 6 (0:17-0:20) Visual Reference Lock + 70-95 word final Hero Reveal still photo prompt in warm 3200K lighting","vid":"Scene 6 70-95 word smooth camera-only Hero Reveal (ZERO hands) for seamless loop","i2v":"Scene 6 45-60 word smooth camera-only Hero Reveal glide"}
],"script":"0:00-0:20 foley cues per scene, J-Cut bridge tips, and 5-6 CapCut SFX search keywords","tag":"caption + 5 hashtags + pinned comment"}`;
    }

    const gOut = await callGeminiWithFallback(prompt, true, 1.02);
    if (!gOut.ok) return res.status(200).json({ raw: gOut.raw });

    let cleanTxt = String(gOut.text || "").replace(/```json|```/gi, "").trim();
    const jm = cleanTxt.match(/\{[\s\S]*\}/);
    let obj = { raw: cleanTxt };
    if (jm) {
      const jsonStr = jm[0];
      try {
        obj = JSON.parse(jsonStr);
      } catch (e1) {
        try {
          obj = JSON.parse(jsonStr.replace(/,\s*([}\]])/g, "$1"));
        } catch (e2) {
          obj = { raw: "Gagal mem-parsing JSON dari AI (" + e2.message + ").\n\nRespons mentah:\n" + cleanTxt.slice(0, 1500) };
        }
      }
    }
    obj._provider = gOut.provider || "gemini";
    obj._bp = chosenBpKey;
    obj._duration = is10s ? "10" : "20";
    return res.status(200).json(obj);
  } catch (e) {
    return res.status(200).json({ raw: "Server Error: " + e.message });
  }
};
