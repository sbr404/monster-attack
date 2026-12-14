import * as Phaser from 'phaser';

/**
 * Chromatic aberration for cinematic close-ups: red and blue are sampled slightly
 * outward / inward from the centre, so edges get colour fringes that grow towards the
 * corners. A camera filter (WebGL only).
 */
const FRAG = `
#pragma phaserTemplate(shaderName)
precision mediump float;
uniform sampler2D uMainSampler;
uniform float amount;
varying vec2 outTexCoord;
#pragma phaserTemplate(fragmentHeader)
void main()
{
    vec2 d = (outTexCoord - 0.5) * amount;
    vec4 c = texture2D(uMainSampler, outTexCoord);
    float r = texture2D(uMainSampler, clamp(outTexCoord + d, 0.0, 1.0)).r;
    float b = texture2D(uMainSampler, clamp(outTexCoord - d, 0.0, 1.0)).b;
    gl_FragColor = vec4(r, c.g, b, c.a);
}
`;

const NODE = 'FilterChroma';

class FilterChromaNode extends Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader {
  constructor(manager: Phaser.Renderer.WebGL.RenderNodes.RenderNodeManager) {
    super(NODE, manager, undefined, FRAG);
  }

  setupUniforms(controller: ChromaFilter) {
    this.programManager.setUniform('amount', controller.amount);
  }
}

export class ChromaFilter extends Phaser.Filters.Controller {
  /** Fraction of the distance from the centre to offset red/blue (0 = off, ~0.02 strong). */
  amount = 0;

  constructor(camera: Phaser.Cameras.Scene2D.Camera) {
    super(camera, NODE);
  }

  /** Adds the filter to a camera, or returns null when not on WebGL. */
  static attach(camera: Phaser.Cameras.Scene2D.Camera): ChromaFilter | null {
    const r = camera.scene.game.renderer;
    if (!(r instanceof Phaser.Renderer.WebGL.WebGLRenderer) || !camera.filters) return null;
    const nodes = r.renderNodes;
    if (!nodes.hasNode(NODE)) nodes.addNodeConstructor(NODE, FilterChromaNode as unknown as never);
    return camera.filters.internal.add(new ChromaFilter(camera)) as ChromaFilter;
  }
}
