import { useState, useCallback, useRef, type RefObject } from 'react';
import {
  Animation,
  Vector3,
  CubicEase,
  EasingFunction,
  type Scene,
  type TransformNode,
} from '@babylonjs/core';
import type { UrdfJoint } from './useUrdfParser';

interface AnimationEngineResult {
  play: (
    jointTargets: Record<string, number>,
    urdfJoints: UrdfJoint[],
    duration?: number,
  ) => void;
  reset: (urdfJoints: UrdfJoint[]) => void;
  isPlaying: boolean;
}

/**
 * Hook for smooth joint animation on BabylonJS meshes.
 *
 * Usage:
 *   const { play, reset, isPlaying } = useAnimationEngine(sceneRef);
 *   play(jointTargets, urdfJoints, 1.5);
 */
export function useAnimationEngine(
  sceneRef: RefObject<Scene | null>,
): AnimationEngineResult {
  const [isPlaying, setIsPlaying] = useState(false);
  const animatablesRef = useRef<ReturnType<Scene['beginAnimation']>[]>([]);
  const originalRotationsRef = useRef<Record<string, Vector3>>({});
  const nodeMappingRef = useRef<Record<string, TransformNode>>({});

  /**
   * Build a mapping table from URDF link/joint names to GLB scene nodes.
   */
  const buildNodeMapping = useCallback(
    (urdfJoints: UrdfJoint[]) => {
      const scene = sceneRef.current;
      if (!scene || !urdfJoints?.length) return;

      const allNodes = [...scene.transformNodes, ...scene.meshes].filter(
        (n) => n.name && n.name !== '__root__',
      );

      // Identify base vs moving links
      const parentLinks = new Set<string>();
      const childLinks = new Set<string>();
      urdfJoints.forEach((j) => {
        if (j.parent) parentLinks.add(j.parent);
        if (j.child) childLinks.add(j.child);
      });
      const movingLinkNames = [...childLinks];
      const baseLinkNames = [...parentLinks].filter((p) => !childLinks.has(p));

      // Find GLB part_node_* nodes
      const partNodes = allNodes
        .filter((n) => /part_node_\d+/i.test(n.name))
        .sort((a, b) => {
          const na = parseInt(a.name.match(/(\d+)$/)?.[1] || '0');
          const nb = parseInt(b.name.match(/(\d+)$/)?.[1] || '0');
          return na - nb;
        });

      const mapping: Record<string, TransformNode> = {};

      // Try exact/case-insensitive match first
      const allLinkNames = [...new Set([...baseLinkNames, ...movingLinkNames])];
      allLinkNames.forEach((linkName) => {
        let node = allNodes.find((n) => n.name === linkName);
        if (node) {
          mapping[linkName] = node;
          return;
        }
        const lower = linkName.toLowerCase();
        node = allNodes.find((n) => n.name.toLowerCase() === lower);
        if (node) {
          mapping[linkName] = node;
        }
      });

      // Map unmapped moving links to part_node_* by order
      const unmappedMoving = movingLinkNames
        .filter((n) => !mapping[n])
        .sort((a, b) => {
          const na = parseInt(a.match(/(\d+)$/)?.[1] || '0');
          const nb = parseInt(b.match(/(\d+)$/)?.[1] || '0');
          return na - nb;
        });

      const usedPartNodes = new Set(Object.values(mapping).map((n) => n.name));
      const availablePartNodes = partNodes.filter(
        (n) => !usedPartNodes.has(n.name),
      );

      unmappedMoving.forEach((linkName, idx) => {
        if (idx < availablePartNodes.length) {
          mapping[linkName] = availablePartNodes[idx];
        }
      });

      // Map base link to root/world node
      baseLinkNames.forEach((linkName) => {
        if (!mapping[linkName]) {
          const worldNode = allNodes.find(
            (n) => n.name === 'world' || n.name === 'Scene',
          );
          if (worldNode) mapping[linkName] = worldNode;
        }
      });

      console.log(
        '📎 Node mapping:',
        Object.fromEntries(
          Object.entries(mapping).map(([k, v]) => [k, v.name]),
        ),
      );
      nodeMappingRef.current = mapping;
    },
    [sceneRef],
  );

  /**
   * Find a mesh/transformNode in the scene by URDF name.
   */
  const findNode = useCallback(
    (name: string): TransformNode | null => {
      if (nodeMappingRef.current[name]) return nodeMappingRef.current[name];

      const scene = sceneRef.current;
      if (!scene) return null;

      let node = scene.getTransformNodeByName(name);
      if (node) return node;
      node = scene.getMeshByName(name) as TransformNode | null;
      if (node) return node;

      const lower = name.toLowerCase();
      const allNodes = [
        ...scene.transformNodes,
        ...scene.meshes,
      ] as TransformNode[];
      return allNodes.find((n) => n.name.toLowerCase() === lower) || null;
    },
    [sceneRef],
  );

  /**
   * Store original rotations for reset.
   */
  const captureOriginalRotations = useCallback(
    (jointNames: string[]) => {
      jointNames.forEach((name) => {
        const node = findNode(name);
        if (node && !originalRotationsRef.current[name]) {
          originalRotationsRef.current[name] = node.rotation.clone();
        }
      });
    },
    [findNode],
  );

  /**
   * Play an animation: moves joints to target angles.
   */
  const play = useCallback(
    (
      jointTargets: Record<string, number>,
      urdfJoints: UrdfJoint[],
      duration = 1.5,
    ) => {
      const scene = sceneRef.current;
      if (!scene || isPlaying) return;

      buildNodeMapping(urdfJoints);
      setIsPlaying(true);

      // Stop any running animations
      animatablesRef.current.forEach((a) => a.stop());
      animatablesRef.current = [];

      // Stop embedded GLB animation groups
      scene.animationGroups.forEach((ag) => {
        ag.stop();
        ag.reset();
      });

      const fps = 60;
      const totalFrames = Math.round(fps * duration);

      captureOriginalRotations(Object.keys(jointTargets));

      Object.entries(jointTargets).forEach(([jointName, targetAngle]) => {
        const urdfJoint = urdfJoints.find((j) => j.name === jointName);
        if (!urdfJoint) return;

        const childName = urdfJoint.child;
        const node = findNode(childName) || findNode(jointName);
        if (!node) {
          console.warn(
            `Node not found for joint: ${jointName} / child: ${childName}`,
          );
          return;
        }

        // Determine rotation axis from URDF
        const axis = urdfJoint.axis;
        let property = 'rotation.y';
        const absX = Math.abs(axis.x);
        const absY = Math.abs(axis.y);
        const absZ = Math.abs(axis.z);

        if (absX >= absY && absX >= absZ) {
          property = 'rotation.x';
        } else if (absZ >= absX && absZ >= absY) {
          property = 'rotation.z';
        }

        // Get sign from axis direction
        const dominant =
          property === 'rotation.x'
            ? axis.x
            : property === 'rotation.z'
              ? axis.z
              : axis.y;
        const signedAngle = dominant >= 0 ? targetAngle : -targetAngle;

        const anim = new Animation(
          `anim_${jointName}`,
          property,
          fps,
          Animation.ANIMATIONTYPE_FLOAT,
          Animation.ANIMATIONLOOPMODE_CONSTANT,
        );

        const currentValue =
          property === 'rotation.x'
            ? node.rotation.x
            : property === 'rotation.z'
              ? node.rotation.z
              : node.rotation.y;

        anim.setKeys([
          { frame: 0, value: currentValue },
          { frame: totalFrames, value: signedAngle },
        ]);

        const easingFn = new CubicEase();
        easingFn.setEasingMode(EasingFunction.EASINGMODE_EASEINOUT);
        anim.setEasingFunction(easingFn);

        node.animations = node.animations || [];
        node.animations.push(anim);

        const animatable = scene.beginAnimation(
          node,
          0,
          totalFrames,
          false,
          1,
        );
        animatablesRef.current.push(animatable);
      });

      // Mark as done after duration + buffer
      setTimeout(() => {
        setIsPlaying(false);
      }, (duration + 0.5) * 1000);
    },
    [sceneRef, isPlaying, findNode, captureOriginalRotations, buildNodeMapping],
  );

  /**
   * Reset all joints to original rotations.
   */
  const reset = useCallback(
    (urdfJoints: UrdfJoint[]) => {
      const scene = sceneRef.current;
      if (!scene) return;

      animatablesRef.current.forEach((a) => a.stop());
      animatablesRef.current = [];

      Object.entries(originalRotationsRef.current).forEach(
        ([name, origRotation]) => {
          const joint = urdfJoints?.find((j) => j.name === name);
          const childName = joint?.child || name;
          const node = findNode(childName) || findNode(name);
          if (node) {
            node.rotation = origRotation.clone();
          }
        },
      );

      setIsPlaying(false);
    },
    [sceneRef, findNode],
  );

  return { play, reset, isPlaying };
}
