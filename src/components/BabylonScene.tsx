import { useEffect, useRef, type RefObject } from 'react';
import {
  Engine,
  Scene,
  ArcRotateCamera,
  HemisphericLight,
  DirectionalLight,
  Vector3,
  Color3,
  Color4,
  MeshBuilder,
  StandardMaterial,
  KeyboardEventTypes,
  Mesh,
  ShadowGenerator,
  GlowLayer,
  SceneLoader,
  AbstractMesh,
} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';

const CANVAS_WIDTH = 1280;
const CANVAS_HEIGHT = 704;

interface BabylonSceneProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  glbUrl?: string;
  onSceneReady?: (scene: Scene) => void;
}

export default function BabylonScene({ canvasRef, glbUrl, onSceneReady }: BabylonSceneProps) {
  const sceneRef = useRef<Scene | null>(null);
  const loadedMeshesRef = useRef<AbstractMesh[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;

    const engine = new Engine(canvas, true, {
      adaptToDeviceRatio: false,
      stencil: true,
    });

    const scene = new Scene(engine);
    scene.clearColor = new Color4(0.02, 0.02, 0.08, 1);

    // ═══════════════════════════════
    // COLLISIONS — Enable scene-level collision system
    // ═══════════════════════════════
    scene.collisionsEnabled = true;
    scene.gravity = new Vector3(0, -0.4, 0);

    sceneRef.current = scene;
    if (onSceneReady) onSceneReady(scene);

    // ═══════════════════════════════
    // CAMERA
    // ═══════════════════════════════
    const camera = new ArcRotateCamera(
      'mainCamera',
      -Math.PI / 2,
      Math.PI / 3,
      12,
      new Vector3(0, 1, 0),
      scene
    );
    camera.lowerRadiusLimit = 4;
    camera.upperRadiusLimit = 30;
    camera.lowerBetaLimit = 0.2;
    camera.upperBetaLimit = Math.PI / 2.2;
    camera.attachControl(canvas, true);
    camera.wheelPrecision = 20;
    camera.checkCollisions = true;
    camera.collisionRadius = new Vector3(0.5, 0.5, 0.5);

    // ═══════════════════════════════
    // LIGHTING
    // ═══════════════════════════════
    const hemiLight = new HemisphericLight('hemiLight', new Vector3(0, 1, 0), scene);
    hemiLight.intensity = 0.4;
    hemiLight.diffuse = new Color3(0.6, 0.7, 1.0);
    hemiLight.groundColor = new Color3(0.2, 0.15, 0.3);

    const dirLight = new DirectionalLight('dirLight', new Vector3(-1, -2, 1), scene);
    dirLight.intensity = 1.2;
    dirLight.diffuse = new Color3(1.0, 0.95, 0.85);
    dirLight.position = new Vector3(5, 10, -5);

    const shadowGenerator = new ShadowGenerator(1024, dirLight);
    shadowGenerator.useBlurExponentialShadowMap = true;
    shadowGenerator.blurKernel = 32;

    // ═══════════════════════════════
    // GROUND
    // ═══════════════════════════════
    const ground = MeshBuilder.CreateGround(
      'ground',
      { width: 40, height: 40, subdivisions: 32 },
      scene
    );
    const groundMat = new StandardMaterial('groundMat', scene);
    groundMat.diffuseColor = new Color3(0.15, 0.35, 0.15);
    groundMat.specularColor = new Color3(0.05, 0.05, 0.05);
    ground.material = groundMat;
    ground.receiveShadows = true;
    ground.checkCollisions = true;

    // ═══════════════════════════════
    // CHARACTER — Capsule body + head
    // ═══════════════════════════════
    const characterBody = MeshBuilder.CreateCapsule(
      'characterBody',
      { height: 2, radius: 0.35 },
      scene
    );
    characterBody.position.y = 1;
    const bodyMat = new StandardMaterial('bodyMat', scene);
    bodyMat.diffuseColor = new Color3(0.2, 0.5, 0.9);
    bodyMat.specularColor = new Color3(0.4, 0.4, 0.4);
    bodyMat.specularPower = 32;
    characterBody.material = bodyMat;
    shadowGenerator.addShadowCaster(characterBody);

    // Collision ellipsoid for the character
    characterBody.ellipsoid = new Vector3(0.5, 1.0, 0.5);
    characterBody.ellipsoidOffset = new Vector3(0, 1.0, 0);
    characterBody.checkCollisions = true;

    // Head
    const head = MeshBuilder.CreateSphere('head', { diameter: 0.55 }, scene);
    const headMat = new StandardMaterial('headMat', scene);
    headMat.diffuseColor = new Color3(0.9, 0.75, 0.6);
    head.material = headMat;
    head.parent = characterBody;
    head.position = new Vector3(0, 1.25, 0);

    // Eyes
    const eyeMat = new StandardMaterial('eyeMat', scene);
    eyeMat.diffuseColor = new Color3(0.1, 0.9, 1.0);
    eyeMat.emissiveColor = new Color3(0.1, 0.5, 0.8);

    const eyeL = MeshBuilder.CreateSphere('eyeL', { diameter: 0.08 }, scene);
    eyeL.position = new Vector3(-0.1, 1.35, -0.22);
    eyeL.parent = characterBody;
    eyeL.material = eyeMat;

    const eyeR = eyeL.clone('eyeR');
    eyeR.position.x = 0.1;
    eyeR.parent = characterBody;

    // ═══════════════════════════════
    // ENVIRONMENT — Trees, rocks, crystal
    // ═══════════════════════════════
    const treeMat = new StandardMaterial('treeMat', scene);
    treeMat.diffuseColor = new Color3(0.3, 0.55, 0.2);

    const trunkMat = new StandardMaterial('trunkMat', scene);
    trunkMat.diffuseColor = new Color3(0.4, 0.25, 0.12);

    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const dist = 8 + Math.random() * 8;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      const scale = 0.7 + Math.random() * 0.8;

      const trunk = MeshBuilder.CreateCylinder(
        `trunk_${i}`,
        { height: 2 * scale, diameter: 0.4 * scale },
        scene
      );
      trunk.position = new Vector3(x, scale, z);
      trunk.material = trunkMat;
      trunk.checkCollisions = true;
      shadowGenerator.addShadowCaster(trunk);

      const foliage = MeshBuilder.CreateSphere(
        `foliage_${i}`,
        { diameter: 2.5 * scale },
        scene
      );
      foliage.position = new Vector3(x, 2.2 * scale, z);
      foliage.material = treeMat;
      foliage.checkCollisions = true;
      shadowGenerator.addShadowCaster(foliage);
    }

    // Rocks
    const rockMat = new StandardMaterial('rockMat', scene);
    rockMat.diffuseColor = new Color3(0.4, 0.4, 0.45);

    for (let i = 0; i < 8; i++) {
      const rock = MeshBuilder.CreateSphere(
        `rock_${i}`,
        { diameter: 0.5 + Math.random() * 1.2 },
        scene
      );
      rock.position = new Vector3(
        (Math.random() - 0.5) * 25,
        0.2 + Math.random() * 0.3,
        (Math.random() - 0.5) * 25
      );
      rock.scaling.y = 0.5 + Math.random() * 0.3;
      rock.material = rockMat;
      rock.checkCollisions = true;
      shadowGenerator.addShadowCaster(rock);
    }

    // Crystal pillar
    const crystal = MeshBuilder.CreateCylinder(
      'crystal',
      { height: 4, diameterTop: 0.2, diameterBottom: 1.2, tessellation: 6 },
      scene
    );
    crystal.position = new Vector3(5, 2, -5);
    const crystalMat = new StandardMaterial('crystalMat', scene);
    crystalMat.diffuseColor = new Color3(0.3, 0.1, 0.7);
    crystalMat.emissiveColor = new Color3(0.15, 0.05, 0.4);
    crystalMat.alpha = 0.85;
    crystal.material = crystalMat;
    crystal.checkCollisions = true;
    shadowGenerator.addShadowCaster(crystal);

    // Floating orbs
    const orbMat = new StandardMaterial('orbMat', scene);
    orbMat.emissiveColor = new Color3(0.9, 0.6, 0.1);
    orbMat.diffuseColor = new Color3(1, 0.8, 0.3);

    const orbs: Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const orb = MeshBuilder.CreateSphere(
        `orb_${i}`,
        { diameter: 0.2 + Math.random() * 0.15 },
        scene
      );
      orb.position = new Vector3(
        (Math.random() - 0.5) * 10,
        2 + Math.random() * 3,
        (Math.random() - 0.5) * 10
      );
      orb.material = orbMat;
      orbs.push(orb);
    }

    // Glow effect
    const gl = new GlowLayer('glow', scene);
    gl.intensity = 0.6;

    // ═══════════════════════════════
    // CHARACTER MOVEMENT with collision
    // ═══════════════════════════════
    const keys: Record<string, boolean> = {};
    const MOVE_SPEED = 0.08;

    scene.onKeyboardObservable.add((kbInfo) => {
      const key = kbInfo.event.key.toLowerCase();
      if (kbInfo.type === KeyboardEventTypes.KEYDOWN) {
        keys[key] = true;
      } else {
        keys[key] = false;
      }
    });

    // ═══════════════════════════════
    // RENDER LOOP
    // ═══════════════════════════════
    let time = 0;

    engine.runRenderLoop(() => {
      time += 0.016;

      // Character movement with collision detection
      let dx = 0, dz = 0;
      if (keys['w'] || keys['arrowup']) dz += MOVE_SPEED;
      if (keys['s'] || keys['arrowdown']) dz -= MOVE_SPEED;
      if (keys['a'] || keys['arrowleft']) dx -= MOVE_SPEED;
      if (keys['d'] || keys['arrowright']) dx += MOVE_SPEED;

      if (dx !== 0 || dz !== 0) {
        const forward = camera.getForwardRay().direction;
        forward.y = 0;
        forward.normalize();
        const right = Vector3.Cross(forward, Vector3.Up());

        const moveDir = forward.scale(dz).add(right.scale(dx));

        // Use moveWithCollisions for physics-aware movement
        characterBody.moveWithCollisions(moveDir);

        // Clamp to ground (prevent sinking or flying)
        if (characterBody.position.y < 1) characterBody.position.y = 1;
        if (characterBody.position.y > 1.2) characterBody.position.y = 1;

        // Rotate character to face movement direction
        if (moveDir.length() > 0.001) {
          characterBody.rotation.y = Math.atan2(moveDir.x, moveDir.z);
        }

        // Camera follow
        camera.target = characterBody.position.clone();
        camera.target.y = 1;
      }

      // Subtle bobbing
      const baseY = characterBody.position.y;
      characterBody.position.y = baseY + Math.sin(time * 3) * 0.02;

      // Floating orbs
      orbs.forEach((orb, i) => {
        orb.position.y += Math.sin(time * 2 + i) * 0.003;
        orb.position.x += Math.cos(time * 1.5 + i * 0.7) * 0.002;
      });

      // Crystal rotation
      crystal.rotation.y = time * 0.3;

      scene.render();
    });

    const handleResize = () => engine.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      engine.dispose();
      scene.dispose();
    };
  }, [canvasRef]); // eslint-disable-line react-hooks/exhaustive-deps

  // ═══════════════════════════════
  // GLB LOADING — triggered when glbUrl changes
  // ═══════════════════════════════
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !glbUrl) return;

    // Remove previously loaded meshes
    loadedMeshesRef.current.forEach((m) => m.dispose());
    loadedMeshesRef.current = [];

    SceneLoader.ImportMeshAsync('', glbUrl, '', scene)
      .then((result) => {
        const meshes = result.meshes;
        loadedMeshesRef.current = meshes;

        // Position model at origin on the ground
        const root = meshes[0];
        if (root) {
          root.position = new Vector3(0, 0, 0);
          // Auto-scale if too large or too small
          root.computeWorldMatrix(true);
          const bounds = root.getHierarchyBoundingVectors();
          const extent = bounds.max.subtract(bounds.min);
          const maxDim = Math.max(extent.x, extent.y, extent.z);
          if (maxDim > 0) {
            const targetSize = 3;
            const scale = targetSize / maxDim;
            root.scaling = new Vector3(scale, scale, scale);
          }
          // Lift to ground level
          root.computeWorldMatrix(true);
          const newBounds = root.getHierarchyBoundingVectors();
          root.position.y = -newBounds.min.y;
        }

        console.log(`[BabylonScene] Loaded GLB with ${meshes.length} meshes`);
      })
      .catch((err) => {
        console.error('[BabylonScene] GLB load failed:', err);
      });
  }, [glbUrl]);

  return null;
}
