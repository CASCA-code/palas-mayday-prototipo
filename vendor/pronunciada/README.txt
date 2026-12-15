Pronunciada, browser build (WebAssembly)
https://github.com/moglearn/pronunciada

Scores how well a recording matches the text that was read. Runs entirely in the browser:
no audio and no text leave the device.

Try it
  Serve this folder with any web server and open example.html, for example:
      python3 -m http.server 8000
      http://localhost:8000/example.html
  Opening the file directly (file://) does not work: browsers do not let a page fetch files that way.
  The microphone needs https:// or localhost.

Files
  example.html                  a minimal page: load, record, score, show the result (about 100 lines)
  pronunciada.js                small JavaScript wrapper (createPronunciationScorer)
  pronunciada-wasm-main.js/.wasm  the scorer
  models/model.onnx             the speech model, 52 MB, shared by all languages
  models/pronunciada-<lang>.bin one language's scoring data (de en es fr it ja ko pt ru zh)
  example-targets.json          expected sounds for four Japanese sentences
  samples/                      one recording per language with its expected sounds
  ort/                          optional: onnxruntime-web, for running the speech model on several
                                threads (see cpp/wasm/app.js in the repository; the page must then be
                                served with Cross-Origin-Opener-Policy: same-origin and
                                Cross-Origin-Embedder-Policy: require-corp)

Use in your own page
  Keep these files on the same server as your page. Then:
      const scorer = createPronunciationScorer(Module, modelBytes, bundleBytes);
      const result = scorer.score(float32Samples, 16000, JSON.stringify(target), 0.5);
  Audio is mono, 16 kHz. result.prob is the whole reading; result.words[i] has text, prob, omitted
  and phones[j] = {ipa, prob, start, end}; Japanese long and short sounds also carry length_prob.
  All of these are probabilities from 0 to 1 that the part was said as written.

Your own sentences
  The expected sounds ("target") for a sentence are worked out from its text in Python, once, ahead
  of time; that step does not run in the browser. In a checkout of the repository:
      pip install "pronunciada[ja]"
      python scripts/make_targets.py ja sentences.txt > targets.json
  sentences.txt holds one sentence per line. Point TARGETS in example.html at the new file.
  Japanese text with kanji gets its reading from Open JTalk in that step.

Licences
  The code is Apache-2.0. The speech model is ZIPA (Zhu et al.), CC BY 4.0: credit it. The sample
  recordings are from FLEURS (Google), CC BY 4.0. onnxruntime-web is MIT. Full list and a ready
  credit paragraph: docs/LICENSING.md in the repository.

Built on 5 December 2026 from the repository's main branch (after release 1.2.0).
