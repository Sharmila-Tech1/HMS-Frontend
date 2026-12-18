import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { ORBITING_ORGANS } from './orbitingOrgansData';
export const HeroHeart3D = ({ scrollProgress = 0, activeOrganId = null, onSelectOrgan, }) => {
    const mountRef = useRef(null);
    const mouseRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });
    const scrollProgressRef = useRef(scrollProgress);
    const activeOrganIdRef = useRef(activeOrganId);
    const onSelectOrganRef = useRef(onSelectOrgan);
    useEffect(() => {
        onSelectOrganRef.current = onSelectOrgan;
    }, [onSelectOrgan]);
    useEffect(() => {
        scrollProgressRef.current = scrollProgress;
    }, [scrollProgress]);
    useEffect(() => {
        activeOrganIdRef.current = activeOrganId;
    }, [activeOrganId]);
    useEffect(() => {
        const container = mountRef.current;
        if (!container)
            return;
        let width = container.clientWidth || window.innerWidth || 1200;
        let height = container.clientHeight || window.innerHeight || 800;
        if (height <= 0)
            height = 800;
        if (width <= 0)
            width = 1200;
        // 1. Scene Setup
        const scene = new THREE.Scene();
        // 2. Camera Setup
        const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
        camera.position.set(0, 0.15, 8.2);
        // 3. WebGL Renderer
        let renderer;
        try {
          renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
          });
          renderer.setSize(width, height);
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 1.35;
          container.appendChild(renderer.domElement);
        } catch (err) {
          console.warn('WebGL is not supported or context could not be created:', err);
          return;
        }
        // 4. Studio Lighting
        const ambientLight = new THREE.AmbientLight(0xffffff, 1.45);
        scene.add(ambientLight);
        const cardiacLight = new THREE.PointLight(0xFF2E63, 4.0, 15);
        cardiacLight.position.set(0, 1.05, 2.5);
        scene.add(cardiacLight);
        const cyanRimLight = new THREE.DirectionalLight(0x0284C7, 2.2);
        cyanRimLight.position.set(-8, 8, 7);
        scene.add(cyanRimLight);
        const tealFillLight = new THREE.DirectionalLight(0x0D9488, 1.8);
        tealFillLight.position.set(8, -4, 6);
        scene.add(tealFillLight);
        // 5. Main Root Anatomy Group
        const anatomyGroup = new THREE.Group();
        scene.add(anatomyGroup);
        const textureLoader = new THREE.TextureLoader();
        const disposables = [];
        // --- A. Central Animated Translucent Human Body with Pure Background Removal ---
        const bodyTexture = textureLoader.load('/assets/realistic_human_person.jpg');
        bodyTexture.colorSpace = THREE.SRGBColorSpace;
        disposables.push(bodyTexture);
        const bodyShaderMaterial = new THREE.ShaderMaterial({
            uniforms: {
                uTexture: { value: bodyTexture },
                uTime: { value: 0.0 },
                uHighlightUV: { value: new THREE.Vector2(0.5, 0.5) },
                uHighlightColor: { value: new THREE.Color(0x0284C7) },
                uHighlightIntensity: { value: 0.0 },
            },
            vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        void main() {
          vUv = uv;
          vec3 pos = position;

          // Natural biological respiration in torso
          float chestWeight = smoothstep(0.35, 0.65, uv.y) * (1.0 - smoothstep(0.75, 0.95, uv.y));
          float breathing = sin(uTime * 1.5) * 0.026 * chestWeight;
          pos.z += breathing;
          pos.x += pos.x * breathing * 0.35;

          vec4 worldPos = modelMatrix * vec4(pos, 1.0);
          vWorldPos = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
            fragmentShader: `
        uniform sampler2D uTexture;
        uniform float uTime;
        uniform vec2 uHighlightUV;
        uniform vec3 uHighlightColor;
        uniform float uHighlightIntensity;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        void main() {
          vec4 tex = texture2D(uTexture, vUv);

          // 1. Precise chroma-key to completely erase white/grey studio background
          float maxC = max(max(tex.r, tex.g), tex.b);
          float minC = min(min(tex.r, tex.g), tex.b);
          float sat = maxC - minC;
          float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));

          // Desaturated white/grey background detection
          float isWhiteBg = smoothstep(0.68, 0.86, lum) * (1.0 - smoothstep(0.02, 0.10, sat));

          // Anatomical silhouette mask: smoothly trim outside body envelope
          float dx = abs(vUv.x - 0.50);
          float outerCut = smoothstep(0.22, 0.28, dx);

          // Floor shadow removal
          float floorShadowCut = 0.0;
          if (vUv.y < 0.06 && dx > 0.10) {
            floorShadowCut = 1.0 - smoothstep(0.01, 0.06, vUv.y);
          }

          // Complete background keying
          float bgFactor = clamp(isWhiteBg + outerCut * 0.95 + floorShadowCut, 0.0, 1.0);
          float alpha = 1.0 - bgFactor;

          // Discard background pixels cleanly (zero rectangular outline)
          if (alpha <= 0.03) discard;

          // 2. Futuristic Bio-Scan Laser Beam
          float scanY = 0.5 + 0.44 * sin(uTime * 0.7);
          float scanDist = abs(vUv.y - scanY);
          float scanBeam = smoothstep(0.035, 0.0, scanDist) * 0.45;
          vec3 scanColor = vec3(0.05, 0.85, 0.95) * scanBeam;

          // 3. Targeted Organ Region Highlight Glow
          float highlightDist = distance(vUv, uHighlightUV);
          float highlightGlow = smoothstep(0.18, 0.0, highlightDist) * uHighlightIntensity;
          vec3 highlightEmission = uHighlightColor * highlightGlow * 1.6;

          // Subtle organic bio-rim lighting strictly on the flesh silhouette edge
          float silhouetteEdge = smoothstep(0.05, 0.35, alpha) * (1.0 - smoothstep(0.55, 0.90, alpha));
          vec3 bioRim = vec3(0.1, 0.7, 0.8) * silhouetteEdge * 0.30;

          vec3 finalRgb = tex.rgb + scanColor + highlightEmission + bioRim;
          gl_FragColor = vec4(finalRgb, tex.a * alpha);
        }
      `,
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false,
        });
        disposables.push(bodyShaderMaterial);
        const bodyGeo = new THREE.PlaneGeometry(3.0, 4.5, 48, 48);
        disposables.push(bodyGeo);
        const bodyMesh = new THREE.Mesh(bodyGeo, bodyShaderMaterial);
        bodyMesh.position.set(0, 0.05, 0);
        bodyMesh.renderOrder = 10;
        anatomyGroup.add(bodyMesh);
        // --- B. Holographic Medical Standing Pedestal (Realistic Grounding Base under Feet) ---
        const pedestalGroup = new THREE.Group();
        pedestalGroup.name = 'HumanStandingPedestal';
        // Human feet touch down at y = -1.90 (center of stance x = 0, z = 0)
        pedestalGroup.position.set(0, -1.90, -0.02);
        // Perspective tilt so the circular disc is fully visible and the body stands dead-center
        pedestalGroup.rotation.x = Math.PI * 0.46;
        anatomyGroup.add(pedestalGroup);
        // 1. Holographic Floor Disc with Static Medical Grid
        const pedestalDiscGeo = new THREE.CircleGeometry(1.65, 64);
        disposables.push(pedestalDiscGeo);
        const pedestalDiscMat = new THREE.ShaderMaterial({
            vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
            fragmentShader: `
        varying vec2 vUv;

        void main() {
          vec2 center = vUv - vec2(0.5);
          float dist = length(center) * 2.0;
          if (dist > 1.0) discard;

          float angle = atan(center.y, center.x);

          // Static concentric medical calibration rings
          float ringGrid1 = smoothstep(0.96, 0.99, abs(sin(dist * 18.84))) * 0.40;
          float ringGrid2 = smoothstep(0.97, 0.995, abs(sin(dist * 37.69))) * 0.25;

          // 16 Static radial telemetry ticks
          float spokes = abs(sin(angle * 8.0));
          float spokeLines = smoothstep(0.97, 0.995, spokes) * 0.35 * smoothstep(0.40, 0.90, dist);

          // Soft central glow and luminous static outer rim
          float innerGlow = smoothstep(0.85, 0.0, dist) * 0.28;
          float outerRim = smoothstep(0.75, 0.98, dist) * 0.70;

          float totalAlpha = (ringGrid1 + ringGrid2 + spokeLines + innerGlow + outerRim) * (1.0 - smoothstep(0.96, 1.0, dist));

          vec3 baseColor = vec3(0.02, 0.52, 0.78);
          vec3 rimColor = vec3(0.05, 0.90, 0.96);

          vec3 finalColor = mix(baseColor, rimColor, outerRim);

          gl_FragColor = vec4(finalColor, totalAlpha * 0.85);
        }
      `,
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        disposables.push(pedestalDiscMat);
        const pedestalDiscMesh = new THREE.Mesh(pedestalDiscGeo, pedestalDiscMat);
        pedestalDiscMesh.renderOrder = 4;
        pedestalGroup.add(pedestalDiscMesh);
        // 2. Realistic Ambient Contact Ground Shadow (Physical weight under feet)
        const shadowGeo = new THREE.PlaneGeometry(1.6, 0.85, 16, 16);
        disposables.push(shadowGeo);
        const shadowMat = new THREE.ShaderMaterial({
            vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
            fragmentShader: `
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - vec2(0.5)) * 2.0;
          float d = length(p);
          float shadow = smoothstep(1.0, 0.0, d) * 0.65;
          if (shadow <= 0.01) discard;
          gl_FragColor = vec4(0.01, 0.03, 0.08, shadow);
        }
      `,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        disposables.push(shadowMat);
        const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
        contactShadow.position.set(0, 0, 0.005);
        contactShadow.renderOrder = 3;
        pedestalGroup.add(contactShadow);
        // 3. Primary Glowing Neon Outer Ring
        const outerRingGeo = new THREE.RingGeometry(1.60, 1.66, 64);
        disposables.push(outerRingGeo);
        const outerRingMat = new THREE.MeshBasicMaterial({
            color: 0x06B6D4,
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        disposables.push(outerRingMat);
        const outerRingMesh = new THREE.Mesh(outerRingGeo, outerRingMat);
        outerRingMesh.position.set(0, 0, 0.01);
        outerRingMesh.renderOrder = 5;
        pedestalGroup.add(outerRingMesh);
        // 4. Dashed Rotating Telemetry Ring
        const telemetryTrackPoints = [];
        const tSegments = 120;
        const tRadius = 1.38;
        for (let i = 0; i <= tSegments; i++) {
            const th = (i / tSegments) * Math.PI * 2;
            telemetryTrackPoints.push(new THREE.Vector3(Math.cos(th) * tRadius, Math.sin(th) * tRadius, 0.012));
        }
        const telemetryTrackGeo = new THREE.BufferGeometry().setFromPoints(telemetryTrackPoints);
        disposables.push(telemetryTrackGeo);
        const tLineDistances = [0];
        for (let i = 1; i < telemetryTrackPoints.length; i++) {
            tLineDistances.push(tLineDistances[i - 1] + telemetryTrackPoints[i].distanceTo(telemetryTrackPoints[i - 1]));
        }
        telemetryTrackGeo.setAttribute('lineDistance', new THREE.Float32BufferAttribute(tLineDistances, 1));
        const pedestalDashedMat = new THREE.LineDashedMaterial({
            color: 0x38BDF8,
            dashSize: 0.14,
            gapSize: 0.08,
            transparent: true,
            opacity: 0.70,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        disposables.push(pedestalDashedMat);
        const pedestalDashedLine = new THREE.Line(telemetryTrackGeo, pedestalDashedMat);
        pedestalDashedLine.renderOrder = 6;
        pedestalGroup.add(pedestalDashedLine);
        // 5. Concentric Inner Neon Ring
        const innerRingGeo = new THREE.RingGeometry(0.82, 0.86, 48);
        disposables.push(innerRingGeo);
        const innerRingMat = new THREE.MeshBasicMaterial({
            color: 0x0D9488,
            transparent: true,
            opacity: 0.65,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        disposables.push(innerRingMat);
        const innerRingMesh = new THREE.Mesh(innerRingGeo, innerRingMat);
        innerRingMesh.position.set(0, 0, 0.014);
        innerRingMesh.renderOrder = 6;
        pedestalGroup.add(innerRingMesh);
        // 6. Upward Hologram Bio-Emitter Light Micro-Sparks around Feet
        const groundSparkCount = 36;
        const sparkGeo = new THREE.BufferGeometry();
        const sparkPositions = new Float32Array(groundSparkCount * 3);
        for (let i = 0; i < groundSparkCount; i++) {
            const angle = (i / groundSparkCount) * Math.PI * 2 + Math.random() * 0.1;
            const r = 0.5 + Math.random() * 0.95;
            sparkPositions[i * 3] = Math.cos(angle) * r;
            sparkPositions[i * 3 + 1] = Math.sin(angle) * r;
            sparkPositions[i * 3 + 2] = 0.02 + Math.random() * 0.45;
        }
        sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
        disposables.push(sparkGeo);
        const sparkMat = new THREE.PointsMaterial({
            color: 0x22D3EE,
            size: 0.045,
            transparent: true,
            opacity: 0.80,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        disposables.push(sparkMat);
        const pedestalSparks = new THREE.Points(sparkGeo, sparkMat);
        pedestalSparks.renderOrder = 7;
        pedestalGroup.add(pedestalSparks);
        // --- C. Anatomical Vascular & Neural Flow Dust Particles ---
        const particleCount = 160;
        const particleGeo = new THREE.BufferGeometry();
        const particlePositions = new Float32Array(particleCount * 3);
        const particleColors = new Float32Array(particleCount * 3);
        const cCrimson = new THREE.Color(0xE11D48);
        const cCyan = new THREE.Color(0x0284C7);
        const cTeal = new THREE.Color(0x0D9488);
        const cAmber = new THREE.Color(0xF59E0B);
        for (let i = 0; i < particleCount; i++) {
            const idx = i * 3;
            particlePositions[idx] = (Math.random() - 0.5) * 10;
            particlePositions[idx + 1] = (Math.random() - 0.5) * 8 + 0.1;
            particlePositions[idx + 2] = (Math.random() - 0.5) * 6;
            const mixVal = Math.random();
            const c = mixVal < 0.35 ? cCrimson : mixVal < 0.7 ? cCyan : mixVal < 0.9 ? cTeal : cAmber;
            particleColors[idx] = c.r;
            particleColors[idx + 1] = c.g;
            particleColors[idx + 2] = c.b;
        }
        particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
        particleGeo.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));
        disposables.push(particleGeo);
        const particleMat = new THREE.PointsMaterial({
            size: 0.08,
            vertexColors: true,
            transparent: true,
            opacity: 0.75,
            blending: THREE.AdditiveBlending,
        });
        disposables.push(particleMat);
        const flowParticles = new THREE.Points(particleGeo, particleMat);
        anatomyGroup.add(flowParticles);
        // --- D. 3D Orbit System (Rotating around the Torso & Body) ---
        // Lowered to center at mid-torso (y = 0.75) with dynamic angle (~53°)
        // Ellipse: radiusX = 2.45, radiusY = 2.15
        const orbitTiltAngle = Math.PI / 3.4;
        const orbitSystemGroup = new THREE.Group();
        orbitSystemGroup.name = 'TorsoOrbitSystem';
        orbitSystemGroup.position.set(0, 0.75, 0.0);
        orbitSystemGroup.rotation.x = orbitTiltAngle;
        anatomyGroup.add(orbitSystemGroup);
        const orbitRadiusX = 2.45;
        const orbitRadiusY = 2.15;
        const trackSegments = 180;
        const trackPoints = [];
        for (let i = 0; i <= trackSegments; i++) {
            const theta = (i / trackSegments) * Math.PI * 2;
            trackPoints.push(new THREE.Vector3(Math.cos(theta) * orbitRadiusX, Math.sin(theta) * orbitRadiusY, 0.0));
        }
        const orbitTrackGeo = new THREE.BufferGeometry().setFromPoints(trackPoints);
        disposables.push(orbitTrackGeo);
        const lineDistances = [0];
        for (let i = 1; i < trackPoints.length; i++) {
            lineDistances.push(lineDistances[i - 1] + trackPoints[i].distanceTo(trackPoints[i - 1]));
        }
        orbitTrackGeo.setAttribute('lineDistance', new THREE.Float32BufferAttribute(lineDistances, 1));
        // Sleek cyan holographic primary dashed laser ring
        const orbitDashedMat = new THREE.LineDashedMaterial({
            color: 0x0284C7,
            dashSize: 0.14,
            gapSize: 0.08,
            transparent: true,
            opacity: 0.48,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        disposables.push(orbitDashedMat);
        const orbitDashedLine = new THREE.Line(orbitTrackGeo, orbitDashedMat);
        orbitSystemGroup.add(orbitDashedLine);
        // Soft teal glowing aura ring
        const orbitAuraMat = new THREE.LineBasicMaterial({
            color: 0x0D9488,
            transparent: true,
            opacity: 0.25,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        disposables.push(orbitAuraMat);
        const orbitAuraLine = new THREE.Line(orbitTrackGeo, orbitAuraMat);
        orbitSystemGroup.add(orbitAuraLine);
        // Telemetry particle constellation flowing around the orbit
        const guideCount = 48;
        const guidePositions = new Float32Array(guideCount * 3);
        for (let i = 0; i < guideCount; i++) {
            const theta = (i / guideCount) * Math.PI * 2;
            guidePositions[i * 3] = Math.cos(theta) * orbitRadiusX;
            guidePositions[i * 3 + 1] = Math.sin(theta) * orbitRadiusY;
            guidePositions[i * 3 + 2] = 0.0;
        }
        const guideGeo = new THREE.BufferGeometry();
        guideGeo.setAttribute('position', new THREE.BufferAttribute(guidePositions, 3));
        disposables.push(guideGeo);
        const guideMat = new THREE.PointsMaterial({
            color: 0x06B6D4,
            size: 0.05,
            transparent: true,
            opacity: 0.65,
            blending: THREE.AdditiveBlending,
        });
        disposables.push(guideMat);
        const guidePoints = new THREE.Points(guideGeo, guideMat);
        orbitSystemGroup.add(guidePoints);
        // --- E. Badge Generator Utility (Crisp Monospace HUD Badges) ---
        function createOrganBadgeTexture(label, dept, colorHex) {
            const canvas = document.createElement('canvas');
            canvas.width = 380;
            canvas.height = 84;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.clearRect(0, 0, 380, 84);
                ctx.fillStyle = 'rgba(11, 19, 36, 0.92)';
                ctx.beginPath();
                ctx.roundRect(6, 6, 368, 72, 36);
                ctx.fill();
                const grad = ctx.createLinearGradient(0, 6, 0, 78);
                grad.addColorStop(0, 'rgba(255, 255, 255, 0.15)');
                grad.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
                ctx.fillStyle = grad;
                ctx.fill();
                ctx.strokeStyle = colorHex;
                ctx.lineWidth = 2.5;
                ctx.shadowColor = colorHex;
                ctx.shadowBlur = 9;
                ctx.stroke();
                ctx.shadowBlur = 12;
                ctx.fillStyle = colorHex;
                ctx.beginPath();
                ctx.arc(36, 42, 5.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
                ctx.fillStyle = '#FFFFFF';
                ctx.font = 'bold 20px "JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillText(label, 56, 35);
                ctx.fillStyle = 'rgba(203, 213, 225, 0.85)';
                ctx.font = '600 12px "JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
                ctx.fillText(dept, 56, 55);
            }
            const texture = new THREE.CanvasTexture(canvas);
            texture.colorSpace = THREE.SRGBColorSpace;
            return texture;
        }
        // --- F. Orbiting Organ Nodes Geometries & Setup ---
        const organPlaneGeo = new THREE.PlaneGeometry(0.72, 0.72, 16, 16);
        disposables.push(organPlaneGeo);
        const auraRingGeo = new THREE.RingGeometry(0.32, 0.40, 32);
        disposables.push(auraRingGeo);
        const hitSphereGeo = new THREE.SphereGeometry(0.52, 8, 8);
        disposables.push(hitSphereGeo);
        const hitMat = new THREE.MeshBasicMaterial({ visible: false });
        disposables.push(hitMat);
        const organEntries = [];
        const hitTargets = [];
        ORBITING_ORGANS.forEach((organDef) => {
            const anchor = new THREE.Group();
            anchor.name = `OrganAnchor_${organDef.id}`;
            orbitSystemGroup.add(anchor);
            const organTexture = textureLoader.load(organDef.imagePath);
            organTexture.colorSpace = THREE.SRGBColorSpace;
            disposables.push(organTexture);
            const organMaterial = new THREE.ShaderMaterial({
                uniforms: {
                    uTexture: { value: organTexture },
                    uHover: { value: 0.0 },
                    uAccentColor: { value: new THREE.Color(organDef.accentColor) },
                    uPulse: { value: 0.0 },
                    uDepthFade: { value: 1.0 },
                },
                vertexShader: `
          varying vec2 vUv;
          void main() {
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            vUv = uv;
          }
        `,
                fragmentShader: `
          uniform sampler2D uTexture;
          uniform float uHover;
          uniform float uPulse;
          uniform float uDepthFade;
          uniform vec3 uAccentColor;
          varying vec2 vUv;

          void main() {
            vec4 tex = texture2D(uTexture, vUv);

            float brightness = max(max(tex.r, tex.g), tex.b);
            float alpha = smoothstep(0.04, 0.20, brightness) * uDepthFade;

            vec2 centerDist = vUv - vec2(0.5);
            float dist = length(centerDist);
            if (dist > 0.44) {
              alpha *= smoothstep(0.50, 0.42, dist);
            }

            if (alpha <= 0.015) discard;

            float rim = smoothstep(0.20, 0.48, dist);
            vec3 rimGlow = uAccentColor * (0.22 + uHover * 0.65 + uPulse * 0.4) * rim;

            gl_FragColor = vec4(tex.rgb + rimGlow, tex.a * alpha);
          }
        `,
                transparent: true,
                side: THREE.DoubleSide,
                depthWrite: false,
            });
            disposables.push(organMaterial);
            const organMesh = new THREE.Mesh(organPlaneGeo, organMaterial);
            anchor.add(organMesh);
            const auraMat = new THREE.MeshBasicMaterial({
                color: organDef.accentColor,
                transparent: true,
                opacity: 0.45,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
                side: THREE.DoubleSide,
            });
            disposables.push(auraMat);
            const auraMesh = new THREE.Mesh(auraRingGeo, auraMat);
            auraMesh.position.set(0, 0, -0.02);
            anchor.add(auraMesh);
            const badgeTexture = createOrganBadgeTexture(organDef.badgeLabel, organDef.department, organDef.accentHex);
            disposables.push(badgeTexture);
            const badgeSpriteMat = new THREE.SpriteMaterial({
                map: badgeTexture,
                transparent: true,
                opacity: 0.94,
                depthWrite: false,
            });
            disposables.push(badgeSpriteMat);
            const badgeSprite = new THREE.Sprite(badgeSpriteMat);
            badgeSprite.scale.set(0.50, 0.11, 1.0);
            badgeSprite.position.set(0, -0.42, 0.04);
            anchor.add(badgeSprite);
            const hitTarget = new THREE.Mesh(hitSphereGeo, hitMat);
            hitTarget.userData = { organId: organDef.id };
            anchor.add(hitTarget);
            hitTargets.push(hitTarget);
            organEntries.push({
                def: organDef,
                anchor,
                mesh: organMesh,
                auraMesh,
                auraMat,
                material: organMaterial,
                badgeSprite,
                badgeSpriteMat,
                hitTarget,
                targetScale: 1.0,
                currentScale: 1.0,
                hoverVal: 0.0,
            });
        });
        // --- G. Dynamic 3D Biometric Telemetry Connector Line ---
        const linePosArray = new Float32Array(6);
        const telemetryLineGeo = new THREE.BufferGeometry();
        telemetryLineGeo.setAttribute('position', new THREE.BufferAttribute(linePosArray, 3));
        disposables.push(telemetryLineGeo);
        const telemetryLineMat = new THREE.LineBasicMaterial({
            color: 0x06B6D4,
            transparent: true,
            opacity: 0.0,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        disposables.push(telemetryLineMat);
        const telemetryConnectorLine = new THREE.Line(telemetryLineGeo, telemetryLineMat);
        telemetryConnectorLine.renderOrder = 25;
        anatomyGroup.add(telemetryConnectorLine);
        // --- H. Dynamic Aspect-Ratio & Display-Fitting Layout Handler ---
        const updateLayout = () => {
            if (!container)
                return;
            const w = container.clientWidth || window.innerWidth || 1200;
            const h = container.clientHeight || window.innerHeight || 800;
            if (w <= 0 || h <= 0)
                return;
            const aspect = w / h;
            camera.aspect = aspect;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
            const distance = camera.position.z - (-0.5);
            const vFovRad = (camera.fov * Math.PI) / 180;
            const visibleHeight = 2 * distance * Math.tan(vFovRad / 2);
            const visibleWidth = visibleHeight * aspect;
            // 3D system envelope dimensions (body + orbit spanning waist to head + badges)
            const systemWidth = 5.5;
            const systemHeight = 4.8;
            if (w >= 1024) {
                const targetScaleByHeight = (visibleHeight * 0.84) / systemHeight;
                const targetScaleByWidth = (visibleWidth * 0.48) / systemWidth;
                const scale = Math.min(1.05, Math.max(0.70, Math.min(targetScaleByHeight, targetScaleByWidth)));
                const posX = Math.min(2.3, Math.max(1.3, visibleWidth * 0.22));
                anatomyGroup.position.set(posX, -0.14, -0.5);
                anatomyGroup.scale.setScalar(scale);
            }
            else if (w >= 768) {
                const targetScaleByHeight = (visibleHeight * 0.74) / systemHeight;
                const targetScaleByWidth = (visibleWidth * 0.58) / systemWidth;
                const scale = Math.min(0.85, Math.max(0.55, Math.min(targetScaleByHeight, targetScaleByWidth)));
                const posX = Math.min(1.3, Math.max(0.5, visibleWidth * 0.12));
                anatomyGroup.position.set(posX, -0.10, -0.5);
                anatomyGroup.scale.setScalar(scale);
            }
            else {
                const targetScaleByHeight = (visibleHeight * 0.58) / systemHeight;
                const targetScaleByWidth = (visibleWidth * 0.88) / systemWidth;
                const scale = Math.min(0.65, Math.max(0.45, Math.min(targetScaleByHeight, targetScaleByWidth)));
                anatomyGroup.position.set(0, 0.10, -0.4);
                anatomyGroup.scale.setScalar(scale);
            }
        };
        updateLayout();
        // --- I. Pointer & Click Interactions ---
        const raycaster = new THREE.Raycaster();
        const mouseRayVec = new THREE.Vector2();
        const handleMouseMove = (e) => {
            const x = (e.clientX / window.innerWidth) * 2 - 1;
            const y = -(e.clientY / window.innerHeight) * 2 + 1;
            mouseRef.current.targetX = x * 0.85;
            mouseRef.current.targetY = y * 0.55;
        };
        const handleTouch = (e) => {
            if (e.touches.length > 0) {
                const touch = e.touches[0];
                const x = (touch.clientX / window.innerWidth) * 2 - 1;
                const y = -(touch.clientY / window.innerHeight) * 2 + 1;
                mouseRef.current.targetX = x * 0.85;
                mouseRef.current.targetY = y * 0.55;
            }
        };
        const handleClick = (e) => {
            const target = e.target;
            if (target && (target.closest('button') || target.closest('a') || target.closest('input') || target.closest('[data-interactive="true"]'))) {
                return;
            }
            mouseRayVec.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
            raycaster.setFromCamera(mouseRayVec, camera);
            const intersects = raycaster.intersectObjects(hitTargets, false);
            if (intersects.length > 0) {
                const clickedId = intersects[0].object.userData.organId;
                // Toggle selection if already active, otherwise select
                onSelectOrganRef.current?.(activeOrganIdRef.current === clickedId ? null : clickedId);
            }
            else {
                // Clicked elsewhere: remove the arrow line and selection
                onSelectOrganRef.current?.(null);
            }
        };
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('touchmove', handleTouch, { passive: true });
        window.addEventListener('touchstart', handleTouch, { passive: true });
        window.addEventListener('click', handleClick);
        window.addEventListener('resize', updateLayout);
        // --- J. Main Render & Biological Animation Loop with Real 3D Depth Cues ---
        let animFrameId;
        let isRunning = true;
        const timer = new THREE.Timer();
        const parentQuat = new THREE.Quaternion();
        const invParentQuat = new THREE.Quaternion();
        const organWorldPos = new THREE.Vector3();
        const bodyTargetWorldPos = new THREE.Vector3();
        const animate = (timestamp) => {
            if (!isRunning)
                return;
            animFrameId = requestAnimationFrame(animate);
            try {
                timer.update(timestamp);
                const elapsedTime = timer.getElapsed();
                // Mouse parallax smooth lerp
                mouseRef.current.x += (mouseRef.current.targetX - mouseRef.current.x) * 0.05;
                mouseRef.current.y += (mouseRef.current.targetY - mouseRef.current.y) * 0.05;
                bodyShaderMaterial.uniforms.uTime.value = elapsedTime;
                cardiacLight.intensity = 2.4;
                anatomyGroup.rotation.y = Math.sin(elapsedTime * 0.25) * 0.05 + mouseRef.current.x * 0.16;
                anatomyGroup.rotation.x = Math.sin(elapsedTime * 0.35) * 0.03 - mouseRef.current.y * 0.12;
                anatomyGroup.rotation.z = Math.cos(elapsedTime * 0.2) * 0.015;
                flowParticles.rotation.y += 0.0015;
                guidePoints.rotation.z = -elapsedTime * 0.02;
                mouseRayVec.set(mouseRef.current.x, mouseRef.current.y);
                raycaster.setFromCamera(mouseRayVec, camera);
                const intersects = raycaster.intersectObjects(hitTargets, false);
                const hoveredId = intersects.length > 0 ? intersects[0].object.userData.organId : null;
                const currentActiveId = activeOrganIdRef.current;
                const isMobile = window.innerWidth < 1024;
                let highlightedOrganEntry = null;
                const orbitSpeed = 0.09;
                organEntries.forEach((entry, idx) => {
                    const angle = entry.def.initialAngle + elapsedTime * orbitSpeed;
                    const x = Math.cos(angle) * orbitRadiusX;
                    const y = Math.sin(angle) * orbitRadiusY;
                    entry.anchor.position.set(x, y, 0);
                    // Billboard upright facing camera
                    entry.anchor.getWorldQuaternion(parentQuat);
                    invParentQuat.copy(parentQuat).invert();
                    entry.mesh.quaternion.copy(invParentQuat).multiply(camera.quaternion);
                    entry.auraMesh.quaternion.copy(entry.mesh.quaternion);
                    entry.auraMesh.rotation.z += 0.008;
                    const isSelected = !!currentActiveId && entry.def.id === currentActiveId;
                    const isCursorHovered = entry.def.id === hoveredId;
                    const isHighlighted = isSelected || (!currentActiveId && isCursorHovered);
                    if (isSelected) {
                        highlightedOrganEntry = entry;
                    }
                    // Depth Cue: In orbitSystemGroup with rotation.x, sin(angle) < 0 is IN FRONT (waist/abdomen), sin(angle) > 0 is BEHIND (above head)
                    const frontFactor = (-Math.sin(angle) + 1.0) * 0.5;
                    // Depth-based realistic perspective scaling:
                    const perspectiveScale = 0.76 + frontFactor * 0.32;
                    const respiration = Math.sin(elapsedTime * 2.0 + idx * 0.85) * 0.015;
                    entry.targetScale = (isHighlighted ? 1.25 : perspectiveScale) + respiration;
                    entry.currentScale += (entry.targetScale - entry.currentScale) * 0.09;
                    entry.anchor.scale.setScalar(entry.currentScale);
                    // Realistic depth opacity & layer sorting
                    const depthFade = isHighlighted ? 1.0 : 0.48 + frontFactor * 0.52;
                    entry.material.uniforms.uDepthFade.value = depthFade;
                    const targetHover = isHighlighted ? 1.0 : 0.0;
                    entry.hoverVal += (targetHover - entry.hoverVal) * 0.09;
                    entry.material.uniforms.uHover.value = entry.hoverVal;
                    entry.material.uniforms.uPulse.value = 0.0;
                    entry.auraMat.opacity = isHighlighted
                        ? 0.95
                        : (0.25 + frontFactor * 0.40) + Math.sin(elapsedTime * 2.2 + idx) * 0.08;
                    entry.badgeSpriteMat.opacity = isHighlighted ? 1.0 : 0.40 + frontFactor * 0.58;
                    const order = frontFactor > 0.48 ? 18 : 5;
                    entry.mesh.renderOrder = isHighlighted ? 25 : order;
                    entry.auraMesh.renderOrder = isHighlighted ? 24 : order - 1;
                    entry.badgeSprite.renderOrder = isHighlighted ? 26 : order + 1;
                });
                if (highlightedOrganEntry) {
                    const entry = highlightedOrganEntry;
                    bodyShaderMaterial.uniforms.uHighlightUV.value.set(entry.def.bodyTargetUV.x, entry.def.bodyTargetUV.y);
                    bodyShaderMaterial.uniforms.uHighlightColor.value.set(entry.def.accentColor);
                    bodyShaderMaterial.uniforms.uHighlightIntensity.value +=
                        (1.0 - bodyShaderMaterial.uniforms.uHighlightIntensity.value) * 0.1;
                    entry.anchor.getWorldPosition(organWorldPos);
                    anatomyGroup.worldToLocal(organWorldPos);
                    bodyTargetWorldPos.set(entry.def.bodyTarget3D.x, entry.def.bodyTarget3D.y, entry.def.bodyTarget3D.z);
                    const posAttr = telemetryLineGeo.attributes.position;
                    posAttr.setXYZ(0, organWorldPos.x, organWorldPos.y, organWorldPos.z);
                    posAttr.setXYZ(1, bodyTargetWorldPos.x, bodyTargetWorldPos.y, bodyTargetWorldPos.z);
                    posAttr.needsUpdate = true;
                    telemetryLineMat.color.set(entry.def.accentColor);
                    telemetryLineMat.opacity += (0.70 - telemetryLineMat.opacity) * 0.1;
                }
                else {
                    bodyShaderMaterial.uniforms.uHighlightIntensity.value +=
                        (0.0 - bodyShaderMaterial.uniforms.uHighlightIntensity.value) * 0.08;
                    telemetryLineMat.opacity += (0.0 - telemetryLineMat.opacity) * 0.1;
                }
                const scrollDepth = scrollProgressRef.current * 3.0;
                camera.position.z = 8.2 - scrollDepth;
                camera.position.x = mouseRef.current.x * 0.8;
                camera.position.y = (isMobile ? 0.35 : 0.15) + mouseRef.current.y * 0.4;
                camera.lookAt(0, isMobile ? 0.35 : 0.05, 0);
                renderer.render(scene, camera);
            }
            catch (err) {
                console.warn('HeroHeart3D render frame caught exception:', err);
            }
        };
        const handleVisibilityChange = () => {
            if (document.hidden) {
                isRunning = false;
                cancelAnimationFrame(animFrameId);
            }
            else if (!isRunning) {
                isRunning = true;
                timer.reset();
                animFrameId = requestAnimationFrame(animate);
            }
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);
        const canvas = renderer.domElement;
        const handleContextLost = (e) => {
            e.preventDefault();
            isRunning = false;
            cancelAnimationFrame(animFrameId);
        };
        const handleContextRestored = () => {
            isRunning = true;
            timer.reset();
            animFrameId = requestAnimationFrame(animate);
        };
        canvas.addEventListener('webglcontextlost', handleContextLost);
        canvas.addEventListener('webglcontextrestored', handleContextRestored);
        animate();
        return () => {
            isRunning = false;
            cancelAnimationFrame(animFrameId);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            canvas.removeEventListener('webglcontextlost', handleContextLost);
            canvas.removeEventListener('webglcontextrestored', handleContextRestored);
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('touchmove', handleTouch);
            window.removeEventListener('touchstart', handleTouch);
            window.removeEventListener('click', handleClick);
            window.removeEventListener('resize', updateLayout);
            if (container && renderer.domElement.parentNode === container) {
                container.removeChild(renderer.domElement);
            }
            disposables.forEach((d) => {
                try {
                    d.dispose();
                }
                catch { }
            });
            renderer.dispose();
        };
    }, []);
    return (<div ref={mountRef} className="absolute inset-0 pointer-events-none z-0 overflow-hidden opacity-95" style={{ minHeight: '100%', minWidth: '100%' }}/>);
};
