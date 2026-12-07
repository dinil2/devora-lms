import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import type * as THREE from 'three';

function FloatingOrbitMesh() {
  const groupRef = useRef<THREE.Group | null>(null);
  const ringRef = useRef<THREE.Mesh | null>(null);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.14;
      groupRef.current.rotation.x = Math.sin(t * 0.35) * 0.15;
      groupRef.current.position.y = Math.sin(t * 0.6) * 0.14;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z -= delta * 0.1;
    }
  });

  return (
    <group ref={groupRef} position={[2.2, 0.1, -1]}>
      <mesh scale={1.9}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial
          color="#60A5FA"
          wireframe
          transparent
          opacity={0.18}
          roughness={0.4}
        />
      </mesh>
      <mesh ref={ringRef} rotation={[Math.PI / 3, 0.2, 0]} scale={2.55}>
        <torusGeometry args={[1, 0.012, 16, 80]} />
        <meshStandardMaterial
          color="#FACC15"
          transparent
          opacity={0.22}
        />
      </mesh>
    </group>
  );
}

function ParticleField() {
  const pointsRef = useRef<THREE.Points | null>(null);
  const positions = useMemo(() => {
    const count = 140;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 14;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 8;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 6;
    }
    return arr;
  }, []);

  useFrame((_state, delta) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y += delta * 0.025;
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={positions.length / 3}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial size={0.035} color="#93C5FD" transparent opacity={0.45} sizeAttenuation />
    </points>
  );
}

export default function TeaLeafCanvas() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-85" aria-hidden="true">
      <Canvas camera={{ position: [0, 0, 5.8], fov: 45 }} dpr={[1, 1.5]}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[5, 5, 5]} intensity={1.0} color="#60A5FA" />
        <FloatingOrbitMesh />
        <ParticleField />
      </Canvas>
    </div>
  );
}
