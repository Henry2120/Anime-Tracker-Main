import React, { useEffect } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { BedroomAtmosphereProfile } from './bedroomAtmosphere';

interface BedroomLightingProps {
  atmosphere: BedroomAtmosphereProfile;
  isSoftwareGl: boolean;
}

export const BedroomLighting: React.FC<BedroomLightingProps> = ({
  atmosphere,
  isSoftwareGl,
}) => {
  const { gl, scene, invalidate } = useThree();

  // Studio-grade PBR indirect environment reflections via RoomEnvironment
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();
    return () => {
      scene.environment = null;
      envTarget.dispose();
    };
  }, [gl, scene]);

  useEffect(() => {
    scene.environmentIntensity = atmosphere.isNight ? 0.30 : 0.44;
    invalidate();
  }, [scene, atmosphere.isNight, invalidate]);

  return (
    <>
      <color attach="background" args={[atmosphere.fogColor]} />
      <fog attach="fog" args={[atmosphere.fogColor, 7.5, 16.5]} />

      {/* Natural room bounce */}
      <hemisphereLight
        color={atmosphere.hemiSky}
        groundColor={atmosphere.hemiGround}
        intensity={atmosphere.hemiIntensity}
      />

      {/* Sunlight / Moonlight entering through back wall window */}
      <directionalLight
        position={[0.35, 2.45, -3.35]}
        intensity={atmosphere.windowLightIntensity}
        color={atmosphere.windowLightColor}
        castShadow={!isSoftwareGl}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={0.4}
        shadow-camera-far={9.5}
        shadow-camera-left={-3.4}
        shadow-camera-right={3.4}
        shadow-camera-top={3.2}
        shadow-camera-bottom={-1.5}
        shadow-bias={-0.0005}
      />

      {/* Warm desk lamp & cozy bedroom fill light */}
      <pointLight
        position={[-0.65, 1.48, -1.65]}
        color={atmosphere.interiorFillColor}
        intensity={atmosphere.interiorFillIntensity}
        distance={7.5}
        decay={1.8}
      />
    </>
  );
};
