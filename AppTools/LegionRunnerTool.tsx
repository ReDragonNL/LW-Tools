import React, { useEffect, useRef, useState } from 'react';
import { AppMode } from '../types/types';

interface LegionRunnerToolProps {
    navigateTo: (mode: AppMode) => void;
}

export default function LegionRunnerTool({ navigateTo }: LegionRunnerToolProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [gameState, setGameState] = useState<'menu' | 'playing' | 'gameover' | 'victory'>('menu');
    const [score, setScore] = useState(0);
    const [squadSize, setSquadSize] = useState(1);
    const [level, setLevel] = useState(1);
    const [progress, setProgress] = useState(0);

    useEffect(() => {
        if (gameState !== 'playing') return;

        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let animationFrameId: number;
        let lastTime = performance.now();

        // --- Game State ---
        let cameraZ = 0;
        const speed = 20 + level * 2; // Increased speed
        let playerX = 0;
        let targetPlayerX = 0;
        let currentSquadSize = squadSize; // Keep squad size across levels if we wanted, but let's reset to 1 or keep it?
        let fireRateMultiplier = 1;
        let rpgCount = 0;
        // Actually, let's reset to 1 on game over, but keep it on victory?
        // The user says "grow your squad". Let's just reset to 1 on each level start for simplicity, or keep it.
        // Let's keep it to make it easier!
        // Wait, if they keep it, they can get huge. Let's just reset to 1.
        if (gameState === 'playing' && currentSquadSize === 0) currentSquadSize = 1;

        // Object Pooling for Soldiers
        const MAX_SOLDIERS = 500;
        const soldiers = Array.from({ length: MAX_SOLDIERS }, () => ({ active: false, x: 0, y: 0, z: 0, offsetX: 0, offsetZ: 0, isRpg: false }));
        
        const updateSoldiers = () => {
            let activeCount = 0;
            // Simple formation: concentric circles or grid
            const rows = Math.ceil(Math.sqrt(currentSquadSize));
            const cols = Math.ceil(currentSquadSize / rows);
            
            for (let i = 0; i < MAX_SOLDIERS; i++) {
                if (i < currentSquadSize) {
                    soldiers[i].active = true;
                    const r = Math.floor(i / cols);
                    const c = i % cols;
                    soldiers[i].offsetX = (c - cols / 2) * 0.5;
                    soldiers[i].offsetZ = -r * 0.5;
                    soldiers[i].isRpg = i < rpgCount; // First few soldiers get RPGs
                } else {
                    soldiers[i].active = false;
                }
            }
        };
        updateSoldiers();

        // Entities
        interface Gate {
            id: number;
            x: number;
            z: number;
            width: number;
            type: 'buff' | 'debuff';
            operation: string;
            value: number;
            active: boolean;
        }
        
        interface Obstacle {
            id: number;
            x: number;
            z: number;
            hp: number;
            maxHp: number;
            active: boolean;
            obsType?: 'wall' | 'barrier' | 'zombie';
            reward?: number;
            buffType?: 'faster_bullets' | 'rpg' | 'extra_soldier';
        }

        interface Projectile {
            x: number;
            y: number;
            z: number;
            vx: number;
            vz: number;
            active: boolean;
            isRpg?: boolean;
        }

        interface FloatingText {
            x: number;
            y: number;
            z: number;
            text: string;
            color: string;
            life: number;
            active: boolean;
        }

        let gates: Gate[] = [];
        let obstacles: Obstacle[] = [];
        const projectiles: Projectile[] = Array.from({ length: 100 }, () => ({ x: 0, y: 0, z: 0, vx: 0, vz: 0, active: false }));
        const floatingTexts: FloatingText[] = Array.from({ length: 20 }, () => ({ x: 0, y: 0, z: 0, text: '', color: '', life: 0, active: false }));

        const spawnFloatingText = (x: number, y: number, z: number, text: string, color: string) => {
            const ft = floatingTexts.find(f => !f.active);
            if (ft) {
                ft.active = true;
                ft.x = x;
                ft.y = y;
                ft.z = z;
                ft.text = text;
                ft.color = color;
                ft.life = 1.0; // 1 second
            }
        };

        // Reset Game State
        cameraZ = 0;
        playerX = 0;
        targetPlayerX = 0;
        // If starting from menu or gameover, reset squad. If from victory, keep it.
        // Actually, the effect runs on gameState change.
        // Let's just use the state squadSize.
        currentSquadSize = squadSize > 0 ? squadSize : 1;
        
        gates = [];
        obstacles = [];
        for (let p of projectiles) p.active = false;
        for (let ft of floatingTexts) ft.active = false;

        // Level Generation
        const levelLength = 10 + level * 5;
        
        const obstacleIndices: number[] = [];
        for (let i = 1; i <= levelLength; i++) {
            if (i % 2 !== 0) obstacleIndices.push(i);
        }
        
        // Pick exactly 2 indices for walls
        const wallIndices = new Set<number>();
        if (obstacleIndices.length >= 2) {
            const shuffled = [...obstacleIndices].sort(() => 0.5 - Math.random());
            wallIndices.add(shuffled[0]);
            wallIndices.add(shuffled[1]);
        } else if (obstacleIndices.length === 1) {
            wallIndices.add(obstacleIndices[0]);
        }

        for (let i = 1; i <= levelLength; i++) {
            const zPos = i * 40;
            if (i % 2 === 0) {
                // Add gates
                gates.push({
                    id: Math.random(),
                    x: -2,
                    z: zPos,
                    width: 3,
                    type: 'buff',
                    operation: '+',
                    value: 10 + level * 2,
                    active: true
                });
                gates.push({
                    id: Math.random(),
                    x: 2,
                    z: zPos,
                    width: 3,
                    type: 'debuff',
                    operation: '-',
                    value: 5 + Math.floor(level / 2),
                    active: true
                });
            } else {
                // 3 lanes: -2, 0, 2
                const lanes = [-2, 0, 2];
                const isWall = wallIndices.has(i);
                
                if (isWall) {
                    // Spawn 1 or 2 walls at this z
                    const numWalls = Math.random() > 0.5 ? 2 : 1;
                    const shuffledLanes = [...lanes].sort(() => 0.5 - Math.random());
                    for (let j = 0; j < numWalls; j++) {
                        obstacles.push({
                            id: Math.random(),
                            obsType: 'wall',
                            x: shuffledLanes[j],
                            z: zPos,
                            hp: -(10 + i * 2 + level * 5), // Start as negative (red)
                            maxHp: 10 + i * 2 + level * 5,
                            active: true
                        });
                    }
                } else {
                    const rand = Math.random();
                    if (rand > 0.6) {
                        // Barrier with buff
                        const buffTypes: ('faster_bullets' | 'rpg' | 'extra_soldier')[] = ['faster_bullets', 'rpg', 'extra_soldier'];
                        const buffType = buffTypes[Math.floor(Math.random() * buffTypes.length)];
                        const hp = Math.floor(Math.random() * 50) + 20; // 20 to 70 HP
                        const lane = lanes[Math.floor(Math.random() * lanes.length)];
                        obstacles.push({
                            id: Math.random(),
                            obsType: 'barrier',
                            x: lane,
                            z: zPos,
                            hp: hp,
                            maxHp: hp,
                            reward: buffType === 'extra_soldier' ? Math.floor(Math.random() * 3) + 1 : 0,
                            buffType: buffType,
                            active: true
                        });
                    } else {
                        // Zombies
                        const numZombies = Math.floor(Math.random() * 3) + 1;
                        for (let j = 0; j < numZombies; j++) {
                            const zLane = lanes[Math.floor(Math.random() * lanes.length)];
                            obstacles.push({
                                id: Math.random(),
                                obsType: 'zombie',
                                x: zLane,
                                z: zPos + (Math.random() - 0.5) * 10,
                                hp: 5 + level * 2,
                                maxHp: 5 + level * 2,
                                active: true
                            });
                        }
                    }
                }
            }
        }

        // Boss
        const boss = {
            z: (levelLength + 2) * 40,
            hp: 100 + level * 50,
            maxHp: 100 + level * 50,
            active: true
        };

        // Input
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'ArrowLeft' || e.key === 'a') targetPlayerX -= 2;
            if (e.key === 'ArrowRight' || e.key === 'd') targetPlayerX += 2;
            targetPlayerX = Math.max(-2.5, Math.min(2.5, targetPlayerX));
        };
        window.addEventListener('keydown', handleKeyDown);

        // Touch/Mouse Input
        let isDragging = false;
        let startX = 0;
        const handlePointerDown = (e: PointerEvent) => {
            isDragging = true;
            startX = e.clientX;
        };
        const handlePointerMove = (e: PointerEvent) => {
            if (!isDragging) return;
            const dx = e.clientX - startX;
            targetPlayerX += dx * 0.02;
            targetPlayerX = Math.max(-2.5, Math.min(2.5, targetPlayerX));
            startX = e.clientX;
        };
        const handlePointerUp = () => {
            isDragging = false;
        };
        canvas.addEventListener('pointerdown', handlePointerDown);
        window.addEventListener('pointermove', handlePointerMove);
        window.addEventListener('pointerup', handlePointerUp);

        let lastShootTime = 0;

        // --- Main Loop ---
        const loop = (time: number) => {
            const dt = (time - lastTime) / 1000;
            lastTime = time;

            // Update
            cameraZ += speed * dt;
            playerX += (targetPlayerX - playerX) * 10 * dt;

            // Update Zombies
            for (let obs of obstacles) {
                if (obs.active && obs.obsType === 'zombie') {
                    const dx = playerX - obs.x;
                    obs.x += Math.sign(dx) * 4 * dt; // Move left/right towards player
                    obs.z -= 15 * dt; // Run towards player faster
                    
                    // Attack blue (player)
                    if (obs.z < cameraZ + 8 && obs.z > cameraZ && Math.abs(obs.x - playerX) < 2) {
                        obs.active = false;
                        currentSquadSize -= 2; // Zombie eats 2 soldiers
                        spawnFloatingText(obs.x, 5, obs.z, `-2`, '#f87171');
                        if (currentSquadSize <= 0) {
                            setGameState('gameover');
                        } else {
                            updateSoldiers();
                            setSquadSize(currentSquadSize);
                        }
                    }
                }
            }

            // Shooting
            const currentFireRate = 200 / fireRateMultiplier; // Faster base fire rate
            if (time - lastShootTime > currentFireRate) {
                lastShootTime = time;
                
                // Find nearest zombie for targeting
                let nearestZombie: any = null;
                let minDist = Infinity;
                for (let obs of obstacles) {
                    if (obs.active && obs.obsType === 'zombie' && obs.z > cameraZ) {
                        const dist = obs.z - cameraZ;
                        if (dist < minDist && dist < 80) {
                            minDist = dist;
                            nearestZombie = obs;
                        }
                    }
                }

                // Spawn projectiles
                let pIndex = 0;
                for (let s of soldiers) {
                    if (s.active && pIndex < projectiles.length) {
                        let p = projectiles[pIndex];
                        p.active = true;
                        p.x = playerX + s.offsetX;
                        p.y = 1;
                        p.z = cameraZ + 5 + s.offsetZ;
                        p.isRpg = s.isRpg;
                        
                        // Target velocity
                        if (nearestZombie) {
                            const dx = nearestZombie.x - p.x;
                            const dz = nearestZombie.z - p.z;
                            const mag = Math.sqrt(dx*dx + dz*dz);
                            p.vx = (dx / mag) * 60;
                            p.vz = (dz / mag) * 60;
                        } else {
                            p.vx = 0;
                            p.vz = 60;
                        }
                        
                        pIndex++;
                    }
                }
            }

            // Update Projectiles
            for (let p of projectiles) {
                if (p.active) {
                    p.x += p.vx * dt;
                    p.z += p.vz * dt;
                    if (p.z > cameraZ + 80) p.active = false;

                    // Collision with obstacles
                    for (let obs of obstacles) {
                        const obsWidth = obs.obsType === 'wall' ? 1.0 : (obs.obsType === 'barrier' ? 1.0 : 0.5);
                        if (obs.active && p.z > obs.z - 1 && p.z < obs.z + 1 && Math.abs(p.x - obs.x) < obsWidth) {
                            const damage = p.isRpg ? 5 : 1;
                            if (obs.obsType === 'wall') {
                                obs.hp += damage; // Increase value when shot
                            } else if (obs.obsType === 'barrier') {
                                obs.hp -= damage;
                                if (obs.hp <= 0) {
                                    obs.active = false;
                                    if (obs.buffType === 'faster_bullets') {
                                        fireRateMultiplier += 0.5;
                                        spawnFloatingText(obs.x, 5, obs.z, `Fire Rate UP!`, '#fbbf24');
                                    } else if (obs.buffType === 'rpg') {
                                        rpgCount += 1;
                                        spawnFloatingText(obs.x, 5, obs.z, `RPG Acquired!`, '#fbbf24');
                                        updateSoldiers();
                                    } else if (obs.buffType === 'extra_soldier') {
                                        currentSquadSize += obs.reward || 1;
                                        spawnFloatingText(obs.x, 5, obs.z, `+${obs.reward}`, '#60a5fa');
                                        updateSoldiers();
                                        setSquadSize(currentSquadSize);
                                    }
                                }
                            } else if (obs.obsType === 'zombie') {
                                obs.hp -= damage;
                                if (obs.hp <= 0) {
                                    obs.active = false;
                                }
                            }
                            p.active = false;
                        }
                    }
                    
                    // Collision with boss
                    if (boss.active && p.z > boss.z - 2 && p.z < boss.z + 2) {
                        boss.hp -= 1;
                        p.active = false;
                        if (boss.hp <= 0) {
                            boss.active = false;
                            setGameState('victory');
                        }
                    }
                }
            }

            // Update Floating Texts
            for (let ft of floatingTexts) {
                if (ft.active) {
                    ft.life -= dt;
                    ft.y += 5 * dt; // Float up
                    if (ft.life <= 0) ft.active = false;
                }
            }

            // Collision with Gates
            const playerActualZ = cameraZ + 6; // Player is offset by 6 in Z
            for (let gate of gates) {
                if (gate.active && playerActualZ > gate.z - 1 && playerActualZ < gate.z + 1) {
                    if (Math.abs(playerX - gate.x) < gate.width / 2) {
                        gate.active = false;
                        let diff = 0;
                        if (gate.operation === '+') diff = gate.value;
                        if (gate.operation === '-') diff = -gate.value;
                        if (gate.operation === 'x') diff = currentSquadSize * gate.value - currentSquadSize;
                        if (gate.operation === '/') diff = Math.floor(currentSquadSize / gate.value) - currentSquadSize;
                        
                        currentSquadSize += diff;
                        spawnFloatingText(gate.x, 5, gate.z, `${diff > 0 ? '+' : ''}${diff}`, diff > 0 ? '#60a5fa' : '#f87171');
                        
                        if (currentSquadSize <= 0) {
                            setGameState('gameover');
                        } else {
                            updateSoldiers();
                            setSquadSize(currentSquadSize);
                        }
                    }
                }
            }

            // Collision with Obstacles
            for (let obs of obstacles) {
                const obsWidth = obs.obsType === 'wall' ? 1.0 : (obs.obsType === 'barrier' ? 1.0 : 0.5);
                if (obs.active && playerActualZ > obs.z - 1 && playerActualZ < obs.z + 1) {
                    if (Math.abs(playerX - obs.x) < obsWidth) {
                        if (obs.obsType === 'wall') {
                            currentSquadSize += obs.hp; // Add value (negative reduces, positive increases)
                            spawnFloatingText(obs.x, 5, obs.z, `${obs.hp > 0 ? '+' : ''}${obs.hp}`, obs.hp > 0 ? '#60a5fa' : '#f87171');
                        } else if (obs.obsType === 'barrier') {
                            const loss = Math.ceil(obs.hp / 2);
                            currentSquadSize -= loss;
                            spawnFloatingText(obs.x, 5, obs.z, `-${loss}`, '#f87171');
                        } else if (obs.obsType === 'zombie') {
                            const loss = Math.ceil(obs.hp);
                            currentSquadSize -= loss;
                            spawnFloatingText(obs.x, 5, obs.z, `-${loss}`, '#f87171');
                        }
                        obs.active = false;
                        if (currentSquadSize <= 0) {
                            setGameState('gameover');
                        } else {
                            updateSoldiers();
                            setSquadSize(currentSquadSize);
                        }
                    }
                }
            }

            // Render
            ctx.fillStyle = '#1e293b'; // Slate 800
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // 3D Perspective Projection
            const cx = canvas.width / 2;
            const fov = 15; // Field of view / scale factor
            const cameraY = canvas.height * 0.2; // Height of camera, proportional to screen
            const horizonY = canvas.height * 0.35; // Horizon line at 35% down the screen
            const playerZOffset = 6; // Player is further ahead of camera to be visible at bottom

            const project = (x: number, z: number) => {
                const dz = z - cameraZ;
                if (dz < 0.1) return null; // Behind camera
                const scale = fov / dz;
                return {
                    x: cx + x * 40 * scale,
                    y: horizonY + cameraY * scale,
                    scale: scale
                };
            };

            // Draw Ground Grid (Perspective)
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 1;
            
            // Vertical lines converging to horizon (6 tiles -> 7 lines: -3, -2, -1, 0, 1, 2, 3)
            for (let i = -3; i <= 3; i++) {
                const far = project(i, cameraZ + 100);
                const near = project(i, cameraZ + 0.2);
                if (far && near) {
                    ctx.beginPath();
                    ctx.moveTo(far.x, far.y);
                    ctx.lineTo(near.x, near.y);
                    ctx.stroke();
                }
            }
            
            // Horizontal lines moving towards camera
            const gridScale = 5;
            const zOffset = cameraZ % gridScale;
            for (let i = 0; i < 100; i += gridScale) {
                const z = cameraZ + i - zOffset;
                if (z <= cameraZ) continue;
                const left = project(-3, z);
                const right = project(3, z);
                if (left && right) {
                    ctx.beginPath();
                    ctx.moveTo(left.x, left.y);
                    ctx.lineTo(right.x, right.y);
                    ctx.stroke();
                }
            }

            // Sort entities by Z for proper rendering order
            const renderQueue: any[] = [];

            // Add Gates
            for (let gate of gates) {
                if (gate.active && gate.z > cameraZ && gate.z < cameraZ + 100) {
                    renderQueue.push({ type: 'gate', ...gate });
                }
            }

            // Add Obstacles
            for (let obs of obstacles) {
                if (obs.active && obs.z > cameraZ && obs.z < cameraZ + 100) {
                    renderQueue.push({ type: 'obstacle', ...obs });
                }
            }

            // Add Projectiles
            for (let p of projectiles) {
                if (p.active && p.z > cameraZ) {
                    renderQueue.push({ type: 'projectile', ...p });
                }
            }

            // Add Boss
            if (boss.active && boss.z > cameraZ && boss.z < cameraZ + 150) {
                renderQueue.push({ type: 'boss', ...boss });
            }

            // Add Soldiers
            for (let s of soldiers) {
                if (s.active) {
                    renderQueue.push({ type: 'soldier', x: playerX + s.offsetX, y: 0, z: cameraZ + playerZOffset + s.offsetZ, isRpg: s.isRpg });
                }
            }

            // Add Floating Texts
            for (let ft of floatingTexts) {
                if (ft.active && ft.z > cameraZ && ft.z < cameraZ + 100) {
                    renderQueue.push({ type: 'floating_text', ...ft });
                }
            }

            // Sort descending by Z
            renderQueue.sort((a, b) => b.z - a.z);

            // Draw Queue
            for (let item of renderQueue) {
                const p = project(item.x, item.z);
                if (!p) continue;

                if (item.type === 'gate') {
                    const w = item.width * 40 * p.scale;
                    const h = 60 * p.scale;
                    
                    ctx.fillStyle = item.type === 'buff' ? 'rgba(59, 130, 246, 0.5)' : 'rgba(239, 68, 68, 0.5)';
                    ctx.fillRect(p.x - w/2, p.y - h, w, h);
                    ctx.strokeStyle = item.type === 'buff' ? '#60a5fa' : '#f87171';
                    ctx.lineWidth = 4 * p.scale;
                    ctx.strokeRect(p.x - w/2, p.y - h, w, h);

                    ctx.fillStyle = '#ffffff';
                    ctx.font = `bold ${Math.max(10, 30 * p.scale)}px sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(`${item.operation}${item.value}`, p.x, p.y - h/2);
                } else if (item.type === 'obstacle') {
                    if (item.obsType === 'wall') {
                        // Draw as a wall (2 units wide)
                        const w = 80 * p.scale; // 2 units * 40 pixels/unit
                        const h = 60 * p.scale;
                        
                        const isPositive = item.hp > 0;
                        ctx.fillStyle = isPositive ? 'rgba(59, 130, 246, 0.8)' : 'rgba(239, 68, 68, 0.8)';
                        ctx.fillRect(p.x - w/2, p.y - h, w, h);
                        ctx.strokeStyle = isPositive ? '#60a5fa' : '#f87171';
                        ctx.lineWidth = Math.max(1, 4 * p.scale);
                        ctx.strokeRect(p.x - w/2, p.y - h, w, h);

                        ctx.fillStyle = '#ffffff';
                        ctx.font = `bold ${Math.max(10, 24 * p.scale)}px sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(`${item.hp > 0 ? '+' : ''}${item.hp}`, p.x, p.y - h/2);
                    } else if (item.obsType === 'zombie') {
                        // Zombie
                        ctx.fillStyle = '#ef4444'; // Red
                        ctx.beginPath();
                        ctx.arc(p.x, p.y - 10 * p.scale, Math.max(5, 18 * p.scale), 0, Math.PI * 2);
                        ctx.fill();
                        ctx.strokeStyle = '#7f1d1d'; // Dark red border
                        ctx.lineWidth = Math.max(2, 3 * p.scale);
                        ctx.stroke();
                        
                        // HP bar
                        const hpRatio = item.hp / item.maxHp;
                        ctx.fillStyle = '#ef4444';
                        ctx.fillRect(p.x - 10 * p.scale, p.y - 35 * p.scale, 20 * p.scale * hpRatio, 4 * p.scale);
                    } else {
                        // Barrier
                        const w = 80 * p.scale; // 2 units
                        const h = 60 * p.scale;
                        
                        ctx.fillStyle = 'rgba(71, 85, 105, 0.9)'; // Slate 600
                        ctx.fillRect(p.x - w/2, p.y - h, w, h);
                        ctx.strokeStyle = '#94a3b8';
                        ctx.lineWidth = Math.max(1, 4 * p.scale);
                        ctx.strokeRect(p.x - w/2, p.y - h, w, h);

                        ctx.fillStyle = '#ffffff';
                        ctx.font = `bold ${Math.max(8, 20 * p.scale)}px sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(`${item.hp} HP`, p.x, p.y - h/2 - 8 * p.scale);
                        
                        let buffText = '';
                        if (item.buffType === 'faster_bullets') buffText = 'Fire Rate++';
                        if (item.buffType === 'rpg') buffText = 'RPG';
                        if (item.buffType === 'extra_soldier') buffText = `+${item.reward} Soldiers`;
                        
                        ctx.fillStyle = '#fbbf24'; // Amber 400
                        ctx.font = `bold ${Math.max(6, 14 * p.scale)}px sans-serif`;
                        ctx.fillText(buffText, p.x, p.y - h/2 + 12 * p.scale);
                    }
                } else if (item.type === 'projectile') {
                    ctx.fillStyle = item.isRpg ? '#ef4444' : '#fbbf24';
                    ctx.beginPath();
                    ctx.arc(p.x, p.y - 10 * p.scale, Math.max(2, (item.isRpg ? 12 : 6) * p.scale), 0, Math.PI * 2);
                    ctx.fill();
                } else if (item.type === 'soldier') {
                    ctx.fillStyle = item.isRpg ? '#f59e0b' : '#60a5fa'; // Amber for RPG, Blue for normal
                    ctx.beginPath();
                    ctx.arc(p.x, p.y - 10 * p.scale, Math.max(5, 18 * p.scale), 0, Math.PI * 2); // Larger radius
                    ctx.fill();
                    ctx.strokeStyle = '#ffffff'; // White border for visibility
                    ctx.lineWidth = Math.max(2, 3 * p.scale);
                    ctx.stroke();
                } else if (item.type === 'boss') {
                    const w = 160 * p.scale;
                    const h = 160 * p.scale;
                    ctx.fillStyle = '#991b1b';
                    ctx.fillRect(p.x - w/2, p.y - h, w, h);
                    ctx.strokeStyle = '#f87171';
                    ctx.lineWidth = Math.max(2, 6 * p.scale);
                    ctx.strokeRect(p.x - w/2, p.y - h, w, h);
                    
                    ctx.fillStyle = '#ffffff';
                    ctx.font = `bold ${Math.max(12, 40 * p.scale)}px sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(`BOSS`, p.x, p.y - h/2 - 20 * p.scale);
                    ctx.fillText(`${item.hp}`, p.x, p.y - h/2 + 20 * p.scale);
                } else if (item.type === 'floating_text') {
                    ctx.fillStyle = item.color;
                    ctx.globalAlpha = item.life;
                    ctx.font = `bold ${Math.max(10, 32 * p.scale)}px sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    const floatOffset = (1 - item.life) * 50 * p.scale;
                    ctx.fillText(item.text, p.x, p.y - 20 * p.scale - floatOffset);
                    ctx.globalAlpha = 1.0;
                }
            }

            // Let React handle the UI overlay
            setProgress(Math.min(100, (cameraZ / boss.z) * 100));
            setSquadSize(currentSquadSize);

            if (gameState === 'playing') {
                animationFrameId = requestAnimationFrame(loop);
            }
        };

        animationFrameId = requestAnimationFrame(loop);

        return () => {
            cancelAnimationFrame(animationFrameId);
            window.removeEventListener('keydown', handleKeyDown);
            canvas.removeEventListener('pointerdown', handlePointerDown);
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerup', handlePointerUp);
        };
    }, [gameState]);

    return (
        <div className="flex flex-col h-full bg-[#020617] relative">
            <div className="absolute top-4 right-4 z-50">
                <button 
                    onClick={() => navigateTo('landing')}
                    className="w-10 h-10 bg-slate-900 border border-slate-700 text-white rounded-sm flex items-center justify-center hover:bg-red-600 transition-colors"
                >
                    <i className="fa-solid fa-xmark"></i>
                </button>
            </div>

            <div className="flex-1 relative">
                <canvas 
                    ref={canvasRef}
                    width={800}
                    height={600}
                    className="w-full h-full object-cover touch-none"
                />

                {/* UI Overlay */}
                {gameState === 'playing' && (
                    <div className="absolute top-4 left-4 pointer-events-none z-10 w-full max-w-[calc(100%-2rem)]">
                        <div className="bg-black/50 backdrop-blur-sm p-3 md:p-4 rounded-sm border border-white/10 shadow-xl flex flex-row items-center gap-3 md:gap-6 inline-flex">
                            <div className="text-white font-black text-sm md:text-xl drop-shadow-md whitespace-nowrap">Stage: {level}</div>
                            <div className="text-blue-400 font-bold text-sm md:text-xl drop-shadow-md whitespace-nowrap">Soldiers: {squadSize}</div>
                            <div className="w-24 md:w-48 h-3 md:h-4 bg-slate-800 rounded-full overflow-hidden border border-slate-700 shrink-0">
                                <div 
                                    className="h-full bg-blue-500 transition-all duration-100 ease-linear"
                                    style={{ width: `${progress}%` }}
                                />
                            </div>
                        </div>
                    </div>
                )}

                {gameState === 'menu' && (
                    <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center z-10">
                        <h1 className="text-6xl font-black text-white italic uppercase tracking-tighter mb-2 drop-shadow-[0_0_15px_rgba(220,38,38,0.8)]">
                            Legion <span className="text-red-600">Runner</span>
                        </h1>
                        <p className="text-slate-400 mb-8 uppercase tracking-widest text-sm font-bold">Grow your soldiers. Defeat the Boss.</p>
                        <button 
                            onClick={() => setGameState('playing')}
                            className="px-8 py-4 bg-red-600 hover:bg-red-500 text-white font-black uppercase tracking-widest rounded-sm shadow-[0_0_20px_rgba(220,38,38,0.5)] transition-all hover:scale-105"
                        >
                            Start Mission
                        </button>
                    </div>
                )}

                {gameState === 'gameover' && (
                    <div className="absolute inset-0 bg-red-900/90 flex flex-col items-center justify-center z-10">
                        <h1 className="text-6xl font-black text-white italic uppercase tracking-tighter mb-2">
                            Soldiers Wiped Out
                        </h1>
                        <button 
                            onClick={() => {
                                setSquadSize(1);
                                setLevel(1);
                                setGameState('playing');
                            }}
                            className="mt-8 px-8 py-4 bg-black hover:bg-slate-900 border border-red-500 text-white font-black uppercase tracking-widest rounded-sm transition-all hover:scale-105"
                        >
                            Try Again
                        </button>
                    </div>
                )}

                {gameState === 'victory' && (
                    <div className="absolute inset-0 bg-blue-900/90 flex flex-col items-center justify-center z-10">
                        <h1 className="text-6xl font-black text-white italic uppercase tracking-tighter mb-2">
                            Stage {level} Cleared!
                        </h1>
                        <p className="text-blue-200 mb-8 uppercase tracking-widest text-xl font-bold">Surviving Soldiers: {squadSize}</p>
                        <button 
                            onClick={() => {
                                setLevel(l => l + 1);
                                setGameState('playing');
                            }}
                            className="px-8 py-4 bg-blue-600 hover:bg-blue-500 text-white font-black uppercase tracking-widest rounded-sm shadow-[0_0_20px_rgba(59,130,246,0.5)] transition-all hover:scale-105"
                        >
                            Next Stage
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
