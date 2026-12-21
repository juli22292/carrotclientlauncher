import React, { useEffect, useRef } from 'react';
import { SkinViewer as Viewer, IdleAnimation, WalkingAnimation, WaveAnimation } from 'skinview3d';
import { defaultSkin } from '../lib/default-skin.js';

const animations = { idle: () => new IdleAnimation(), walk: () => new WalkingAnimation(), wave: () => new WaveAnimation() };

// 3D player preview. Skin and cape come in as data URLs; without a skin the launcher's own default is shown.
export default function SkinViewer({ skin, slim = false, cape = null, width = 260, height = 360, animation = 'idle', rotate = false, className = '' }) {
  const canvas = useRef(null), viewer = useRef(null);
  useEffect(() => {
    let instance;
    try {
      instance = new Viewer({ canvas: canvas.current, width, height, zoom: 0.82, fov: 45 });
    } catch { return undefined; } // no WebGL: keep the empty canvas
    instance.controls.enableZoom = false;
    instance.controls.enablePan = false;
    instance.playerWrapper.rotation.y = -0.5;
    viewer.current = instance;
    return () => { instance.dispose(); viewer.current = null; };
  }, []);
  useEffect(() => { viewer.current?.setSize(width, height); }, [width, height]);
  useEffect(() => {
    const instance = viewer.current;
    if (!instance) return;
    Promise.resolve(instance.loadSkin(skin || defaultSkin(), { model: slim ? 'slim' : 'default' })).catch(() => instance.loadSkin(defaultSkin()));
  }, [skin, slim]);
  useEffect(() => {
    const instance = viewer.current;
    if (!instance) return;
    if (cape) Promise.resolve(instance.loadCape(cape)).catch(() => instance.loadCape(null));
    else instance.loadCape(null);
  }, [cape]);
  useEffect(() => {
    const instance = viewer.current;
    if (!instance) return;
    instance.animation = (animations[animation] || animations.idle)();
    instance.autoRotate = rotate;
    instance.autoRotateSpeed = 0.6;
  }, [animation, rotate]);
  return <canvas ref={canvas} className={`skin-viewer ${className}`} width={width} height={height} />;
}
