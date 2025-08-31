(async function () {
  const video = document.getElementById('video');
  const canvas = document.getElementById('overlay');
  const ctx = canvas.getContext('2d');

  const predEl = document.getElementById('prediction');
  const confEl = document.getElementById('confidence');
  const objEl = document.getElementById('object');
  const fpsEl = document.getElementById('fps');

  const labelInput = document.getElementById('labelInput');
  const addBtn = document.getElementById('addSample');
  const clearLabelBtn = document.getElementById('clearLabel');
  const clearAllBtn = document.getElementById('clearAll');
  const speakToggle = document.getElementById('speakToggle');
  const minConf = document.getElementById('minConf');
  const minObjConf = document.getElementById('minObjConf');
  const minIou = document.getElementById('minIou');
  const samplesList = document.getElementById('samplesList');

  // Camera
  async function setupCamera() {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } },
      audio: false
    });
    video.srcObject = stream;
    await new Promise(r => video.onloadedmetadata = r);
    video.play();
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
  }

  // Load models
  await setupCamera();
  await tf.setBackend('webgl');
  const handposeModel = await handpose.load();
  await Objects.load();

  // UI wiring for teaching
  function refreshSamples() {
    const counts = Gestures.getSampleCounts();
    samplesList.innerHTML = "";
    Object.keys(counts).sort().forEach(k => {
      const div = document.createElement('div');
      div.textContent = `${k}: ${counts[k]} samples`;
      samplesList.appendChild(div);
    });
  }

  addBtn.onclick = async () => {
    const label = (labelInput.value || "").trim();
    if (!label) { alert("Type a label first"); return; }
    const hands = await handposeModel.estimateHands(video, { flipHorizontal: true });
    if (hands.length) {
      await Gestures.addSample(label, hands[0].landmarks.map(([x, y, z]) => ({ x, y, z })));
      refreshSamples();
    } else {
      alert("No hand detected. Try again.");
    }
  };

  clearLabelBtn.onclick = () => {
    const label = (labelInput.value || "").trim();
    if (!label) { alert("Type the label to clear"); return; }
    Gestures.clearLabel(label);
    refreshSamples();
  };
  clearAllBtn.onclick = () => { Gestures.clearAll(); refreshSamples(); };

  // Draw helpers
  function drawHand(landmarks) {
    ctx.lineWidth = 2;
    // points
    for (const [x, y] of landmarks) {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(120,200,255,0.9)";
      ctx.fill();
    }
    // bbox
    const xs = landmarks.map(p => p[0]), ys = landmarks.map(p => p[1]);
    const x1 = Math.min(...xs), y1 = Math.min(...ys), x2 = Math.max(...xs), y2 = Math.max(...ys);
    ctx.strokeStyle = "rgba(120,200,255,0.8)";
    ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
    return { x1, y1, x2, y2 };
  }

  function drawObjectDet(det) {
    const [x, y, w, h] = det.bbox;
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(x, y - 18, ctx.measureText(det.class).width + 60, 18);
    ctx.fillStyle = "white";
    ctx.fillText(`${det.class} ${(det.score*100).toFixed(0)}%`, x + 4, y - 5);
  }

  // Voice on change
  let lastSpoken = "";
  function maybeSpeak(text) {
    if (!speakToggle.checked) return;
    if (text && text !== lastSpoken) {
      Speech.speakOnce(text);
      lastSpoken = text;
    }
  }

  // Main loop
  let lastT = performance.now(), fps = 0;
  async function loop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = "14px system-ui";

    // 1) Hand landmarks
    const hands = await handposeModel.estimateHands(video, { flipHorizontal: true });

    let handBox = null;
    let signLabel = null, signConf = 0;

    if (hands.length) {
      const lm = hands[0].landmarks;
      handBox = drawHand(lm);
      // Predict sign if we have samples
      const result = await Gestures.predict(lm.map(([x, y, z]) => ({ x, y, z })));
      if (result) {
        signLabel = result.label;
        signConf = result.confidence || 0;
      }
    }

    // 2) Objects
    let bestInHand = null;
    const detections = await Objects.detect(video);
    const iouThresh = +minIou.value;
    const objConf = +minObjConf.value;

    for (const det of detections) {
      if (det.score < objConf) continue;
      drawObjectDet(det);
      if (handBox) {
        const ob = Objects.bboxFromCoco(det.bbox);
        const iou = Objects.iou(handBox, ob);
        if (iou >= iouThresh) {
          if (!bestInHand || det.score > bestInHand.score) bestInHand = det;
        }
      }
    }

    // 3) UI + Voice
    const signMinConf = +minConf.value;
    if (signLabel && signConf >= signMinConf) {
      predEl.textContent = signLabel;
      confEl.textContent = `(${(signConf * 100).toFixed(0)}%)`;
      maybeSpeak(signLabel);
    } else {
      predEl.textContent = "—";
      confEl.textContent = "";
    }

    if (bestInHand) {
      const statement = `${bestInHand.class}`;
      objEl.textContent = statement;
      if (signLabel && signConf >= signMinConf) {
        maybeSpeak(`${signLabel}. Holding ${statement}.`);
      } else {
        maybeSpeak(`Holding ${statement}.`);
      }
    } else {
      objEl.textContent = "—";
    }

    // FPS
    const now = performance.now();
    const dt = now - lastT;
    lastT = now;
    fps = 1000 / dt;
    fpsEl.textContent = fps.toFixed(0);

    requestAnimationFrame(loop);
  }

  loop();
})();
