// COCO-SSD object detection helpers + hand/object overlap
const Objects = (() => {
  let model = null;

  async function load() {
    model = await cocoSsd.load(); // loads default lite model
    return model;
  }

  async function detect(video) {
    if (!model) return [];
    return model.detect(video); // [{bbox:[x,y,w,h], class, score}, ...]
  }

  function iou(rectA, rectB) {
    const ax1 = rectA.x1, ay1 = rectA.y1, ax2 = rectA.x2, ay2 = rectA.y2;
    const bx1 = rectB.x1, by1 = rectB.y1, bx2 = rectB.x2, by2 = rectB.y2;
    const x1 = Math.max(ax1, bx1), y1 = Math.max(ay1, by1);
    const x2 = Math.min(ax2, bx2), y2 = Math.min(ay2, by2);
    const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
    const aArea = Math.max(0, ax2 - ax1) * Math.max(0, ay2 - ay1);
    const bArea = Math.max(0, bx2 - bx1) * Math.max(0, by2 - by1);
    const union = aArea + bArea - inter || 1e-9;
    return inter / union;
  }

  function bboxFromCoco(b) {
    return { x1: b[0], y1: b[1], x2: b[0] + b[2], y2: b[1] + b[3] };
  }

  return { load, detect, iou, bboxFromCoco };
})();
