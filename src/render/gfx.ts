// Renderer, shared uniforms, chunk materials, sky, sun shadows and the post-processing chain.
import * as THREE from 'three';
import { clamp, hash01, lerp, smoothstep } from '../core/noise';
import { DIMS } from '../data/dims';
import { Atlas } from './atlas';
import { BossVfx } from './bossVfx';
import * as S from './shaders';

interface BossAtmo {
  zenith: readonly [number, number, number];
  horizon: readonly [number, number, number];
  skyLight: readonly [number, number, number];
  aurora: readonly [number, number, number];
  cloudLit: readonly [number, number, number];
  cloudDark: readonly [number, number, number];
  cover: number;
  fogMult: number;
  bloomAdd: number;
  vigAdd: number;
  starsMin: number;
  tint: readonly [number, number, number];
  storm?: boolean;
  prismatic?: boolean;
  iridescent?: boolean;
  eclipse?: boolean;
  supernova?: boolean;
  spores?: boolean;
  moonTint?: readonly [number, number, number];
}

const BOSS_ATMO: Record<string, BossAtmo> = {
  // Vanahar: deep emerald forest twilight zenith, mossy jade horizon, golden-emerald aurora
  b_colossus: {
    zenith: [0.008, 0.048, 0.028], horizon: [0.08, 0.28, 0.14], skyLight: [0.16, 0.30, 0.18],
    aurora: [0.34, 0.96, 0.36], cloudLit: [0.42, 0.68, 0.44], cloudDark: [0.06, 0.16, 0.10],
    cover: 0.46, fogMult: 1.25, bloomAdd: 0.08, vigAdd: 0.10, starsMin: 0.35, tint: [0.96, 1.05, 0.94],
  },
  // Maruhar: scorching molten amber-crimson desert storm sky, fiery orange horizon haze, bronze clouds
  b_maw: {
    zenith: [0.16, 0.025, 0.012], horizon: [0.78, 0.24, 0.055], skyLight: [0.42, 0.22, 0.12],
    aurora: [0.95, 0.32, 0.06], cloudLit: [0.78, 0.38, 0.14], cloudDark: [0.18, 0.07, 0.03],
    cover: 0.44, fogMult: 1.45, bloomAdd: 0.12, vigAdd: 0.14, starsMin: 0.1, tint: [1.08, 0.95, 0.86],
  },
  // Kankal: eerie deep indigo-obsidian sky, spectral electric-cyan horizon & cathedral aurora
  b_warden: {
    zenith: [0.006, 0.010, 0.045], horizon: [0.05, 0.34, 0.56], skyLight: [0.14, 0.26, 0.38],
    aurora: [0.18, 0.95, 1.35], cloudLit: [0.28, 0.62, 0.82], cloudDark: [0.03, 0.07, 0.15],
    cover: 0.48, fogMult: 1.30, bloomAdd: 0.14, vigAdd: 0.16, starsMin: 0.7, tint: [0.92, 0.99, 1.08],
  },
  // Guhamat: abyssal deep violet zenith, bioluminescent teal-magenta horizon & pulsing spore aurora
  b_sporemother: {
    zenith: [0.032, 0.006, 0.058], horizon: [0.16, 0.34, 0.36], skyLight: [0.22, 0.28, 0.34],
    aurora: [0.68, 0.92, 0.86], cloudLit: [0.46, 0.72, 0.68], cloudDark: [0.12, 0.04, 0.18],
    cover: 0.44, fogMult: 1.35, bloomAdd: 0.16, vigAdd: 0.15, starsMin: 0.5, tint: [0.98, 1.03, 1.07],
    spores: true,
  },
  // Jimut: roaring dark thunderhead storm sky (dense cloud deck + periodic sky lightning flashes)
  b_regent: {
    zenith: [0.012, 0.018, 0.036], horizon: [0.08, 0.13, 0.22], skyLight: [0.16, 0.20, 0.28],
    aurora: [0.22, 0.48, 0.92], cloudLit: [0.20, 0.26, 0.36], cloudDark: [0.035, 0.048, 0.075],
    cover: 0.34, fogMult: 1.38, bloomAdd: 0.14, vigAdd: 0.16, starsMin: 0.0, tint: [0.92, 0.97, 1.06],
    storm: true,
  },
  // Ratan: blazing rainbow prismatic aurora sweeping across the night sky + elevated bloom
  b_luminarch: {
    zenith: [0.012, 0.010, 0.048], horizon: [0.22, 0.16, 0.38], skyLight: [0.26, 0.24, 0.38],
    aurora: [0.85, 0.85, 0.95], cloudLit: [0.62, 0.54, 0.86], cloudDark: [0.09, 0.06, 0.18],
    cover: 0.52, fogMult: 1.15, bloomAdd: 0.22, vigAdd: 0.10, starsMin: 0.95, tint: [1.03, 0.99, 1.06],
    prismatic: true,
  },
  // Kuranga: deep blood-violet lunar eclipse sky, pale-violet moon tint, heightened vignette
  b_hart: {
    zenith: [0.022, 0.004, 0.038], horizon: [0.28, 0.045, 0.18], skyLight: [0.22, 0.11, 0.22],
    aurora: [0.78, 0.14, 0.52], cloudLit: [0.48, 0.16, 0.36], cloudDark: [0.07, 0.02, 0.09],
    cover: 0.48, fogMult: 1.35, bloomAdd: 0.16, vigAdd: 0.26, starsMin: 0.95, tint: [1.05, 0.91, 1.04],
    moonTint: [1.55, 0.88, 1.75],
  },
  // Nihan: apocalyptic molten-gold & blinding white celestial cataclysm sky + elevated bloom
  b_sovereign: {
    zenith: [0.018, 0.016, 0.072], horizon: [1.05, 0.66, 0.18], skyLight: [0.46, 0.38, 0.24],
    aurora: [1.45, 1.05, 0.34], cloudLit: [1.15, 0.86, 0.42], cloudDark: [0.14, 0.09, 0.18],
    cover: 0.42, fogMult: 1.28, bloomAdd: 0.26, vigAdd: 0.18, starsMin: 0.85, tint: [1.06, 1.02, 0.94],
  },
  // Vayuha: blinding golden desert-cyclone sky, warm bronze zenith, sun-amber sandstorm horizon & gold wind-aurora streaks
  b_harrier: {
    zenith: [0.22, 0.11, 0.028], horizon: [1.08, 0.62, 0.14], skyLight: [0.54, 0.36, 0.16],
    aurora: [1.48, 1.08, 0.28], cloudLit: [1.18, 0.78, 0.28], cloudDark: [0.26, 0.14, 0.04],
    cover: 0.38, fogMult: 1.52, bloomAdd: 0.20, vigAdd: 0.14, starsMin: 0.05, tint: [1.10, 1.01, 0.84],
  },
  // Marici: transcendent stained-glass cathedral sky, deep sapphire-pearl zenith, iridescent cyan-rose-gold aurora & radiant bloom
  b_seraph: {
    zenith: [0.025, 0.055, 0.17], horizon: [0.46, 0.58, 0.88], skyLight: [0.36, 0.42, 0.58],
    aurora: [0.95, 0.88, 1.25], cloudLit: [0.92, 0.84, 1.12], cloudDark: [0.14, 0.16, 0.34],
    cover: 0.48, fogMult: 1.12, bloomAdd: 0.14, vigAdd: 0.12, starsMin: 0.92, tint: [1.02, 1.02, 1.06],
    iridescent: true,
  },
  // Kalaratri: pitch-black cosmic void-eclipse sky, obsidian zenith, blood-crimson & dark-violet rift horizon, intense vignette
  b_abyssal: {
    zenith: [0.01, 0.005, 0.025], horizon: [0.34, 0.022, 0.14], skyLight: [0.16, 0.04, 0.12],
    aurora: [1.28, 0.10, 0.56], cloudLit: [0.46, 0.06, 0.22], cloudDark: [0.02, 0.005, 0.035],
    cover: 0.46, fogMult: 1.42, bloomAdd: 0.20, vigAdd: 0.34, starsMin: 1.0, tint: [1.06, 0.86, 1.02],
    eclipse: true, moonTint: [1.85, 0.18, 0.42],
  },
  // Suryant: apocalyptic supernova celestial sky, royal-gold zenith splitting into blinding solar-amber & molten-white horizon
  b_arbiter: {
    zenith: [0.11, 0.06, 0.015], horizon: [0.96, 0.60, 0.20], skyLight: [0.50, 0.38, 0.20],
    aurora: [1.32, 1.02, 0.42], cloudLit: [1.18, 0.88, 0.40], cloudDark: [0.22, 0.12, 0.03],
    cover: 0.40, fogMult: 1.24, bloomAdd: 0.16, vigAdd: 0.22, starsMin: 0.82, tint: [1.06, 1.01, 0.90],
    supernova: true,
  },
};

