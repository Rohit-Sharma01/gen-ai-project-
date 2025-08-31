// Hand landmark → feature vector + KNN training/prediction + simple gestures
const Gestures = (() => {
  const classifier = knnClassifier.create();
  const sampleCounts = {}; // label -> count

  // Convert 21 3D landmarks → normalized 2D features (relative to wrist, scale normalized)
  function landmarksToFeatures(landmarks) {
    // landmarks: [{x,y,z}, ...] in [0..videoWidth/Height] coords (handpose returns normalized 0..1 in some builds)
    // We'll standardize to normalized (0..1) space first.
    const xs = landmarks.map(p => p.x);
    const ys = landmarks.map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const scale = Math.max(maxX - minX, maxY - minY) || 1;

    // Use wrist as origin (landmarks[0])
    const wx = landmarks[0].x, wy = landmarks[0].y;
    const feat = [];
    for (const p of landmarks) {
      const nx = (p.x - wx) / scale;
      const ny = (p.y - wy) / scale;
      feat.push(nx, ny);
    }
    return tf.tensor(feat, [1, feat.length]);
  }

  async function addSample(label, landmarks) {
    if (!label || !landmarks) return;
    const feat = landmarksToFeatures(landmarks);
    classifier.addExample(feat, label);
    tf.dispose(feat);
    sampleCounts[label] = (sampleCounts[label] || 0) + 1;
  }

  async function predict(landmarks) {
    if (classifier.getNumClasses() === 0) return null;
    const feat = landmarksToFeatures(landmarks);
    const res = await classifier.predictClass(feat);
    tf.dispose(feat);
    // res: {label, confidences: {label: prob}}
    const conf = res.confidences[res.label] || 0;
    return { label: res.label, confidence: conf };
  }

  function clearLabel(label) {
    if (!label) return;
    classifier.clearClass(label);
    delete sampleCounts[label];
  }

  function clearAll() {
    classifier.clearAllClasses();
    for (const k of Object.keys(sampleCounts)) delete sampleCounts[k];
  }

  function getSampleCounts() {
    return { ...sampleCounts };
  }

  // Basic heuristic detectors (optional examples) from landmarks:
  function bboxOf(landmarks) {
    const xs = landmarks.map(p => p.x);
    const ys = landmarks.map(p => p.y);
    return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
  }

  return { addSample, predict, clearLabel, clearAll, getSampleCounts, bboxOf };
})();
