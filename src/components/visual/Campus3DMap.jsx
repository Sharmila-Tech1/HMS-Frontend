import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
const BUILDINGS = [
    {
        id: 'clinical-tower',
        name: '01 Clinical Tower',
        code: 'B-01',
        pos: [-1.2, 0, -0.6],
        size: [2.0, 3.8, 1.8],
        floors: 10,
        color: 0x0f766e,
        accentColor: '#14b8a6',
        hasHelipad: true,
    },
    {
        id: 'diagnostics-hub',
        name: '02 Diagnostics Hub',
        code: 'B-02',
        pos: [1.6, 0, -1.2],
        size: [1.8, 2.0, 1.8],
        floors: 5,
        color: 0x4338ca,
        accentColor: '#6366f1',
    },
    {
        id: 'heart-institute',
        name: '03 Heart Institute',
        code: 'B-03',
        pos: [-2.2, 0, 1.4],
        size: [1.6, 2.4, 1.6],
        floors: 6,
        color: 0xe11d48,
        accentColor: '#f43f5e',
    },
    {
        id: 'neuroscience-center',
        name: '04 Neuroscience Center',
        code: 'B-04',
        pos: [1.8, 0, 1.2],
        size: [1.7, 2.6, 1.6],
        floors: 7,
        color: 0x0284c7,
        accentColor: '#38bdf8',
    },
    {
        id: 'childrens-centre',
        name: "05 Children's Centre",
        code: 'B-05',
        pos: [0, 0, 2.0],
        size: [1.5, 1.6, 1.5],
        floors: 4,
        color: 0xd97706,
        accentColor: '#f59e0b',
    },
    {
        id: 'emergency-trauma',
        name: '06 Emergency & Trauma',
        code: 'B-06',
        pos: [-3.2, 0, -0.8],
        size: [1.6, 1.4, 1.6],
        floors: 3,
        color: 0xdc2626,
        accentColor: '#ef4444',
    },
];
export const Campus3DMap = ({ selectedZoneId, onSelectZone }) => {
    const containerRef = useRef(null);
    const selectedRef = useRef(selectedZoneId);
    useEffect(() => {
        selectedRef.current = selectedZoneId;
    }, [selectedZoneId]);
    const [hoveredName, setHoveredName] = useState(null);
    useEffect(() => {
        const container = containerRef.current;
        if (!container)
            return;
        const width = container.clientWidth || 800;
        const height = container.clientHeight || 500;
        const scene = new THREE.Scene();
        scene.fog = new THREE.FogExp2(0x0a100d, 0.035);
        const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
        camera.position.set(7.5, 8.5, 11);
        camera.lookAt(0, 0.8, 0);
        let renderer;
        try {
          renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
          renderer.setSize(width, height);
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
          renderer.shadowMap.enabled = true;
          container.appendChild(renderer.domElement);
        } catch (err) {
          console.warn('Campus3DMap WebGL error:', err);
          return;
        }
        // Ambient & Directional Lighting
        const ambientLight = new THREE.AmbientLight(0xdcfce7, 0.8);
        scene.add(ambientLight);
        const dirLight = new THREE.DirectionalLight(0x5eead4, 2.2);
        dirLight.position.set(12, 20, 10);
        dirLight.castShadow = true;
        scene.add(dirLight);
        const fillLight = new THREE.DirectionalLight(0x38bdf8, 1.2);
        fillLight.position.set(-10, 10, -10);
        scene.add(fillLight);
        // Realistic Campus Baseplate (Asphalt, Grass Lawns, Walkways)
        const baseGeo = new THREE.CylinderGeometry(6.5, 6.7, 0.25, 48);
        const baseMat = new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            roughness: 0.8,
            metalness: 0.2,
        });
        const baseMesh = new THREE.Mesh(baseGeo, baseMat);
        baseMesh.position.y = -0.13;
        scene.add(baseMesh);
        // Glowing road ring
        const roadRingGeo = new THREE.RingGeometry(4.2, 5.2, 48);
        const roadRingMat = new THREE.MeshBasicMaterial({
            color: 0x1e293b,
            side: THREE.DoubleSide,
        });
        const roadRing = new THREE.Mesh(roadRingGeo, roadRingMat);
        roadRing.rotation.x = -Math.PI / 2;
        roadRing.position.y = 0.01;
        scene.add(roadRing);
        // Green landscape parks
        const parkGeo = new THREE.BoxGeometry(2.0, 0.05, 2.0);
        const parkMat = new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.9 });
        const park = new THREE.Mesh(parkGeo, parkMat);
        park.position.set(0, 0.02, -1.8);
        scene.add(park);
        // Architectural Buildings Group
        const buildingMeshes = [];
        BUILDINGS.forEach((b) => {
            const bGroup = new THREE.Group();
            bGroup.position.set(b.pos[0], 0, b.pos[2]);
            const [w, h, d] = b.size;
            const floorH = h / b.floors;
            // Architectural Glass Body
            const glassGeo = new THREE.BoxGeometry(w, h, d);
            const glassMat = new THREE.MeshPhysicalMaterial({
                color: b.color,
                transparent: true,
                opacity: 0.72,
                roughness: 0.1,
                metalness: 0.2,
                transmission: 0.4,
                ior: 1.4,
            });
            const glassMesh = new THREE.Mesh(glassGeo, glassMat);
            glassMesh.position.y = h / 2;
            bGroup.add(glassMesh);
            // Floor plates slices (creates realistic architectural floor slabs)
            for (let f = 1; f < b.floors; f++) {
                const slabGeo = new THREE.BoxGeometry(w + 0.04, 0.03, d + 0.04);
                const slabMat = new THREE.MeshStandardMaterial({
                    color: 0xffffff,
                    roughness: 0.2,
                    emissive: 0x0d9488,
                    emissiveIntensity: 0.25,
                });
                const slab = new THREE.Mesh(slabGeo, slabMat);
                slab.position.y = f * floorH;
                bGroup.add(slab);
            }
            // Roof perimeter crown
            const roofCrownGeo = new THREE.BoxGeometry(w + 0.06, 0.08, d + 0.06);
            const roofCrownMat = new THREE.MeshStandardMaterial({
                color: 0x334155,
                roughness: 0.4,
            });
            const roofCrown = new THREE.Mesh(roofCrownGeo, roofCrownMat);
            roofCrown.position.y = h + 0.04;
            bGroup.add(roofCrown);
            // Helipad on Clinical Tower
            let beacon;
            if (b.hasHelipad) {
                const heliGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.04, 24);
                const heliMat = new THREE.MeshStandardMaterial({
                    color: 0x0f172a,
                    emissive: 0x0d9488,
                    emissiveIntensity: 0.3,
                });
                const heli = new THREE.Mesh(heliGeo, heliMat);
                heli.position.y = h + 0.09;
                bGroup.add(heli);
                // Helipad beacon light
                const beaconGeo = new THREE.SphereGeometry(0.08, 12, 12);
                const beaconMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
                beacon = new THREE.Mesh(beaconGeo, beaconMat);
                beacon.position.set(0.4, h + 0.15, 0.4);
                bGroup.add(beacon);
            }
            scene.add(bGroup);
            buildingMeshes.push({
                id: b.id,
                group: bGroup,
                coreMesh: glassMesh,
                beaconMesh: beacon,
                baseY: 0,
            });
        });
        // Raycasting & Interaction
        const raycaster = new THREE.Raycaster();
        const mouse = new THREE.Vector2();
        const getIntersected = (e) => {
            const rect = renderer.domElement.getBoundingClientRect();
            mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
            raycaster.setFromCamera(mouse, camera);
            const targets = buildingMeshes.map((bm) => bm.coreMesh);
            const intersects = raycaster.intersectObjects(targets);
            if (intersects.length > 0) {
                return buildingMeshes.find((bm) => bm.coreMesh === intersects[0].object);
            }
            return null;
        };
        const handleClick = (e) => {
            const hit = getIntersected(e);
            if (hit) {
                onSelectZone(hit.id);
            }
        };
        const handleMouseMove = (e) => {
            const hit = getIntersected(e);
            if (hit) {
                const found = BUILDINGS.find((b) => b.id === hit.id);
                setHoveredName(found ? found.name : null);
                renderer.domElement.style.cursor = 'pointer';
            }
            else {
                setHoveredName(null);
                renderer.domElement.style.cursor = 'grab';
            }
        };
        const domElem = renderer.domElement;
        domElem.addEventListener('click', handleClick);
        domElem.addEventListener('mousemove', handleMouseMove);
        // Orbit Drag Interaction
        let isDragging = false;
        let prevMouseX = 0;
        let targetRotationY = 0.4;
        const handleMouseDown = (e) => {
            isDragging = true;
            prevMouseX = e.clientX;
        };
        const handleMouseUp = () => {
            isDragging = false;
        };
        const handleDragMove = (e) => {
            if (!isDragging)
                return;
            const deltaX = e.clientX - prevMouseX;
            prevMouseX = e.clientX;
            targetRotationY += deltaX * 0.006;
        };
        domElem.addEventListener('mousedown', handleMouseDown);
        window.addEventListener('mouseup', handleMouseUp);
        window.addEventListener('mousemove', handleDragMove);
        let animId;
        const timer = new THREE.Timer();
        const animate = (timestamp) => {
            animId = requestAnimationFrame(animate);
            timer.update(timestamp);
            const elapsedTime = timer.getElapsed();
            // Gentle auto-rotation unless dragging
            if (!isDragging) {
                targetRotationY += 0.0012;
            }
            scene.rotation.y += (targetRotationY - scene.rotation.y) * 0.08;
            const currentSelected = selectedRef.current;
            buildingMeshes.forEach((item) => {
                const isSelected = item.id === currentSelected;
                const targetY = isSelected ? 0.35 : 0;
                item.group.position.y += (targetY - item.group.position.y) * 0.12;
                const glassMat = item.coreMesh.material;
                glassMat.opacity = isSelected ? 0.95 : 0.65;
                glassMat.emissive = new THREE.Color(isSelected ? 0x14b8a6 : 0x000000);
                glassMat.emissiveIntensity = isSelected ? 0.35 : 0;
                if (item.beaconMesh) {
                    const s = Math.sin(elapsedTime * 6) > 0 ? 1 : 0.2;
                    item.beaconMesh.material.opacity = s;
                }
            });
            renderer.render(scene, camera);
        };
        animate();
        const handleResize = () => {
            if (!container)
                return;
            const w = container.clientWidth;
            const h = container.clientHeight;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
        };
        window.addEventListener('resize', handleResize);
        return () => {
            cancelAnimationFrame(animId);
            domElem.removeEventListener('click', handleClick);
            domElem.removeEventListener('mousemove', handleMouseMove);
            domElem.removeEventListener('mousedown', handleMouseDown);
            window.removeEventListener('mouseup', handleMouseUp);
            window.removeEventListener('mousemove', handleDragMove);
            window.removeEventListener('resize', handleResize);
            if (container && domElem)
                container.removeChild(domElem);
            renderer.dispose();
        };
    }, [onSelectZone]);
    return (<div className="relative w-full h-full min-h-[420px] flex items-center justify-center select-none">
      <div ref={containerRef} className="w-full h-full min-h-[420px]"/>

      {/* Floating Hover Badge */}
      {hoveredName && (<div className="absolute top-4 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white text-xs font-mono font-bold px-3 py-1 rounded-full border border-teal-500/50 shadow-lg pointer-events-none backdrop-blur-md">
          {hoveredName}
        </div>)}
    </div>);
};
export default Campus3DMap;
