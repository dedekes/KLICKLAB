module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ raw: "Method not allowed" });

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 50000);

  try {
    const { mode, subj, cond, style, scOpt, extraNote, provider, apiKey, baseUrl, model } = req.body || {};
    const key = (apiKey || process.env.AI_API_KEY || "").trim();
    if (!key) {
      clearTimeout(timer);
      return res.status(200).json({ raw: "Masukkan API Key terlebih dahulu di bagian Pengaturan API di atas." });
    }

    const extraLine = extraNote ? `Additional Details / Special Request (MUST incorporate faithfully across relevant scenes): ${extraNote}\n` : "";
    const loopAndCheckRule = `Include inside "story":
1) ON-SCREEN HOOK (max 5 words) + LOOP HOOK PAYOFF (how Scene 6 wraps smoothly back to the opening hook to trigger replays)
2) 6-Scene Storyboard (0:00-0:20)
3) REAL-PROCESS CHECKLIST (4 short checks: step-by-step physical/environmental continuity, clean non-copyright ASMR audio without music, distinct variation from prior uploads, safe FB Pro originality).`;

    const pSchema = `"prompts":[
  {"img":"Scene 1 ultra-detailed 70-95 word candid 9:16 still photo prompt","vid":"Scene 1 ultra-detailed 70-95 word Veo image-to-video motion & 3-layer ASMR audio prompt (0:00-0:03)","i2v":"Scene 1 45-60 word motion-only prompt assuming img is loaded"},
  {"img":"Scene 2 ultra-detailed 70-95 word still photo prompt continuing from Scene 1","vid":"Scene 2 ultra-detailed 70-95 word motion & ASMR audio prompt (0:03-0:06)","i2v":"Scene 2 45-60 word motion-only prompt"},
  {"img":"Scene 3 ultra-detailed 70-95 word still photo prompt continuing from Scene 2","vid":"Scene 3 ultra-detailed 70-95 word motion & ASMR audio prompt (0:06-0:10)","i2v":"Scene 3 45-60 word motion-only prompt"},
  {"img":"Scene 4 ultra-detailed 70-95 word still photo prompt continuing from Scene 3","vid":"Scene 4 ultra-detailed 70-95 word motion & ASMR audio prompt (0:10-0:14)","i2v":"Scene 4 45-60 word motion-only prompt"},
  {"img":"Scene 5 ultra-detailed 70-95 word still photo prompt continuing from Scene 4","vid":"Scene 5 ultra-detailed 70-95 word motion & ASMR audio prompt (0:14-0:17)","i2v":"Scene 5 45-60 word motion-only prompt"},
  {"img":"Scene 6 ultra-detailed 70-95 word final hero reveal still photo prompt","vid":"Scene 6 ultra-detailed 70-95 word cinematic 9:16 macro reveal shot for opening visual hook & seamless loop (0:17-0:20)","i2v":"Scene 6 45-60 word smooth camera-only reveal motion with zero hand motion"}
]`;

    const modeDesc = {
      car: `1:64 Diecast Car Customization on green self-healing cutting mat with warm side desk lamp`,
      beast: `Bio-Mechanical Dinosaur/Animal Figure Armor Build on green self-healing cutting mat with warm side desk lamp`,
      restore: `Satisfying ASMR Toy Restoration (peeling/sanding/polishing rust & mud to mint finish) on green cutting mat`,
      antique: `Satisfying ASMR Vintage/Small Item Restoration on green cutting mat`,
      tinyfix: `Miniature Tiny-Fix ASMR Repair with precision micro tools on green cutting mat`,
      slicing: `Hyper-Realistic Tactile Slicing ASMR with sharp blade physics on green cutting mat`,
      nature: `Hyper-Realistic Nature & Atmospheric ASMR (dew, stream, forest breeze, macro droplets)`,
      rain: `Hyper-Realistic Cozy Rain ASMR (heavy droplets, wet reflections, authentic shelter foley)`,
      transform: `Mechanical Toy Transformation ASMR (physical brass gears, sliding rails, click-locks, zero CGI morphing)`,
      carreview: `Tactile ASMR 1:64 Scale Car Review & Inspection on green cutting mat`,
      realmod: `Full-Scale 1:1 Real Car Garage Modification & Installation (real garage/driveway, real wrenches/ratchets, NO cutting mat)`,
      realreview: `Full-Scale 1:1 Real Automotive Review & Mechanical ASMR (real garage/road, real steel handles/hood/engine bay, NO cutting mat)`
    }[mode] || mode;

    const prompt = `Create a hyper-realistic 9:16 vertical (20s) ASMR video pack for US/EU Facebook Reels.
Category: ${modeDesc}
Subject: ${subj}
Condition/Focus: ${cond || "Standard"}
Style/Environment: ${style}
Scene Flow Preference: ${scOpt || "AUTO"}
${extraLine}
STRICT REALISM & CONTINUITY RULES:
1) Candid handheld smartphone footage, raw realistic textures, NO CGI gloss, NO talking voiceover, NO background music, rich 3-layer tactile ASMR foley.
2) INDONESIAN HAND & SKIN TONE LOCK: Whenever human hands/fingers appear in ANY 'img', 'vid', or 'i2v' prompt, explicitly describe natural Southeast Asian / Indonesian warm medium-tan (sawo matang) skin tone, realistic skin pores, knuckles, and clean short fingernails.
3) ANTI-GLITCH & SINGLE-INSTANCE LOCK: Every part/wheel/decal/tape MUST be physically held or moved by fingers/tweezers (never floating or snapping on its own). Keep single-instance object continuity across Scenes 1-6.
4) SCENE 6 CONSTRAINT: Cinematic 9:16 macro/low-angle hero reveal shot suitable as an opening visual hook & seamless loop payoff, smooth camera glide only, ZERO hand motion, ZERO morphing.
5) End EVERY 'img', 'vid', and 'i2v' prompt with: "Avoid: extra fingers, deformed hands, skin tone shift, floating tools, teleported parts, morphing metal, CGI gloss, background music, voiceover, repetitive back-and-forth motion."
6) CAPTION & HASHTAG RULES: 1 short casual American English caption (max 15 words) + exactly 5 high-intent US/EU English hashtags (NO #fyp #viral #reels).

${loopAndCheckRule}

Return ONLY valid JSON (no markdown fences) with exact keys:
{"story":"...",${pSchema},"tag":"caption + 5 hashtags"}`;

    let cleanTxt = "";

    if ((provider || "gemini") === "gemini") {
      const mName = (model || "gemini-2.5-flash").trim();
      const gRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(mName)}:generateContent?key=${encodeURIComponent(key)}`, {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" }
        })
      });
      const gData = await gRes.json();
      clearTimeout(timer);
      if (!gRes.ok) return res.status(200).json({ raw: "Gemini API Error (" + gRes.status + "):\n" + JSON.stringify(gData, null, 2) });
      cleanTxt = gData?.candidates?.[0]?.content?.parts?.[0]?.text || JSON.stringify(gData);
    } else {
      const bUrl = (baseUrl || "https://jarvisai.to/v1").replace(/\/+$/, "");
      const mName = (model || "gpt-6.1-sol").trim();
      const oRes = await fetch(`${bUrl}/responses`, {
        method: "POST",
        signal: ctrl.signal,
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + key,
          "x-api-key": key,
          "User-Agent": "codex_cli_rs/0.177.4",
          "x-openai-actor-authorization": "local-image-extension"
        },
        body: JSON.stringify({
          model: mName,
          input: [{ role: "user", content: prompt }],
          stream: true
        })
      });
      const rawOut = await oRes.text();
      clearTimeout(timer);
      if (!oRes.ok) return res.status(200).json({ raw: "API Error (" + oRes.status + "):\n" + rawOut.slice(0, 600) });

      let txt = "";
      for (const bl of rawOut.split(/\n\n+/)) {
        const m = bl.match(/data:\s*([\s\S]+)/);
        if (!m) continue;
        try {
          const d = JSON.parse(m[1].trim());
          if (d.delta) txt += d.delta;
          else if (d.type === "response.output_text.done" && d.text && !txt) txt = d.text;
          else if (d.choices?.[0]?.delta?.content) txt += d.choices[0].delta.content;
        } catch {}
      }
      cleanTxt = txt || rawOut;
    }

    cleanTxt = cleanTxt.replace(/```json|```/gi, "").trim();
    const jm = cleanTxt.match(/\{[\s\S]*\}/);
    let obj = { raw: cleanTxt };
    if (jm) {
      try { obj = JSON.parse(jm[0]); }
      catch { try { obj = JSON.parse(jm[0].replace(/,[\s]*([}\]])/g, "$1")); } catch {} }
    }
    return res.status(200).json(obj);
  } catch (e) {
    clearTimeout(timer);
    const msg = e.name === "AbortError"
      ? "Timeout 50 detik: Server jarvisai.to tidak membalas. Coba ganti Provider AI ke Google Gemini (gratis & respons 3-5 detik)."
      : "Server Error: " + e.message;
    return res.status(200).json({ raw: msg });
  }
};
