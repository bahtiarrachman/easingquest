# Ponytail — Agent/Skill Reference

> **Ponytail** adalah subagent/specialist dalam ekosistem Konoha untuk **generative 3D dan spatial synthesis**.
> Digunakan proaktif saat task match: `3d`, `3d model`, `generate 3d`, `mesh`, `glb`, `gltf`, `usdz`, `obj`, `stl`, `ply`, `blender`, `threejs`, `three.js`, `manifold`, `csg`, `spatial`, `texture`, `pbr`, `rendering`, `viewport`.

---

## Capabilities

| Area | Detail |
|------|--------|
| **3D Generation** | Mesh synthesis via Three.js/Manifold, CSG operations, procedural geometry |
| **Blender Integration** | Live Blender editing via MCP, Python API scripting, addon development |
| **Format Support** | GLB/GLTF, USDZ, OBJ, STL, PLY import/export |
| **PBR & Materials** | Physically-based rendering, texture baking, material optimization |
| **Spatial Computing** | Viewport manipulation, camera rigs, scene composition |
| **Animation** | Skeletal animation, morph targets, procedural animation |

---

## Relevance to Kantor Virtual Sinematik

| Task | Ponytail Role |
|------|---------------|
| **Character Models** | Generate/replace procedural capsules dengan GLB anime models |
| **Office Assets** | Create furniture, props, decor sebagai GLB optimized |
| **Environment** | Procedural building generation, modular room system |
| **Animation Pipeline** | Lip-sync morph targets, expression blending, pose library |
| **Asset Optimization** | Draco compression, texture atlasing, LOD generation |
| **Blender Workflow** | Author assets di Blender → export GLB → load di R3F |

---

## Usage Pattern (Konoha Workflow)

```bash
# Via Konoha orchestrator
/ponytail "generate anime-style office chair GLB with adjustable height, PBR materials, 2k textures"

# Direct subagent invocation
/ponytail "create modular wall panel system for 9-room office layout, export as GLB + manifest"
```

---

## Output Format

```json
{
  "assets": [
    {
      "name": "office_chair_v1",
      "format": "glb",
      "path": "public/assets/furniture/office_chair_v1.glb",
      "specs": {
        "triangles": 1240,
        "materials": 3,
        "textures": ["baseColor", "normal", "roughness", "metalness"],
        "animations": ["height_adjust", "swivel", "recline"],
        "dracoCompressed": true
      }
    }
  ],
  "manifest": "public/assets/furniture/manifest.json"
}
```

---

## Integration Points

| File | Integration |
|------|-------------|
| `src/scene/StaffCharacters.jsx` | Load GLB via `useLoader(GLTFLoader)` → replace procedural capsule |
| `src/scene/OfficeFurniture.jsx` | Load furniture GLBs → replace procedural boxes |
| `src/scene/OfficeWalls.jsx` | Modular wall panels as GLB instances |
| `vite.config.js` | Configure `@vitejs/plugin-glsl` untuk shader assets |
| `public/assets/` | Static GLB hosting dengan proper caching headers |

---

## Quality Gates (Kage Review)

- [ ] Triangle count < 5k per asset (mobile target)
- [ ] Draco compression applied
- [ ] Texture resolution ≤ 2048, power-of-2
- [ ] PBR metallic/roughness workflow
- [ ] No duplicate vertices/UVs
- [ ] Proper naming convention: `<category>_<name>_v<version>`
- [ ] Manifest.json dengan metadata lengkap

---

## Related Skills

- **yamanaka-skill** — Generative 3D specialist (alias untuk Ponytail)
- **motion-video** — Animation export, video rendering
- **visual** agent — UI/UX untuk 3D viewport