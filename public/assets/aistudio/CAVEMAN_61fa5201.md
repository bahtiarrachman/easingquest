# Caveman — Primitive Debugging & Reasoning Skill

> **Caveman** — Skill/agent untuk *primitive debugging*: "go back to basics", strip complexity, reproduce minimal case, verify assumptions. Digunakan saat stuck pada bug yang "impossible" atau error cryptic.

---

## Philosophy

> **"Fire good. Wheel good. Complex abstraction bad. See rock hit rock, learn."**

- Strip layers until it works
- One change at a time
- Verify each assumption
- No magic, only mechanics

---

## Caveman Debugging Protocol

### Phase 1: Isolate (Strip to Bone)

```bash
# 1. Disable ALL non-essential
# Stage.jsx → comment out everything except Canvas
# App.jsx → comment out all UI, keep only Canvas + Stage

# 2. Minimal scene
<Canvas>
  <mesh>
    <boxGeometry args={[1,1,1]} />
    <meshBasicMaterial color="red" />
  </mesh>
</Canvas>

# 3. Does red cube render? Yes → add one thing. No → check Canvas setup.
```

### Phase 2: Bisect (Divide & Conquer)

```
Error: "Cannot read properties of undefined (reading 'center')"

Suspects (in order):
1. MeshReflectorMaterial (OfficeFloor) ✓ FIXED
2. Custom shader uniforms (Atmosphere) ✓ FIXED
3. sunRef.getObjectByName (LightingRig) ✓ FIXED
4. AccumulativeShadows (Stage)
5. Environment (Stage)
6. StaffCharacters (procedural geometry)
7. OfficeWalls/OfficeFurniture (procedural)
8. CameraRig (no mesh)
9. Post-processing (EffectComposer)

Test: Disable each in Stage.jsx, reload, check console.
```

### Phase 3: Verify Assumptions (Caveman Check)

| Assumption | Test | Result |
|------------|------|--------|
| `geometry.computeBoundingSphere()` called? | `console.log(mesh.geometry.boundingSphere)` | ❌ Missing |
| `mesh.frustumCulled = false` helps? | Set on suspect mesh | Test |
| Error from drei component? | Check drei version vs three version | Check |
| Error from post-processing? | Disable EffectComposer | Test |
| Error from React 19 concurrent? | `<Canvas concurrent={false}>` | Test |

### Phase 4: Minimal Repro

```jsx
// MinimalRepro.jsx - paste into Codesandbox/Stackblitz
import { Canvas } from '@react-three/fiber';
import { EffectComposer, Bloom } from '@react-three/postprocessing';

export default function MinimalRepro() {
  return (
    <Canvas>
      <mesh>
        <boxGeometry args={[1,1,1]} />
        <meshStandardMaterial color="red" />
      </mesh>
      <EffectComposer>
        <Bloom />
      </EffectComposer>
    </Canvas>
  );
}
```

---

## Caveman Toolkit (Console Commands)

```javascript
// 1. Inspect all meshes in scene
scene.traverse(obj => {
  if (obj.isMesh) {
    console.log(obj.name, obj.uuid, {
      geometry: obj.geometry.type,
      boundingSphere: obj.geometry.boundingSphere,
      frustumCulled: obj.frustumCulled,
      material: obj.material?.type,
    });
  }
});

// 2. Find mesh without boundingSphere
scene.traverse(obj => {
  if (obj.isMesh && !obj.geometry.boundingSphere) {
    console.warn('NO BOUNDING SPHERE:', obj.name, obj.uuid);
    obj.geometry.computeBoundingSphere();
  }
});

// 3. Force frustum culling off globally
scene.traverse(obj => {
  if (obj.isMesh) obj.frustumCulled = false;
});

// 4. Check renderer info
console.log(renderer.info.render);

// 5. Pause on error (Chrome DevTools)
// Settings → Pause on caught exceptions
```

---

## Application to Current Bug

### Error: `Cannot read properties of undefined (reading 'center')`
**Stack:** `Sphere.copy → Frustum.intersectsObject → Mesh.intersectsFrustum → projectObject → WebGLRenderer.render`

### Caveman Diagnosis

| Step | Action | Result |
|------|--------|--------|
| 1 | Disable ALL scene components in Stage.jsx | Error persists |
| 2 | Disable LightingRig | Error persists |
| 3 | Disable CameraRig | Error persists |
| 4 | Disable EffectComposer | **Need to test** |
| 5 | Disable Canvas shadows | **Need to test** |
| 6 | Minimal Canvas only | **Need to test** |

### Current Status (Post-Summary)

```
✅ OfficeFloor: MeshReflectorMaterial → meshStandardMaterial
✅ Atmosphere: Custom shader → PointsMaterial
✅ LightingRig: getObjectByName → sunRef
✅ Reducer: Null guards added
❌ Frustum culling error persists with ALL components disabled
```

### Next Caveman Steps

```bash
# 1. Test minimal Canvas (no Stage, no post-processing)
#    → If error: Canvas/three.js version mismatch
#    → If no error: Add Stage.jsx back piece by piece

# 2. Test EffectComposer alone (no Stage children)
#    → Known issue: @react-three/postprocessing v3 + three v0.188

# 3. Check drei version compatibility
#    npm ls @react-three/drei three @react-three/fiber @react-three/postprocessing

# 4. Force computeBoundingSphere on ALL geometries in useEffect
useEffect(() => {
  scene.traverse(obj => {
    if (obj.isMesh && obj.geometry && !obj.geometry.boundingSphere) {
      obj.geometry.computeBoundingSphere();
    }
  });
}, [scene]);
```

---

## Caveman Anti-Patterns (What NOT to Do)

| Anti-Pattern | Why Bad | Caveman Way |
|--------------|---------|-------------|
| Add more try/catch | Hides root cause | Let it crash, read stack |
| Upgrade/downgrade packages randomly | Introduces new variables | Bisect versions systematically |
| Rewrite component from scratch | Loses working logic | Strip to minimal, add back |
| Search StackOverflow first | Context mismatch | Reproduce locally first |
| Assume "it's a three.js bug" | Rarely true | Prove with minimal repro |

---

## Caveman Checklist (Before Asking for Help)

- [ ] Minimal repro created (≤ 50 lines)
- [ ] All non-essential code disabled
- [ ] Console error captured (full stack)
- [ ] Package versions listed
- [ ] Browser/OS noted
- [ ] Steps to reproduce numbered
- [ ] What changed since last working noted

---

## Related Skills

- **systematic-debugging** — Structured debugging methodology
- **superior-debugging** — Advanced debugging techniques
- **kage-skill** — Architecture review (post-caveman)
- **antislop** — Clean up after caveman fixes

---

## Caveman Mantra

```
See error.
Strip code.
One change.
Test.
Repeat.
Fire good.
```