export const el = (tag, cls, text = "") => {
  const n = document.createElement(tag);
  n.className = cls;
  n.textContent = text;
  return n;
};
export function drag(node, start, move) {
  node.onpointerdown = (e) => {
    node.setPointerCapture(e.pointerId);
    start(e);
  };
  node.onpointermove = (e) => {
    if (node.hasPointerCapture(e.pointerId)) move(e);
  };
}
