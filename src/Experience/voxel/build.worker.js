// Move complete column buffers to the main thread without serialising the mesh data.
import { buildColumn } from "../../voxel/buildColumn.js";

self.onmessage = ({ data }) => {
  const result = buildColumn(data);
  const buffers = [result.blocks.buffer, result.light.buffer];
  for (const section of result.meshes) {
    if (section) for (const pass of section) buffers.push(pass.buffer);
  }
  self.postMessage(result, buffers);
};
