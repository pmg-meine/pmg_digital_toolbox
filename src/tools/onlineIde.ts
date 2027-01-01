// Both tools load the same static distribution. Use explicit HTML files so
// Vite's development fallback cannot serve the toolbox shell in an IDE frame.
const base = import.meta.env.BASE_URL + "abstract-datatype-visualizer/";

export const onlineIde = {
  visualizer: base + "index.html",
  roverEditor: base + "rover.html",
  roverWorker: base + "rover.worker.js",
};