const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
const CLOUD_H = 8;   // thickness of the cloud layer in blocks

/** Tileable cloud-cover noise, one texel per cloud cell: read by the cloud slab, the cloud shadows and water reflections. */
function cloudMap(): THREE.DataTexture {
  const N = 256, d = new Uint8Array(N * N);
  const vn = (x: number, y: number, per: number, seed: number): number => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const x0 = xi % per, x1 = (xi + 1) % per, y0 = yi % per, y1 = (yi + 1) % per;
    return lerp(lerp(hash01(x0, 0, y0, seed), hash01(x1, 0, y0, seed), u), lerp(hash01(x0, 0, y1, seed), hash01(x1, 0, y1, seed), u), v);
  };
  // broad banks, cumulus-sized clumps and a little edge detail; every period divides the texture so it wraps cleanly
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
    d[y * N + x] = Math.round(255 * (vn(x * 12 / N, y * 12 / N, 12, 5) * 0.22 + vn(x * 48 / N, y * 48 / N, 48, 11) * 0.42 + vn(x * 112 / N, y * 112 / N, 112, 23) * 0.26 + vn(x * 160 / N, y * 160 / N, 160, 37) * 0.1));
  const t = new THREE.DataTexture(d, N, N, THREE.RedFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

/** Uniforms shared by every world material. */
export const U = {
  uAtlas: { value: null as THREE.Texture | null }, uAtlasF: { value: null as THREE.Texture | null },
  uTileInfo: { value: null as THREE.Texture | null }, uAtlasN: { value: null as THREE.Texture | null },
  uTime: { value: 0 }, uSway: { value: 1 },
  uLightDir: v3(0, 1, 0), uLightColor: v3(), uSkyLight: v3(), uAmbient: v3(),
  uZenith: v3(), uHorizon: v3(), uSunDir: v3(0, 1, 0), uGlowColor: v3(),
  uFogDensity: { value: 0.004 }, uFogStart: { value: 150 }, uFogEnd: { value: 190 },
  uCave: { value: 0 }, uUnderwater: { value: 0 }, uWaterFog: v3(0.02, 0.08, 0.16),
  uShadowMap: { value: null as THREE.Texture | null }, uShadowMatrix: { value: new THREE.Matrix4() },
  uShadowOn: { value: 0 }, uShadowTexel: { value: 1 / 2048 }, uShadowBias: { value: 144 / 2048 },
  uEmGain: { value: 1 },   // 1 / exposure, applied to emissive terms so eye adaptation does not brighten light sources
  uMist: { value: new THREE.Vector2(0, 96) },
  uCloudMap: { value: null as THREE.Texture | null }, uCloud: { value: new THREE.Vector4(196, CLOUD_H, 0, 0) }, uCover: { value: 0.56 }, uCloudLit: v3(1, 1, 1), uCloudDark: v3(0.4, 0.47, 0.62),
};

export interface GfxSettings {
  renderDist: number; fov: number; bloom: boolean; tonemap: boolean; vignette: boolean; shadows: boolean;
  clouds: boolean; sway: boolean; msaa: boolean; scale: number; shadowSize: number;
  fxaa: boolean; adapt: boolean; autoScale: boolean; aniso: number;
}
export const PRESETS: Record<string, GfxSettings> = {
  low: { renderDist: 8, fov: 75, bloom: false, tonemap: true, vignette: false, shadows: false, clouds: true, sway: false, msaa: false, scale: 0.75, shadowSize: 1024, fxaa: false, adapt: false, autoScale: true, aniso: 1 },
  medium: { renderDist: 12, fov: 75, bloom: true, tonemap: true, vignette: true, shadows: false, clouds: true, sway: true, msaa: false, scale: 1, shadowSize: 2048, fxaa: true, adapt: true, autoScale: true, aniso: 4 },
  high: { renderDist: 12, fov: 75, bloom: true, tonemap: true, vignette: true, shadows: true, clouds: true, sway: true, msaa: true, scale: 1, shadowSize: 2048, fxaa: true, adapt: true, autoScale: true, aniso: 8 },
};

function chunkMaterial(define: string | null, o: THREE.ShaderMaterialParameters): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: U, vertexShader: S.CHUNK_VERT, fragmentShader: S.CHUNK_FRAG,
    defines: define ? { [define]: 1 } : {}, ...o,
  });
}

