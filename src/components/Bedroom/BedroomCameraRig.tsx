import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import {
  BedroomFocusTarget,
  DESKTOP_CAMERA_POSES,
  MOBILE_OVERVIEW_POSE,
} from './bedroomTypes';

interface BedroomCameraRigProps {
  focusTarget: BedroomFocusTarget;
  reducedMotion: boolean;
}

export const BedroomCameraRig: React.FC<BedroomCameraRigProps> = ({
  focusTarget,
  reducedMotion,
}) => {
  const { camera, size, gl, invalidate } = useThree();
  const initializedRef = useRef(false);
  const currentLookAtRef = useRef(new THREE.Vector3(-0.14, 0.94, -0.34));
  const pointerOffsetRef = useRef({ x: 0, y: 0 });
  const targetPointerRef = useRef({ x: 0, y: 0 });

  const isPortrait = size.width < 768 || size.width / Math.max(size.height, 1) < 0.95;

  // Resolve target pose
  const desiredPose =
    focusTarget === 'overview' && isPortrait
      ? MOBILE_OVERVIEW_POSE
      : DESKTOP_CAMERA_POSES[focusTarget];

  // Subtle pointer parallax in overview mode on desktop
  useEffect(() => {
    const dom = gl.domElement;
    const handlePointerMove = (e: PointerEvent) => {
      if (reducedMotion || focusTarget !== 'overview' || e.pointerType === 'touch') return;
      const rect = dom.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      targetPointerRef.current.x = THREE.MathUtils.clamp(nx, -1, 1);
      targetPointerRef.current.y = THREE.MathUtils.clamp(ny, -1, 1);
      invalidate();
    };
    const handlePointerLeave = () => {
      targetPointerRef.current.x = 0;
      targetPointerRef.current.y = 0;
      invalidate();
    };
    dom.addEventListener('pointermove', handlePointerMove, { passive: true });
    dom.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    return () => {
      dom.removeEventListener('pointermove', handlePointerMove);
      dom.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [gl.domElement, focusTarget, reducedMotion, invalidate]);

  // Wake frameloop whenever target changes
  useEffect(() => {
    if (focusTarget !== 'overview') {
      targetPointerRef.current.x = 0;
      targetPointerRef.current.y = 0;
    }
    invalidate();
  }, [focusTarget, isPortrait, invalidate]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.12);
    const persp = camera as THREE.PerspectiveCamera;

    const parallaxX =
      focusTarget === 'overview' && !reducedMotion && !isPortrait
        ? pointerOffsetRef.current.x * 0.09
        : 0;
    const parallaxY =
      focusTarget === 'overview' && !reducedMotion && !isPortrait
        ? -pointerOffsetRef.current.y * 0.05
        : 0;

    const goalPosX = desiredPose.position[0] + parallaxX;
    const goalPosY = desiredPose.position[1] + parallaxY;
    const goalPosZ = desiredPose.position[2];

    const goalTargetX = desiredPose.target[0];
    const goalTargetY = desiredPose.target[1];
    const goalTargetZ = desiredPose.target[2];

    if (!initializedRef.current || reducedMotion) {
      camera.position.set(goalPosX, goalPosY, goalPosZ);
      currentLookAtRef.current.set(goalTargetX, goalTargetY, goalTargetZ);
      if (persp.isPerspectiveCamera && Math.abs(persp.fov - desiredPose.fov) > 0.05) {
        persp.fov = desiredPose.fov;
        persp.updateProjectionMatrix();
      }
      camera.lookAt(currentLookAtRef.current);
      initializedRef.current = true;
      return;
    }

    const dampFactor = 7.8;
    pointerOffsetRef.current.x = THREE.MathUtils.damp(
      pointerOffsetRef.current.x,
      targetPointerRef.current.x,
      6,
      dt
    );
    pointerOffsetRef.current.y = THREE.MathUtils.damp(
      pointerOffsetRef.current.y,
      targetPointerRef.current.y,
      6,
      dt
    );

    camera.position.x = THREE.MathUtils.damp(camera.position.x, goalPosX, dampFactor, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, goalPosY, dampFactor, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, goalPosZ, dampFactor, dt);

    currentLookAtRef.current.x = THREE.MathUtils.damp(currentLookAtRef.current.x, goalTargetX, dampFactor, dt);
    currentLookAtRef.current.y = THREE.MathUtils.damp(currentLookAtRef.current.y, goalTargetY, dampFactor, dt);
    currentLookAtRef.current.z = THREE.MathUtils.damp(currentLookAtRef.current.z, goalTargetZ, dampFactor, dt);

    if (persp.isPerspectiveCamera) {
      const nextFov = THREE.MathUtils.damp(persp.fov, desiredPose.fov, dampFactor, dt);
      if (Math.abs(nextFov - persp.fov) > 0.02) {
        persp.fov = nextFov;
        persp.updateProjectionMatrix();
      }
    }

    camera.lookAt(currentLookAtRef.current);

    const posErr =
      Math.abs(camera.position.x - goalPosX) +
      Math.abs(camera.position.y - goalPosY) +
      Math.abs(camera.position.z - goalPosZ);
    const lookErr =
      Math.abs(currentLookAtRef.current.x - goalTargetX) +
      Math.abs(currentLookAtRef.current.y - goalTargetY) +
      Math.abs(currentLookAtRef.current.z - goalTargetZ);
    const ptrErr =
      Math.abs(pointerOffsetRef.current.x - targetPointerRef.current.x) +
      Math.abs(pointerOffsetRef.current.y - targetPointerRef.current.y);

    if (posErr > 0.008 || lookErr > 0.008 || ptrErr > 0.005) {
      invalidate();
    }
  });

  return null;
};
