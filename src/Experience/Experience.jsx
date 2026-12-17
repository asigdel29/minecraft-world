// The full-screen canvas owns the GPU context. The DOM owns accessible menus.
import { Canvas } from "@react-three/fiber";
import { Component } from "react";
import { touch, useGame } from "./stores/gameStore";
import Scene from "./Scene";

/** Keep the page controls available if the browser cannot create a WebGL 2 context. */
class GraphicsBoundary extends Component {
  state = { failed: false };

  /** Fall back to the DOM rather than retrying a lost context on every render. */
  static getDerivedStateFromError() {
    return { failed: true };
  }

  /** Show a recovery action in place of the play button. */
  componentDidCatch(error) {
    console.error("Park renderer failed", error);
    useGame.setState({ error: "The park needs WebGL 2. Enable hardware acceleration and reload." });
  }

  /** Do not remount a failed context until the visitor requests a reload. */
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Preserve the drawing buffer for canvas replay. Avoid multisampling pixel art. */
const Experience = () => {
  const pixelRatio = useGame((s) => s.pixelRatio);
  return (
    <GraphicsBoundary>
      <Canvas className="world" flat dpr={pixelRatio ?? [1, touch ? 1.5 : 2]}
        camera={{ fov: 70, near: 0.035, far: 260 }}
        gl={{ powerPreference: "high-performance", antialias: false, desynchronized: true, preserveDrawingBuffer: true }}
        onCreated={({ gl }) => {
          gl.domElement.tabIndex = 0;
          gl.domElement.setAttribute("aria-label", "Voxel park");
        }}>
        <Scene />
      </Canvas>
    </GraphicsBoundary>
  );
};

export default Experience;