export interface Env { time: number; dim: number; fogTint: [number, number, number]; haze: number; cave: number; underwater: boolean; moonTint: [number, number, number] | null; moonPhase: number; darkness: number }

export class Gfx {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(75, 1, 0.08, 1400);
  readonly atlas = new Atlas();
  readonly materials: THREE.ShaderMaterial[];
  readonly handScene = new THREE.Scene();
  readonly handCamera = new THREE.PerspectiveCamera(62, 1, 0.02, 10);
  readonly bossVfx = new BossVfx();
  settings: GfxSettings = { ...PRESETS.medium };
  /** Geometry drawn into the shadow map (the world's chunk group). */
  shadowCasters: THREE.Object3D | null = null;
  /** Creature boxes: drawn into the shadow map after the chunks, with their own depth material. */
  boxCaster: { count: number; renderDepth(r: THREE.WebGLRenderer, cam: THREE.Camera): void } | null = null;
  dayAmt = 1;
  sunElev = 1;
  readonly lightDir = new THREE.Vector3(0, 1, 0);
  flash = 0;
  readonly flashColor = new THREE.Vector3(1.0, 0.15, 0.1);
  letterbox = 0;
  exposure = 1;
  /** Cinematic post-processing overrides (driven by CutsceneDirector; zero during normal play). */
  cineBar = 0;
  cineChroma = 0;
  cineBloom = 0;
  cineVig = 0;
  /** Set when a chunk mesh changes so the next frame redraws the shadow map instead of reusing it. */
  shadowDirty = true;
  /** Light direction in view space, for the held item (it is drawn with an identity camera). */
  readonly handLightDir = new THREE.Vector3(0, 1, 0);

  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private clouds: THREE.Mesh; private cloudMat: THREE.ShaderMaterial; private cloudMatDepth: THREE.ShaderMaterial;
  private rt!: THREE.WebGLRenderTarget; private mips: THREE.WebGLRenderTarget[] = []; private ups: THREE.WebGLRenderTarget[] = [];
  private shadowRt!: THREE.WebGLRenderTarget;
  private shadowCam = new THREE.OrthographicCamera(-72, 72, 72, -72, 1, 420);
  private depthMat: THREE.ShaderMaterial; private depthCut: THREE.ShaderMaterial;
  private quad: THREE.Mesh; private quadScene = new THREE.Scene(); private quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mBright: THREE.ShaderMaterial; private mDown: THREE.ShaderMaterial; private mUp: THREE.ShaderMaterial; private mFinal: THREE.ShaderMaterial;
  private mFinalLuma: THREE.ShaderMaterial; private mFxaa: THREE.ShaderMaterial; private ldr: THREE.WebGLRenderTarget | null = null;
  private w = 1; private h = 1;
  private tmp = new THREE.Vector3(); private tmp2 = new THREE.Vector3(); private tmpQ = new THREE.Quaternion();
  private dim = -1; private bloomAmt = 0.16; private shadowFrame = 0;
  private eyeSky = 1; private waterTint = new THREE.Vector3(1, 1, 1);
  // adaptive resolution (see tune)
  private dyn = 1; private dynPrev = 1; private ema = 16.7; private slow = 0; private probe = 0; private before = 0; private tuneOff = false;
  private calm = 0; private upWait = 600; private probeUp = false; private sinceUp = 1e9;
  private black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  // boss-owned sky / atmosphere & transient impact post-fx state
  private bossKey: string | null = null; private activeBossKey: string | null = null;
  private bossBlend = 0; private bossRage = 0; private bossTargetRage = 0;
  private bossFlash = 0; private bossChroma = 0; private bossBloom = 0; private bossVig = 0;
  private stormBoltT = 0; private stormFlash = 0; private lastAtmoTime = -1;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.info.autoReset = false;
    this.renderer.autoClear = false;
    this.black.needsUpdate = true;
    this.atlas.limit(this.renderer.getContext().getParameter(WebGL2RenderingContext.MAX_ARRAY_TEXTURE_LAYERS) as number);
    U.uAtlas.value = this.atlas.texture; U.uAtlasF.value = this.atlas.filtered; U.uTileInfo.value = this.atlas.info; U.uAtlasN.value = this.atlas.relief;
    U.uCloudMap.value = cloudMap();

