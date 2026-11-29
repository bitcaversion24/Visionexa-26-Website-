import * as THREE from 'three';

let cachedSoftwareGl: boolean | null = null;

export function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined' || detectIOSDevice()) {
    cachedSoftwareGl = false;
    return false;
  }

  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      probeCanvas.getContext('webgl2') ||
      probeCanvas.getContext('webgl') ||
      probeCanvas.getContext('experimental-webgl');

    if (!gl || !('getParameter' in gl)) {
      cachedSoftwareGl = true;
      return true;
    }

    const webgl = gl as WebGLRenderingContext;
    const ext = webgl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : webgl.RENDERER;
    const gpu = String(webgl.getParameter(param) || '');
    webgl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    cachedSoftwareGl = false;
  }

  return cachedSoftwareGl;
}

export function detectIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  // iPadOS 13+ reports MacIntel with touch points
  return navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1;
}

export function isCoarseViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    Math.min(window.innerWidth, window.innerHeight) < 768
  );
}

export function disposeWebGLRenderer(
  renderer: THREE.WebGLRenderer,
  container?: HTMLElement | null
): void {
  const dom = renderer.domElement;
  try {
    const gl = renderer.getContext();
    renderer.dispose();
    if (typeof renderer.forceContextLoss === 'function') {
      renderer.forceContextLoss();
    } else {
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    try {
      renderer.dispose();
    } catch {
      // Ignore cleanup errors if context was already lost
    }
  }

  if (container && dom.parentNode === container) {
    container.removeChild(dom);
  } else if (dom.parentNode) {
    dom.parentNode.removeChild(dom);
  }
}