    this.materials = [
      chunkMaterial(null, { side: THREE.FrontSide }),
      chunkMaterial('CUTOUT', { side: THREE.DoubleSide }),
      // one pass: the shader handles both orientations, and three's default two-pass path recompiles the program key per mesh
      chunkMaterial('TRANSLUCENT', { side: THREE.DoubleSide, transparent: true, depthWrite: true, forceSinglePass: true }),
    ];
    const po = { polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4 };
    this.depthMat = new THREE.ShaderMaterial({ vertexShader: S.DEPTH_VERT, fragmentShader: S.DEPTH_FRAG, side: THREE.DoubleSide, colorWrite: false, ...po });
    this.depthCut = new THREE.ShaderMaterial({ vertexShader: S.DEPTH_CUT_VERT, fragmentShader: S.DEPTH_CUT_FRAG, side: THREE.DoubleSide, colorWrite: false, uniforms: { uAtlas: U.uAtlas }, ...po });

    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: S.SKY_VERT, fragmentShader: S.SKY_FRAG, side: THREE.BackSide, depthTest: false, depthWrite: false,
      uniforms: { uZenith: U.uZenith, uHorizon: U.uHorizon, uSunDir: U.uSunDir, uGlowColor: U.uGlowColor, uTime: U.uTime,
        uSunDisc: v3(), uMoonColor: v3(), uStars: { value: 0 }, uMoonPhase: { value: 0 }, uStarSpin: { value: 0 }, uAurora: v3(),
        uUnderwater: U.uUnderwater, uWaterFog: U.uWaterFog },
    });
    this.sky = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), this.skyMat);
    this.sky.frustumCulled = false; this.sky.renderOrder = -10;
    this.scene.add(this.sky);

    const cloudOpts: THREE.ShaderMaterialParameters = {
      vertexShader: S.CLOUD_VERT, fragmentShader: S.CLOUD_FRAG, side: THREE.BackSide, transparent: true, depthWrite: false,
      uniforms: { uZenith: U.uZenith, uHorizon: U.uHorizon, uSunDir: U.uSunDir, uGlowColor: U.uGlowColor, uTime: U.uTime, uFogEnd: U.uFogEnd, uLightDir: U.uLightDir,
        uCloudLit: U.uCloudLit, uCloudDark: U.uCloudDark, uCloudMap: U.uCloudMap, uCloud: U.uCloud, uCover: U.uCover },
    };
    this.cloudMat = new THREE.ShaderMaterial(cloudOpts);
    // the same shader testing depth at the cloud itself, for when the camera is near the layer (see update)
    this.cloudMatDepth = new THREE.ShaderMaterial({ ...cloudOpts, defines: { FRAG_DEPTH: 1 } });
    // the inside of a box around the layer: one fragment per view ray, which the shader marches through the cloud cells.
    // 1900 wide keeps the far corners inside the camera's far plane; clouds have faded out long before that
    this.clouds = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.cloudMat);
    this.clouds.scale.set(1900, CLOUD_H, 1900); this.clouds.frustumCulled = false; this.clouds.renderOrder = 10;
    this.scene.add(this.clouds);
    this.bossVfx.group.renderOrder = 8;
    this.scene.add(this.bossVfx.group);

    const fs = (frag: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: S.FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    this.mBright = fs(S.BRIGHT_FRAG, { tSrc: { value: null }, uThreshold: { value: 1.0 } });
    this.mDown = fs(S.DOWN_FRAG, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.mUp = fs(S.UP_FRAG, { tSrc: { value: null }, tAdd: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.mFinal = fs(S.FINAL_FRAG, { tScene: { value: null }, tBloom: { value: this.black }, uBloom: { value: 0 }, uExposure: { value: 1 }, uVignette: { value: 0.35 }, uTonemap: { value: 1 }, uSat: { value: 1.1 }, uTint: v3(1, 1, 1), uFlash: { value: 0 }, uFlashColor: v3(1.0, 0.15, 0.1), uUnder: { value: 0 }, uLetterbox: { value: 0 }, uTime: U.uTime, uCineBar: { value: 0 }, uChroma: { value: 0 }, uCineVig: { value: 0 } });
    // with FXAA on, the same pass writes luma into alpha of an 8-bit target and the FXAA pass draws to the screen
    this.mFinalLuma = fs(S.FINAL_FRAG, this.mFinal.uniforms); this.mFinalLuma.defines = { LUMA_OUT: 1 };
    this.mFxaa = fs(S.FXAA_FRAG, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mFinal);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);

    this.makeShadowTarget();
    this.resize();
  }

  private makeShadowTarget(): void {
    if (this.shadowRt) { this.shadowRt.depthTexture?.dispose(); this.shadowRt.dispose(); }
    const size = this.settings.shadows ? this.settings.shadowSize : 16;
    const dt = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    dt.compareFunction = THREE.LessEqualCompare; dt.minFilter = THREE.LinearFilter; dt.magFilter = THREE.LinearFilter;
    this.shadowRt = new THREE.WebGLRenderTarget(size, size, { depthTexture: dt, depthBuffer: true, generateMipmaps: false });
    U.uShadowMap.value = dt; U.uShadowTexel.value = 1 / size; U.uShadowBias.value = 144 / size;   // world size of one shadow texel
    this.shadowDirty = true;
    // touch the target once so the depth texture exists (with its compare mode) before any material samples it
    this.renderer.setRenderTarget(this.shadowRt); this.renderer.clear(); this.renderer.setRenderTarget(null);
  }

  applySettings(s: GfxSettings): void {
    const remake = s.shadows !== this.settings.shadows || s.shadowSize !== this.settings.shadowSize || s.msaa !== this.settings.msaa || s.scale !== this.settings.scale || s.fxaa !== this.settings.fxaa || s.autoScale !== this.settings.autoScale;
    this.settings = { ...s };
    U.uSway.value = s.sway ? 1 : 0;
    this.clouds.visible = s.clouds;
    this.mFinal.uniforms.uTonemap.value = s.tonemap ? 1 : 0;
    this.mFinal.uniforms.uVignette.value = s.vignette ? 0.35 : 0;
    if (!s.adapt) this.exposure = 1;
    const an = Math.min(Math.max(1, s.aniso), this.renderer.capabilities.getMaxAnisotropy()), ft = this.atlas.filtered;
    if (ft.anisotropy !== an) { ft.anisotropy = an; ft.needsUpdate = true; }
    if (remake) { this.makeShadowTarget(); this.resize(); }
  }

  /** Effective resolution scale (the setting times the adaptive factor). */
  get renderScale(): number { return this.settings.scale * this.dyn; }

  /** Lower the internal resolution when frames are slow and doing so measurably helps, and try a step back up after a
   *  calm stretch. Under vsync there is no way to see headroom, so a step up is a trial: it is undone if frames turn
   *  slow again, and each failure doubles the wait before the next one. Call once per frame that had no chunk uploads. */
  tune(dtMs: number, cpuMs: number): void {
    if (!this.settings.autoScale || dtMs > 100 || cpuMs > 10) return;   // CPU-bound frames are not fixed by fewer pixels
    this.ema += (dtMs - this.ema) * 0.05;
    this.sinceUp++;
    if (this.probe > 0) {
      if (--this.probe > 0) return;
      if (this.probeUp) {
        this.probeUp = false;
        // the extra pixels cost frames: go back down and wait longer before the next try
        if (this.ema > 18.5) { this.dyn = this.dynPrev; this.upWait = Math.min(this.upWait * 2, 14400); this.resize(true); }
        else { this.sinceUp = 0; this.tuneOff = false; }   // the scene has changed, so stepping down may help again later
      }
      // no real gain: the frame rate is capped (vsync, battery saver) or the scene is not fill-bound, so undo and stop trying
      else if (this.ema > this.before - 2) { this.dyn = this.dynPrev; this.tuneOff = true; this.resize(true); }
      return;
    }
    if (this.dyn < 1) {
      this.calm = this.ema < 17.5 ? this.calm + 1 : 0;
      if (this.calm >= this.upWait) {
        this.dynPrev = this.dyn; this.dyn = Math.min(1, Math.round((this.dyn + 0.15) * 100) / 100);
        this.calm = 0; this.slow = 0; this.probe = 120; this.probeUp = true; this.resize(true);
        return;
      }
    }
    if (this.tuneOff) return;
    this.slow = this.ema > 19.5 ? this.slow + 1 : 0;
    if (this.slow >= 90 && this.dyn > 0.6) {
      // a fresh slow stretch gets the short wait; one that follows a step up within a minute is the scene hovering at
      // the limit, so wait longer each time instead of flipping the resolution back and forth
      this.upWait = this.sinceUp < 3600 ? Math.min(this.upWait * 2, 14400) : 600;
      this.before = this.ema; this.dynPrev = this.dyn; this.dyn -= 0.15; this.slow = 0; this.calm = 0; this.probe = 120; this.resize(true);
    }
  }

  /** Light and biome water colour at the eye: drives eye adaptation and the colour of the murk under water. */
  setEye(dt: number, light: number, water: number): void {
    const s = (light >> 4) / 15, b = (light & 15) / 15;
    const lum = Math.max(s * s * (0.25 + 0.75 * this.dayAmt), b * b * 0.6, this.dim >= 0 && !DIMS[this.dim].hasSky ? 0.2 : 0);
    const target = this.settings.adapt ? 1 + 0.8 * (1 - smoothstep(0.03, 0.45, lum)) : 1;
    // quick to close down in bright light, slow to open up in the dark
    this.exposure += (target - this.exposure) * (1 - Math.exp(-dt * (target < this.exposure ? 2.5 : 0.7)));
    this.eyeSky += (s - this.eyeSky) * Math.min(1, dt * 3);
    // biome water colour relative to plain blue water (0x3a84dc), so ordinary water keeps the stock murk colour
    const k = Math.min(1, dt * 0.8), wt = this.waterTint;
    wt.x += (clamp((water >> 16) / 0x3a, 0.4, 1.6) - wt.x) * k; wt.y += (clamp(((water >> 8) & 255) / 0x84, 0.4, 1.6) - wt.y) * k; wt.z += (clamp((water & 255) / 0xdc, 0.4, 1.6) - wt.z) * k;
  }

  resize(keepTune = false): void {
    if (!keepTune) { this.dyn = 1; this.tuneOff = false; this.probe = 0; this.slow = 0; this.ema = 16.7; this.calm = 0; this.upWait = 600; this.probeUp = false; this.sinceUp = 1e9; }
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * this.settings.scale * this.dyn;
    const cw = this.canvas.clientWidth || window.innerWidth, ch = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(Math.max(2, Math.round(cw * dpr)), Math.max(2, Math.round(ch * dpr)), false);
    this.w = Math.max(2, Math.round(cw * dpr)); this.h = Math.max(2, Math.round(ch * dpr));
    this.camera.aspect = cw / ch; this.camera.updateProjectionMatrix();
    this.handCamera.aspect = cw / ch; this.handCamera.updateProjectionMatrix();
    this.rt?.dispose();
    this.rt = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, depthBuffer: true, samples: this.settings.msaa ? 4 : 0, generateMipmaps: false });
    this.ldr?.dispose();
    this.ldr = this.settings.fxaa ? new THREE.WebGLRenderTarget(this.w, this.h, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }) : null;
    this.mFxaa.uniforms.uTexel.value.set(1 / this.w, 1 / this.h);
    for (const t of this.mips) t.dispose();
    for (const t of this.ups) t.dispose();
    this.mips = []; this.ups = [];
    let w = this.w >> 1, h = this.h >> 1;
    for (let i = 0; i < 5; i++) {
      const o = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
      this.mips.push(new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), o));
      if (i < 4) this.ups.push(new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), o));
      w >>= 1; h >>= 1;
    }
  }

  /** Drive dynamic boss atmosphere takeover (null eases smoothly back to the realm's natural sky). */
  setBossAtmo(key: string | null, rage: number): void {
    const valid = key && key in BOSS_ATMO ? key : null;
    if (valid) this.activeBossKey = valid;
    this.bossKey = valid;
    this.bossTargetRage = valid ? clamp(rage, 0, 1) : 0;
  }

  /** Trigger a transient screen flash and radial chromatic shockwave (additive with CutsceneDirector). */
  pulseEffect(flash: number, chroma = 0): void {
    if (flash > 0) this.bossFlash = Math.min(1, Math.max(this.bossFlash, flash));
    if (chroma > 0) this.bossChroma = Math.min(1.2, Math.max(this.bossChroma, chroma));
  }

  /** Update sky, light and fog uniforms for the frame. */
  update(time: number, env: Env, camPos: THREE.Vector3): void {
    U.uTime.value = time;
    const atmoDt = this.lastAtmoTime < 0 ? 0 : clamp(time - this.lastAtmoTime, 0, 0.1);
    this.lastAtmoTime = time;
    const dim = DIMS[env.dim];
    if (env.dim !== this.dim) {
      this.dim = env.dim; this.exposure = 1; this.shadowDirty = true;
      this.bossBlend = 0; this.bossRage = 0; this.bossFlash = 0; this.bossChroma = 0; this.stormFlash = 0;
      this.activeBossKey = this.bossKey;
    }
    const t = dim.fixedTime ?? env.time;
    const a = t * Math.PI * 2;
    const sun = this.tmp.set(Math.cos(a), Math.sin(a), 0.32).normalize();
    U.uSunDir.value.copy(sun);
    const elev = sun.y;
    this.sunElev = elev;
    const day = smoothstep(-0.1, 0.22, elev);
    const dusk = Math.exp(-Math.pow(elev / 0.22, 2)) * smoothstep(-0.3, -0.05, elev);
    this.dayAmt = day;

    const Z = U.uZenith.value, H = U.uHorizon.value, G = U.uGlowColor.value, SL = U.uSkyLight.value, LC = U.uLightColor.value;
    Z.set(lerp(0.0025, 0.055, day), lerp(0.004, 0.19, day), lerp(0.014, 0.66, day));
    H.set(lerp(0.01, 0.34, day), lerp(0.016, 0.54, day), lerp(0.036, 0.84, day));
    Z.lerp(this.tmpV(0.09, 0.08, 0.26), dusk * 0.6);
    H.lerp(this.tmpV(1.0, 0.36, 0.1), dusk * 0.85);
    G.set(1.0, lerp(0.86, 0.42, dusk), lerp(0.62, 0.12, dusk)).multiplyScalar(smoothstep(-0.16, 0.06, elev) * (0.7 + dusk * 0.9));
    SL.set(lerp(0.016, 0.3, day), lerp(0.024, 0.38, day), lerp(0.05, 0.52, day));
    SL.lerp(this.tmpV(0.3, 0.2, 0.22), dusk * 0.5);

    // both lights are exactly zero at the moment the light direction flips between sun and moon
    const sunAmt = smoothstep(0, 0.16, elev), moonAmt = smoothstep(0, 0.16, -elev);
    if (elev >= 0) {
      this.lightDir.copy(sun);
      LC.set(1.0, lerp(0.5, 0.94, smoothstep(0, 0.45, elev)), lerp(0.2, 0.82, smoothstep(0, 0.45, elev))).multiplyScalar(1.02 * sunAmt);
    } else {
      this.lightDir.copy(sun).negate();
      LC.set(0.07, 0.1, 0.19).multiplyScalar(moonAmt);
    }
    const su = this.skyMat.uniforms;
    su.uSunDisc.value.set(1.0, lerp(0.55, 0.92, smoothstep(0, 0.4, elev)), lerp(0.25, 0.7, smoothstep(0, 0.4, elev))).multiplyScalar(9 * smoothstep(-0.12, 0.0, elev));
    const mt = env.moonTint;
    su.uMoonColor.value.set(mt ? mt[0] : 0.75, mt ? mt[1] : 0.82, mt ? mt[2] : 1.0).multiplyScalar(1.4 * smoothstep(0.05, -0.1, elev));
    su.uMoonPhase.value = env.moonPhase;
    su.uStars.value = Math.max(dim.stars, 1 - smoothstep(-0.25, 0.05, elev));
    su.uStarSpin.value = -a;   // the shader rotates the view direction, so the field itself turns by +a with the sun and moon
    su.uAurora.value.set(dim.aurora[0], dim.aurora[1], dim.aurora[2]);
    if (mt) { H.lerp(this.tmpV(mt[0] * 0.05, mt[1] * 0.05, mt[2] * 0.05), 0.6 * (1 - day)); SL.lerp(this.tmpV(mt[0] * 0.07, mt[1] * 0.07, mt[2] * 0.07), 0.7 * (1 - day)); }

    if (dim.zenith) Z.set(dim.zenith[0], dim.zenith[1], dim.zenith[2]);
    if (dim.horizon) H.set(dim.horizon[0], dim.horizon[1], dim.horizon[2]);
    if (dim.skyLight) SL.set(dim.skyLight[0], dim.skyLight[1], dim.skyLight[2]);
    if (!dim.hasSky) { LC.set(0, 0, 0); G.set(0, 0, 0); su.uSunDisc.value.set(0, 0, 0); su.uMoonColor.value.set(0, 0, 0); su.uStars.value = 0; }
    H.x *= env.fogTint[0]; H.y *= env.fogTint[1]; H.z *= env.fogTint[2];
    if (env.darkness > 0) { const k = 1 - env.darkness * 0.6; Z.multiplyScalar(k); H.multiplyScalar(k); SL.multiplyScalar(k); LC.multiplyScalar(k); }
    U.uLightDir.value.copy(this.lightDir);
    this.handLightDir.copy(this.lightDir).applyQuaternion(this.tmpQ.copy(this.camera.quaternion).invert());
    U.uAmbient.value.set(dim.ambient[0], dim.ambient[1], dim.ambient[2]);

    const far = this.settings.renderDist * 16 * dim.fogScale;
    U.uFogStart.value = far * 0.74; U.uFogEnd.value = far * 0.97;
    U.uFogDensity.value = (0.36 + env.haze * 0.8 + env.cave * 1.2) / far;
    // mist pools below its base height, thickens around dawn (less so at dusk) and in hazy biomes, and stays out of caves
    const dawn = Math.exp(-Math.pow((elev - 0.05) / 0.16, 2)) * (Math.cos(a) < 0 ? 0.35 : 1);
    U.uMist.value.set((dim.mist[0] + (dim.fixedTime === null ? 0.0055 * dawn : 0) + 0.004 * env.haze) * (1 - env.cave), dim.mist[1]);
    U.uCave.value = env.cave;
    U.uUnderwater.value = env.underwater ? 1 : 0;
    U.uWaterFog.value.set(0.012, 0.06, 0.13).multiply(this.waterTint).multiplyScalar(dim.hasSky ? (0.25 + day * 0.75) * (0.3 + 0.7 * this.eyeSky) : 0.3);
    const g = dim.grade, fu = this.mFinal.uniforms;
    fu.uTint.value.set(g.tint[0] * (env.underwater ? 0.7 : 1), g.tint[1] * (env.underwater ? 0.88 : 1), g.tint[2]);
    fu.uSat.value = g.sat * (dim.fixedTime === null ? lerp(0.84, 1, day) : 1);   // nights are a little less saturated
    fu.uUnder.value = env.underwater ? 1 : 0;
    this.bloomAmt = g.bloom;

    U.uCloudLit.value.set(lerp(0.035, 1.0, day), lerp(0.045, 0.98, day), lerp(0.08, 0.96, day)).lerp(this.tmpV(1.0, 0.55, 0.3), dusk * 0.7);
    U.uCloudDark.value.set(lerp(0.01, 0.4, day), lerp(0.014, 0.47, day), lerp(0.03, 0.62, day)).lerp(this.tmpV(0.42, 0.2, 0.24), dusk * 0.45);
    const cl = this.settings.clouds && dim.clouds;
    this.clouds.visible = cl && !env.underwater;   // the layer has no water fog of its own
    this.clouds.position.set(camPos.x, dim.cloudY + CLOUD_H / 2, camPos.z);
    // Far from the layer a view ray crosses it steeply, so the far side of the box is close enough to the cloud to
    // stand in for its depth. Near it the ray runs a long way inside, past peaks and builds, and the cloud has to be
    // tested at its own depth; that turns off early depth rejection, so it is not used everywhere
    this.clouds.material = Math.abs(camPos.y - (dim.cloudY + CLOUD_H / 2)) < 40 ? this.cloudMatDepth : this.cloudMat;
    U.uCloud.value.set(dim.cloudY, CLOUD_H, cl && dim.hasSky ? 0.5 * smoothstep(0, 0.08, Math.abs(elev)) : 0, cl ? 1 : 0);
    U.uCover.value = 0.57 - 0.07 * Math.min(1, env.haze);   // hazy biomes sit under heavier skies
    // shadows reach full strength before direct light is worth a tenth, so a low sun never shines through hills
    U.uShadowOn.value = this.settings.shadows && dim.hasSky ? smoothstep(0, 0.04, Math.abs(elev)) : 0;

    // Boss atmosphere & transient impact post-FX (completely bypassed when no boss is active and blend is 0)
    if (this.bossFlash > 0) this.bossFlash = Math.max(0, this.bossFlash - atmoDt * 2.4);
    if (this.bossChroma > 0) this.bossChroma = Math.max(0, this.bossChroma - atmoDt * 1.8);
    if (this.bossKey) {
      this.bossBlend = Math.min(1, this.bossBlend + atmoDt / 1.5);
    } else if (this.bossBlend > 0) {
      this.bossBlend = Math.max(0, this.bossBlend - atmoDt / 1.5);
      if (this.bossBlend === 0) this.activeBossKey = null;
    }
    this.bossRage += (this.bossTargetRage - this.bossRage) * Math.min(1, atmoDt * 2.5);
    this.bossBloom = 0;
    this.bossVig = 0;

    if (this.bossBlend > 0 && this.activeBossKey) {
      const atmo = BOSS_ATMO[this.activeBossKey];
      const w = this.bossBlend * (0.48 + 0.52 * this.bossRage);
      Z.lerp(this.tmpV(atmo.zenith[0], atmo.zenith[1], atmo.zenith[2]), w);
      H.lerp(this.tmpV(atmo.horizon[0], atmo.horizon[1], atmo.horizon[2]), w);
      SL.lerp(this.tmpV(atmo.skyLight[0], atmo.skyLight[1], atmo.skyLight[2]), w);
      U.uCloudLit.value.lerp(this.tmpV(atmo.cloudLit[0], atmo.cloudLit[1], atmo.cloudLit[2]), w);
      U.uCloudDark.value.lerp(this.tmpV(atmo.cloudDark[0], atmo.cloudDark[1], atmo.cloudDark[2]), w);
      U.uCover.value = lerp(U.uCover.value, atmo.cover, w);
      U.uFogDensity.value *= lerp(1, atmo.fogMult, w);
      su.uStars.value = Math.max(su.uStars.value, atmo.starsMin * w);
      if (!dim.hasSky) {
        U.uAmbient.value.lerp(this.tmpV(atmo.skyLight[0] * 0.22, atmo.skyLight[1] * 0.22, atmo.skyLight[2] * 0.22), w);
      }

      if (atmo.prismatic) {
        // Ratan: sweeping rainbow prismatic aurora cycling cyan, magenta, and solar gold
        const ph = time * 0.85;
        const ar = 0.72 + 0.68 * Math.sin(ph);
        const ag = 0.68 + 0.65 * Math.sin(ph + 2.094);
        const ab = 0.78 + 0.68 * Math.sin(ph + 4.188);
        su.uAurora.value.lerp(this.tmpV(ar, ag, ab), w);
      } else if (atmo.iridescent) {
        // Marici: luminous cyan-rose-gold stained-glass cathedral aurora cycling iridescent rainbow hues
        const ph = time * 0.75;
        const ar = 0.84 + 0.64 * Math.sin(ph + 0.45);
        const ag = 0.78 + 0.58 * Math.sin(ph + 2.35);
        const ab = 0.98 + 0.56 * Math.sin(ph + 4.25);
        su.uAurora.value.lerp(this.tmpV(ar, ag, ab), w);
        H.lerp(this.tmpV(lerp(0.42, 0.76, 0.5 + 0.5 * Math.sin(ph)), lerp(0.56, 0.68, 0.5 + 0.5 * Math.sin(ph + 2.1)), lerp(0.92, 0.74, 0.5 + 0.5 * Math.sin(ph + 4.2))), w * 0.42);
      } else if (atmo.eclipse) {
        // Kalaratri: pulsing blood-crimson & dark-violet cosmic void-eclipse aurora rifts
        const ep = 0.5 + 0.5 * Math.sin(time * 2.05);
        H.lerp(this.tmpV(lerp(0.24, 0.46, ep), lerp(0.015, 0.032, ep), lerp(0.22, 0.09, ep)), w * 0.65);
        su.uAurora.value.lerp(this.tmpV(lerp(0.92, 1.58, ep), lerp(0.06, 0.16, ep), lerp(0.88, 0.34, ep)), w);
      } else if (atmo.supernova) {
        // Suryant: blazing golden-white supernova aurora surging with solar corona waves
        const sp = 0.92 + 0.24 * Math.sin(time * 2.4);
        su.uAurora.value.lerp(this.tmpV(atmo.aurora[0] * sp, atmo.aurora[1] * sp, atmo.aurora[2] * sp), w);
      } else if (atmo.spores) {
        // Guhamat: pulsing bioluminescent teal-magenta horizon & spore aurora
        const sp = 0.5 + 0.5 * Math.sin(time * 1.6);
        H.lerp(this.tmpV(lerp(0.14, 0.34, sp), lerp(0.36, 0.14, sp), lerp(0.36, 0.42, sp)), w * 0.65);
        su.uAurora.value.lerp(this.tmpV(lerp(0.24, 0.96, sp), lerp(1.05, 0.34, sp), lerp(0.84, 0.98, sp)), w);
      } else {
        su.uAurora.value.lerp(this.tmpV(atmo.aurora[0], atmo.aurora[1], atmo.aurora[2]), w);
      }

      if (atmo.moonTint) {
        // Kuranga: blazing pale blood-violet lunar eclipse moon
        su.uMoonColor.value.lerp(this.tmpV(atmo.moonTint[0], atmo.moonTint[1], atmo.moonTint[2]), w);
      }

      if (atmo.storm) {
        // Jimut: roaring dark thunderheads with periodic sky lightning flashes
        this.stormBoltT -= atmoDt;
        if (this.stormBoltT <= 0) {
          this.stormBoltT = (1.5 + Math.random() * 2.5) * (1 - 0.42 * this.bossRage);
          this.stormFlash = 0.75 + Math.random() * 0.45;
        }
        if (this.stormFlash > 0) {
          this.stormFlash = Math.max(0, this.stormFlash - atmoDt * 5.0);
          const lf = this.stormFlash * w;
          Z.addScaledVector(this.tmpV(0.55, 0.78, 1.25), lf * 0.65);
          H.addScaledVector(this.tmpV(0.65, 0.85, 1.35), lf * 0.55);
          U.uCloudLit.value.addScaledVector(this.tmpV(0.85, 1.05, 1.55), lf);
          U.uCloudDark.value.addScaledVector(this.tmpV(0.38, 0.52, 0.85), lf * 0.85);
          SL.addScaledVector(this.tmpV(0.55, 0.72, 1.15), lf * 0.45);
          LC.addScaledVector(this.tmpV(0.65, 0.85, 1.3), lf * 0.55);
        }
      } else {
        this.stormFlash = 0;
      }

      fu.uTint.value.lerp(this.tmpV(fu.uTint.value.x * atmo.tint[0], fu.uTint.value.y * atmo.tint[1], fu.uTint.value.z * atmo.tint[2]), w);
      this.bossBloom = atmo.bloomAdd * w;
      this.bossVig = atmo.vigAdd * w;
    } else {
      this.stormFlash = 0;
      this.stormBoltT = 0;
    }
  }
  /** Trigger a screen flash with an optional thematic RGB hex color (defaults to crimson hurt-flash red). */
  setFlash(amount: number, colorHex?: number): void {
    if (amount <= 0) return;
    this.flash = Math.max(this.flash, amount);
    if (colorHex !== undefined) {
      this.flashColor.set(
        ((colorHex >> 16) & 255) / 255,
        ((colorHex >> 8) & 255) / 255,
        (colorHex & 255) / 255,
      );
    } else {
      this.flashColor.set(1.0, 0.15, 0.1);
    }
  }

  /** Blend a real-time Domain-Shift atmosphere (e.g. Sundered Moon dimension) smoothly over the world sky & post chain. */
  applyDomainOverride(d: { intensity: number; letterbox: number; flash: number; flashColor?: [number, number, number]; bloomBoost: number; zenith: [number, number, number]; horizon: [number, number, number]; skyLight: [number, number, number]; lightColor: [number, number, number]; aurora: [number, number, number]; tint: [number, number, number]; vignetteBoost: number }): void {
    this.letterbox = d.letterbox;
    if (d.flash > 0) {
      this.flash = Math.max(this.flash, d.flash);
      if (d.flashColor) this.flashColor.set(d.flashColor[0], d.flashColor[1], d.flashColor[2]);
    }
    const k = clamp(d.intensity, 0, 1);
    if (k <= 0.001) return;
    U.uZenith.value.lerp(this.tmpV(d.zenith[0], d.zenith[1], d.zenith[2]), k);
    U.uHorizon.value.lerp(this.tmpV(d.horizon[0], d.horizon[1], d.horizon[2]), k);
    U.uSkyLight.value.lerp(this.tmpV(d.skyLight[0], d.skyLight[1], d.skyLight[2]), k);
    U.uLightColor.value.lerp(this.tmpV(d.lightColor[0], d.lightColor[1], d.lightColor[2]), k);
    const su = this.skyMat.uniforms;
    su.uAurora.value.lerp(this.tmpV(d.aurora[0], d.aurora[1], d.aurora[2]), k);
    su.uStars.value = Math.max(su.uStars.value as number, k);
    su.uSunDisc.value.multiplyScalar(1 - k);
    su.uMoonColor.value.multiplyScalar(1 - k);
    this.clouds.visible = this.clouds.visible && k < 0.72;
    this.bloomAmt += d.bloomBoost * k;
    const fu = this.mFinal.uniforms;
    fu.uTint.value.lerp(this.tmpV(d.tint[0], d.tint[1], d.tint[2]), k * 0.7);
    const baseVig = this.settings.vignette ? 0.35 : 0;
    fu.uVignette.value = baseVig + d.vignetteBoost * k;
  }
  private tv = new THREE.Vector3();
  private tmpV(x: number, y: number, z: number): THREE.Vector3 { return this.tv.set(x, y, z); }

  private renderShadows(): void {
    const casters = this.shadowCasters;
    if (!casters || U.uShadowOn.value <= 0) return;
    // the sun crawls and the map is texel-snapped, so every other frame is enough unless a chunk mesh changed or
    // there are boxes to draw: those move every frame, and a stale map would leave their shadows a frame behind.
    // The matrix is only written below, so matrix and depth map always stay a matched pair
    if ((this.shadowFrame++ & 1) && !this.shadowDirty && !(this.boxCaster && this.boxCaster.count > 0)) return;
    this.shadowDirty = false;
    const cam = this.shadowCam, c = this.camera.position, size = this.shadowRt.width, span = 144;
    // snap the light frustum to shadow texels so edges do not crawl as the player moves
    cam.position.copy(this.lightDir); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0);
    // centre the map ahead of the camera; the un-normalised flat view direction shrinks the shift when looking up or down
    const f = this.camera.getWorldDirection(this.tmp2);
    const q = cam.quaternion, qi = this.tmpQ.copy(q).invert(), p = this.tmp.set(c.x + f.x * span * 0.3, c.y, c.z + f.z * span * 0.3).applyQuaternion(qi), tex = span / size;
    p.x = Math.round(p.x / tex) * tex; p.y = Math.round(p.y / tex) * tex;
    p.applyQuaternion(q);
    cam.position.copy(p).addScaledVector(this.lightDir, 210);
    cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    U.uShadowMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);

    const kids = casters.children as THREE.Mesh[];
    for (let i = 0; i < kids.length; i++) {
      const m = kids[i], o = m.renderOrder;
      if (o === 2) m.visible = false; else m.material = o === 1 ? this.depthCut : this.depthMat;
    }
    const r = this.renderer;
    r.setRenderTarget(this.shadowRt); r.clear();
    r.render(casters, cam);
    if (this.boxCaster) this.boxCaster.renderDepth(r, cam);
    for (let i = 0; i < kids.length; i++) { const m = kids[i]; m.visible = true; m.material = this.materials[m.renderOrder]; }
  }

  private pass(mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null): void {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCam);
  }

  render(drawHand: boolean): void {
    const r = this.renderer;
    r.info.reset();
    U.uEmGain.value = 1 / this.exposure;
    this.sky.position.copy(this.camera.position);
    this.renderShadows();
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(this.scene, this.camera);
    if (drawHand) { r.clearDepth(); r.render(this.handScene, this.handCamera); }

    const f = this.mFinal.uniforms;
    if (this.settings.bloom) {
      this.mBright.uniforms.tSrc.value = this.rt.texture;
      this.pass(this.mBright, this.mips[0]);
      for (let i = 1; i < 5; i++) {
        this.mDown.uniforms.tSrc.value = this.mips[i - 1].texture;
        this.mDown.uniforms.uTexel.value.set(1 / this.mips[i - 1].width, 1 / this.mips[i - 1].height);
        this.pass(this.mDown, this.mips[i]);
      }
      let src = this.mips[4];
      for (let i = 3; i >= 0; i--) {
        this.mUp.uniforms.tSrc.value = src.texture; this.mUp.uniforms.tAdd.value = this.mips[i].texture;
        this.mUp.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
        this.pass(this.mUp, this.ups[i]);
        src = this.ups[i];
      }
      f.tBloom.value = this.ups[0].texture; f.uBloom.value = Math.min(0.82, this.bloomAmt + this.cineBloom * 0.24 + this.bossBloom * 0.62 + this.bossFlash * 0.14);
    } else { f.tBloom.value = this.black; f.uBloom.value = 0; }
    if (this.flash <= 0.001) this.flashColor.set(1.0, 0.15, 0.1);
    f.tScene.value = this.rt.texture; f.uFlash.value = clamp(this.flash + this.bossFlash, 0, 1); (f.uFlashColor.value as THREE.Vector3).copy(this.flashColor); f.uExposure.value = this.exposure; f.uLetterbox.value = this.letterbox;
    f.uCineBar.value = this.cineBar; f.uChroma.value = this.cineChroma + this.bossChroma; f.uCineVig.value = this.cineVig + this.bossVig;
    if (this.ldr) {
      this.pass(this.mFinalLuma, this.ldr);
      this.mFxaa.uniforms.tSrc.value = this.ldr.texture;
      this.pass(this.mFxaa, null);
    } else this.pass(this.mFinal, null);
  }
}
