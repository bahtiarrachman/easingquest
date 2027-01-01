import * as THREE from 'three';
import { StaffMember } from '../types/easing';
import {
  addComicEdges,
  addHullOutline,
  COMIC_INK_COLOR,
  createComicOutlineMaterial,
  createComicToonMaterial,
} from './comicMaterials';
import {
  createContactShadowTexture,
  createMonitorTexture,
  createSignTexture,
  createWallPosterTexture,
  createWhiteboardTexture,
  ensureBounds,
} from './textures';

export function buildWorkstation(
  staff: StaffMember,
  shadowTex: THREE.CanvasTexture,
  gradientMap: THREE.DataTexture,
  bumpMap: THREE.CanvasTexture,
): THREE.Group {
  const group = new THREE.Group();
  group.name = `station-${staff.key}`;
  group.position.set(staff.deskPos[0], staff.deskPos[1], staff.deskPos[2]);
  group.rotation.y = staff.chairRotY;

  const woodMat = createComicToonMaterial({
    color: staff.isLead ? '#c9a97f' : '#dcc5a1',
    gradientMap,
    bumpMap,
    bumpScale: 0.015,
    hatchStrength: 0.34,
    rimStrength: 0.12,
  });
  const metalMat = createComicToonMaterial({
    color: '#3f4a5f',
    gradientMap,
    bumpMap,
    bumpScale: 0.01,
    hatchStrength: 0.38,
    rimStrength: 0.2,
  });
  const accentMat = createComicToonMaterial({
    color: staff.accentColor,
    gradientMap,
    bumpMap,
    bumpScale: 0.01,
    hatchStrength: 0.34,
    rimStrength: 0.18,
  });
  const fabricMat = createComicToonMaterial({
    color: '#46526b',
    gradientMap,
    bumpMap,
    bumpScale: 0.018,
    hatchStrength: 0.42,
    rimStrength: 0.14,
  });
  const propInkMat = createComicOutlineMaterial(0.008, COMIC_INK_COLOR);

  // Soft floor contact shadow
  const shadowPlane = new THREE.Mesh(
    ensureBounds(new THREE.PlaneGeometry(2.5, 2.2)),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.015, 0.18);
  group.add(shadowPlane);

  // Department rug with crisp inked border
  const rug = new THREE.Mesh(
    ensureBounds(new THREE.PlaneGeometry(2.15, 1.85)),
    new THREE.MeshBasicMaterial({
      color: staff.accentColor,
      transparent: true,
      opacity: 0.22,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.02, 0.25);
  group.add(rug);
  addComicEdges(rug, 10);

  // Desk tabletop (in front of character at +Z relative to chair)
  const deskW = staff.isLead ? 1.85 : staff.key === 'dev' ? 1.75 : 1.48;
  const deskTop = new THREE.Mesh(
    ensureBounds(new THREE.BoxGeometry(deskW, 0.065, 0.76)),
    woodMat,
  );
  deskTop.position.set(0, 0.75, 0.58);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  group.add(deskTop);
  addComicEdges(deskTop, 20, true, 0.009, propInkMat);

  // Modesty panel accent strip
  const panel = new THREE.Mesh(
    ensureBounds(new THREE.BoxGeometry(deskW - 0.16, 0.26, 0.04)),
    accentMat,
  );
  panel.position.set(0, 0.58, 0.92);
  panel.castShadow = true;
  group.add(panel);
  addComicEdges(panel, 20);

  // 4 steel desk legs with bold ink crease lines
  const legGeo = ensureBounds(new THREE.BoxGeometry(0.055, 0.74, 0.055));
  const lx = deskW / 2 - 0.1;
  const legs = [
    [-lx, 0.37, 0.28],
    [lx, 0.37, 0.28],
    [-lx, 0.37, 0.88],
    [lx, 0.37, 0.88],
  ];
  for (const [x, y, z] of legs) {
    const leg = new THREE.Mesh(legGeo, metalMat);
    leg.position.set(x, y, z);
    leg.castShadow = true;
    group.add(leg);
    addComicEdges(leg, 22);
  }

  // Monitors (Dual-monitor setup for Putri / dev!)
  const makeMonitor = (xOffset: number, rotY: number) => {
    const monGroup = new THREE.Group();
    monGroup.position.set(xOffset, 0.785, 0.72);
    monGroup.rotation.y = rotY;

    const base = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(0.18, 0.018, 0.14)), metalMat);
    base.position.set(0, 0.01, 0);
    addComicEdges(base, 22);
    const stem = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(0.045, 0.2, 0.035)), metalMat);
    stem.position.set(0, 0.1, -0.02);
    addComicEdges(stem, 22);
    const bezel = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(0.56, 0.34, 0.03)), metalMat);
    bezel.position.set(0, 0.26, 0);
    bezel.castShadow = true;
    addComicEdges(bezel, 22);

    const scrTex = createMonitorTexture(staff.key, staff.accentColor);
    const screen = new THREE.Mesh(
      ensureBounds(new THREE.PlaneGeometry(0.51, 0.29)),
      new THREE.MeshBasicMaterial({ map: scrTex }),
    );
    screen.position.set(0, 0.26, -0.017);
    screen.rotation.y = Math.PI; // Facing seated staff

    monGroup.add(base, stem, bezel, screen);
    return monGroup;
  };

  if (staff.key === 'dev') {
    const mLeft = makeMonitor(-0.58, -0.44);
    mLeft.position.set(-0.58, 0.785, 0.56);
    const mRight = makeMonitor(0.58, 0.44);
    mRight.position.set(0.58, 0.785, 0.56);
    group.add(mLeft, mRight);
  } else {
    const mSide = makeMonitor(0.46, 0.36);
    mSide.position.set(0.46, 0.785, 0.58);
    group.add(mSide);
  }

  // Keyboard & mouse pad
  const kb = new THREE.Mesh(
    ensureBounds(new THREE.BoxGeometry(0.42, 0.018, 0.14)),
    metalMat,
  );
  kb.position.set(0, 0.79, 0.42);
  group.add(kb);
  addComicEdges(kb, 22);

  // Ceramic coffee mug with hull outline
  const mug = new THREE.Mesh(
    ensureBounds(new THREE.CylinderGeometry(0.038, 0.034, 0.085, 10)),
    createComicToonMaterial({
      color: '#f8f4ec',
      gradientMap,
      bumpMap,
      bumpScale: 0.005,
      hatchStrength: 0.24,
      rimStrength: 0.22,
    }),
  );
  mug.position.set(deskW / 2 - 0.22, 0.825, 0.45);
  mug.castShadow = true;
  group.add(mug);
  addHullOutline(mug, 0.006, propInkMat);

  // Warm desk lamp
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-deskW / 2 + 0.2, 0.785, 0.65);
  const lBase = new THREE.Mesh(
    ensureBounds(new THREE.CylinderGeometry(0.065, 0.075, 0.025, 12)),
    metalMat,
  );
  const lArm = new THREE.Mesh(
    ensureBounds(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8)),
    metalMat,
  );
  lArm.position.set(0.04, 0.16, 0);
  lArm.rotation.z = -0.24;
  const lShade = new THREE.Mesh(
    ensureBounds(new THREE.ConeGeometry(0.085, 0.11, 12, 1, true)),
    createComicToonMaterial({
      color: staff.accentColor,
      gradientMap,
      side: THREE.DoubleSide,
      hatchStrength: 0.28,
      rimStrength: 0.2,
    }),
  );
  lShade.position.set(0.09, 0.31, 0);
  lShade.rotation.z = 0.4;
  const lBulb = new THREE.Mesh(
    ensureBounds(new THREE.SphereGeometry(0.032, 8, 8)),
    new THREE.MeshBasicMaterial({ color: '#ffebb3' }),
  );
  lBulb.position.set(0.09, 0.275, 0);
  lampGroup.add(lBase, lArm, lShade, lBulb);
  addHullOutline(lBase, 0.006, propInkMat);
  addComicEdges(lShade, 30);
  group.add(lampGroup);

  // Ergonomic swivel chair
  const chair = new THREE.Group();
  chair.position.set(0, 0, -0.02);
  const cStem = new THREE.Mesh(
    ensureBounds(new THREE.CylinderGeometry(0.03, 0.035, 0.42, 10)),
    metalMat,
  );
  cStem.position.set(0, 0.22, 0);
  const cBase = new THREE.Mesh(
    ensureBounds(new THREE.CylinderGeometry(0.28, 0.3, 0.03, 5)),
    metalMat,
  );
  cBase.position.set(0, 0.04, 0);
  const seat = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(0.48, 0.075, 0.46)), fabricMat);
  seat.position.set(0, 0.44, 0.02);
  seat.castShadow = true;
  const backRest = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(0.44, 0.52, 0.065)), accentMat);
  backRest.position.set(0, 0.72, -0.2);
  backRest.rotation.x = -0.08;
  backRest.castShadow = true;
  chair.add(cStem, cBase, seat, backRest);
  addHullOutline(cStem, 0.006, propInkMat);
  addComicEdges(cBase, 22);
  addComicEdges(seat, 20, true, 0.008, propInkMat);
  addComicEdges(backRest, 20, true, 0.009, propInkMat);
  group.add(chair);

  // Personalized studio props per role (inspired by room layout guide)
  const paperPropMat = createComicToonMaterial({
    color: '#fbf6ec',
    gradientMap,
    bumpMap,
    bumpScale: 0.005,
    hatchStrength: 0.22,
    rimStrength: 0.12,
  });
  const propX = staff.key === 'dev' ? 0 : -deskW / 2 + 0.38;
  if (staff.key === 'supervisor') {
    // Stacked project folders + crisp nameplate facing camera
    const folderA = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(0.24, 0.032, 0.3)), accentMat);
    folderA.position.set(propX, 0.8, 0.44);
    folderA.rotation.y = 0.12;
    const folderB = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(0.23, 0.025, 0.28)), paperPropMat);
    folderB.position.set(propX + 0.015, 0.828, 0.45);
    folderB.rotation.y = -0.06;
    const nameplate = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(0.28, 0.065, 0.035)), accentMat);
    nameplate.position.set(-0.28, 0.815, 0.86);
    nameplate.rotation.x = -0.2;
    group.add(folderA, folderB, nameplate);
    addComicEdges(folderA, 22);
    addComicEdges(folderB, 22);
    addComicEdges(nameplate, 22, true, 0.006, propInkMat);
  } else if (staff.key === 'script') {
    // Colorful script binder stack
    const colors = ['#e0764f', '#f2e8d5', '#c85a3a'];
    colors.forEach((c, i) => {
      const book = new THREE.Mesh(
        ensureBounds(new THREE.BoxGeometry(0.24, 0.035, 0.32)),
        createComicToonMaterial({ color: c, gradientMap, hatchStrength: 0.28 }),
      );
      book.position.set(propX, 0.802 + i * 0.036, 0.42);
      book.rotation.y = (i - 1) * 0.14;
      group.add(book);
      addComicEdges(book, 22);
    });
  } else if (staff.key === 'character' || staff.key === 'animator' || staff.key === 'ux') {
    // Angled drawing / wireframe tablet beside keyboard
    const tablet = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(0.32, 0.018, 0.22)), metalMat);
    tablet.position.set(propX + 0.04, 0.805, 0.42);
    tablet.rotation.x = 0.2;
    tablet.rotation.y = 0.22;
    const tabScr = new THREE.Mesh(
      ensureBounds(new THREE.PlaneGeometry(0.28, 0.18)),
      new THREE.MeshBasicMaterial({ color: staff.accentColor }),
    );
    tabScr.rotation.x = -Math.PI / 2 + 0.2;
    tabScr.position.set(propX + 0.04, 0.816, 0.418);
    tabScr.rotation.z = -0.22;
    group.add(tablet, tabScr);
    addComicEdges(tablet, 22);
  } else if (staff.key === 'storyboard') {
    // Mini pinned storyboard sheet card stand
    const board = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(0.32, 0.2, 0.02)), paperPropMat);
    board.position.set(propX + 0.02, 0.89, 0.56);
    board.rotation.y = 0.32;
    const pin = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(0.08, 0.05, 0.012)), accentMat);
    pin.position.set(propX - 0.04, 0.92, 0.58);
    pin.rotation.y = 0.32;
    group.add(board, pin);
    addComicEdges(board, 20, true, 0.006, propInkMat);
  } else if (staff.key === 'designer') {
    // Fanned color swatch cards
    const swatches = ['#e0764f', '#2a9d8f', '#e9c46a', '#457b9d'];
    swatches.forEach((c, i) => {
      const card = new THREE.Mesh(
        ensureBounds(new THREE.BoxGeometry(0.09, 0.012, 0.2)),
        createComicToonMaterial({ color: c, gradientMap, hatchStrength: 0.2 }),
      );
      card.position.set(propX + i * 0.045, 0.79 + i * 0.006, 0.42);
      card.rotation.y = (i - 1.5) * 0.22;
      group.add(card);
      addComicEdges(card, 22);
    });
  } else if (staff.key === 'copy') {
    // Open lined notebook
    const cover = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(0.28, 0.018, 0.2)), accentMat);
    cover.position.set(propX + 0.04, 0.794, 0.42);
    cover.rotation.y = -0.18;
    const page = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(0.25, 0.016, 0.17)), paperPropMat);
    page.position.set(propX + 0.04, 0.808, 0.42);
    page.rotation.y = -0.18;
    group.add(cover, page);
    addComicEdges(cover, 22);
    addComicEdges(page, 22);
  }

  return group;
}

export function buildPottedPlant(
  scale: number,
  gradientMap: THREE.DataTexture,
  bumpMap: THREE.CanvasTexture,
): THREE.Group {
  const g = new THREE.Group();
  const potMat = createComicToonMaterial({
    color: '#c98863',
    gradientMap,
    bumpMap,
    bumpScale: 0.015,
    hatchStrength: 0.36,
    rimStrength: 0.16,
  });
  const soilMat = createComicToonMaterial({
    color: '#4e3b2e',
    gradientMap,
    hatchStrength: 0.3,
  });
  const leafMat = createComicToonMaterial({
    color: '#538a59',
    gradientMap,
    bumpMap,
    bumpScale: 0.01,
    side: THREE.DoubleSide,
    hatchStrength: 0.3,
    rimStrength: 0.22,
  });
  const inkMat = createComicOutlineMaterial(0.01, COMIC_INK_COLOR);

  const pot = new THREE.Mesh(ensureBounds(new THREE.CylinderGeometry(0.22, 0.16, 0.34, 12)), potMat);
  pot.position.y = 0.17;
  pot.castShadow = true;
  const soil = new THREE.Mesh(ensureBounds(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 12)), soilMat);
  soil.position.y = 0.33;
  g.add(pot, soil);
  addHullOutline(pot, 0.01, inkMat);

  const leafGeo = ensureBounds(new THREE.SphereGeometry(0.18, 8, 6));
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.scale.set(0.75, 1.85, 0.22);
    leaf.position.set(Math.cos(ang) * 0.13, 0.58 + (i % 2) * 0.14, Math.sin(ang) * 0.13);
    leaf.rotation.y = -ang + Math.PI / 2;
    leaf.rotation.x = 0.45;
    leaf.castShadow = true;
    g.add(leaf);
    addHullOutline(leaf, 0.012, inkMat);
  }
  g.scale.setScalar(scale);
  return g;
}

export function buildOfficeShell(
  staffList: StaffMember[],
  gradientMap: THREE.DataTexture,
  bumpMap: THREE.CanvasTexture,
): {
  group: THREE.Group;
  skyMesh: THREE.Mesh;
  godRays: THREE.Mesh[];
  puddleRings: THREE.Mesh[];
  shadowTex: THREE.CanvasTexture;
} {
  const group = new THREE.Group();
  const shadowTex = createContactShadowTexture();

  const wallMat = createComicToonMaterial({
    color: '#efe7d8',
    gradientMap,
    bumpMap,
    bumpScale: 0.016,
    hatchStrength: 0.22,
    rimStrength: 0.04,
  });
  const trimWoodMat = createComicToonMaterial({
    color: '#bc986c',
    gradientMap,
    bumpMap,
    bumpScale: 0.018,
    hatchStrength: 0.32,
    rimStrength: 0.1,
  });
  const darkFrameMat = createComicToonMaterial({
    color: '#343e52',
    gradientMap,
    bumpMap,
    bumpScale: 0.01,
    hatchStrength: 0.36,
    rimStrength: 0.12,
  });

  // Back panoramic window wall
  const backLower = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(19, 1.1, 0.35)), wallMat);
  backLower.position.set(0, 0.55, -5.8);
  backLower.receiveShadow = true;
  group.add(backLower);
  addComicEdges(backLower, 22);

  const backTop = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(19, 1.0, 0.35)), wallMat);
  backTop.position.set(0, 5.4, -5.8);
  group.add(backTop);
  addComicEdges(backTop, 22);

  // Window mullions with bold ink creases
  for (let x = -8.4; x <= 8.4; x += 2.8) {
    const mullion = new THREE.Mesh(
      ensureBounds(new THREE.BoxGeometry(0.18, 4.0, 0.24)),
      darkFrameMat,
    );
    mullion.position.set(x, 3.05, -5.75);
    mullion.castShadow = true;
    group.add(mullion);
    addComicEdges(mullion, 22);
  }
  const sill = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(18.8, 0.1, 0.44)), trimWoodMat);
  sill.position.set(0, 1.12, -5.75);
  group.add(sill);
  addComicEdges(sill, 22);

  // Exterior sky backdrop plane
  const skyMesh = new THREE.Mesh(
    ensureBounds(new THREE.PlaneGeometry(28, 12)),
    new THREE.MeshBasicMaterial({ color: '#8ab8df' }),
  );
  skyMesh.position.set(0, 3.6, -7.8);
  group.add(skyMesh);

  // Side walls
  const leftWall = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(0.35, 6, 15)), wallMat);
  leftWall.position.set(-9.2, 3, 1.2);
  leftWall.receiveShadow = true;
  group.add(leftWall);
  addComicEdges(leftWall, 22);

  const rightWall = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(0.35, 6, 15)), wallMat);
  rightWall.position.set(9.2, 3, 1.2);
  rightWall.receiveShadow = true;
  group.add(rightWall);
  addComicEdges(rightWall, 22);

  // Accent wooden slats with ink outlines
  for (let z = -4.2; z <= 3.8; z += 0.65) {
    const lSlat = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(0.08, 3.4, 0.14)), trimWoodMat);
    lSlat.position.set(-8.98, 2.2, z);
    group.add(lSlat);
    addComicEdges(lSlat, 24);
    const rSlat = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(0.08, 3.4, 0.14)), trimWoodMat);
    rSlat.position.set(8.98, 2.2, z);
    group.add(rSlat);
    addComicEdges(rSlat, 24);
  }

  // Studio sign & whiteboards on walls
  const logoSign = new THREE.Mesh(
    ensureBounds(new THREE.PlaneGeometry(3.2, 1.15)),
    new THREE.MeshBasicMaterial({
      map: createSignTexture('EasingQuest', 'Kantor Virtual Komik AI', '#0f766e'),
    }),
  );
  logoSign.position.set(0, 4.95, -5.58);
  group.add(logoSign);
  addComicEdges(logoSign, 10);

  const leftBoard = new THREE.Mesh(
    ensureBounds(new THREE.PlaneGeometry(3.0, 1.85)),
    new THREE.MeshBasicMaterial({
      map: createWhiteboardTexture(
        'Alur Cerita & Naskah',
        ['Hook 3 detik awal', 'Konsistensi karakter', 'Dialog hangat alami', 'Cliffhanger episode'],
        '#e0764f',
      ),
    }),
  );
  leftBoard.position.set(-8.96, 2.45, -1.6);
  leftBoard.rotation.y = Math.PI / 2;
  group.add(leftBoard);
  addComicEdges(leftBoard, 10);

  const rightBoard = new THREE.Mesh(
    ensureBounds(new THREE.PlaneGeometry(3.0, 1.85)),
    new THREE.MeshBasicMaterial({
      map: createWhiteboardTexture(
        'Arsitektur Produk & Web',
        ['Struktur halaman jelas', 'Mobile-first responsif', 'Hemat token & cepat', 'Label AI transparan'],
        '#3d5a80',
      ),
    }),
  );
  rightBoard.position.set(8.96, 2.45, -1.6);
  rightBoard.rotation.y = -Math.PI / 2;
  group.add(rightBoard);
  addComicEdges(rightBoard, 10);

  // Graphic-novel wall posters
  const posterL = new THREE.Mesh(
    ensureBounds(new THREE.PlaneGeometry(1.1, 1.55)),
    new THREE.MeshBasicMaterial({
      map: createWallPosterTexture('SERI EP.01', '#e0764f', '#2a9d8f'),
    }),
  );
  posterL.position.set(-8.96, 2.45, 2.2);
  posterL.rotation.y = Math.PI / 2;
  group.add(posterL);
  addComicEdges(posterL, 10);

  const posterR = new THREE.Mesh(
    ensureBounds(new THREE.PlaneGeometry(1.1, 1.55)),
    new THREE.MeshBasicMaterial({
      map: createWallPosterTexture('AI STUDIO', '#8e6ccf', '#3d5a80'),
    }),
  );
  posterR.position.set(8.96, 2.45, 2.2);
  posterR.rotation.y = -Math.PI / 2;
  group.add(posterR);
  addComicEdges(posterR, 10);

  // Ceiling wooden beams & pendant lamps
  for (let z = -3.8; z <= 3.6; z += 3.6) {
    const beam = new THREE.Mesh(ensureBounds(new THREE.BoxGeometry(18.6, 0.28, 0.26)), trimWoodMat);
    beam.position.set(0, 5.55, z);
    group.add(beam);
    addComicEdges(beam, 22);
  }
  const pendantInkMat = createComicOutlineMaterial(0.012, COMIC_INK_COLOR);
  const pendantPositions: Array<[number, number]> = [
    [-4.8, -1.8],
    [0, -1.8],
    [4.8, -1.8],
    [-3.2, 2.4],
    [3.2, 2.4],
  ];
  for (const [px, pz] of pendantPositions) {
    const cord = new THREE.Mesh(
      ensureBounds(new THREE.CylinderGeometry(0.012, 0.012, 1.45, 6)),
      darkFrameMat,
    );
    cord.position.set(px, 4.9, pz);
    const shade = new THREE.Mesh(
      ensureBounds(new THREE.ConeGeometry(0.32, 0.2, 14, 1, true)),
      createComicToonMaterial({
        color: '#465066',
        gradientMap,
        side: THREE.DoubleSide,
        hatchStrength: 0.32,
      }),
    );
    shade.position.set(px, 4.18, pz);
    const glow = new THREE.Mesh(
      ensureBounds(new THREE.SphereGeometry(0.09, 10, 10)),
      new THREE.MeshBasicMaterial({ color: '#ffebb3' }),
    );
    glow.position.set(px, 4.1, pz);
    group.add(cord, shade, glow);
    addHullOutline(shade, 0.012, pendantInkMat);
  }

  // Decorative studio plants
  const plantSpots: Array<[number, number, number]> = [
    [-7.9, -4.6, 1.25],
    [7.9, -4.6, 1.2],
    [-7.8, 4.0, 1.05],
    [7.8, 4.0, 1.1],
    [-1.9, -4.8, 0.9],
    [1.9, -4.8, 0.9],
  ];
  for (const [px, pz, sc] of plantSpots) {
    const p = buildPottedPlant(sc, gradientMap, bumpMap);
    p.position.set(px, 0, pz);
    group.add(p);
  }

  // Volumetric graphic light shafts
  const godRays: THREE.Mesh[] = [];
  const rayMat = new THREE.MeshBasicMaterial({
    color: '#fff2cf',
    transparent: true,
    opacity: 0.045,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const rx of [-4.2, 0, 4.2]) {
    const ray = new THREE.Mesh(
      ensureBounds(new THREE.CylinderGeometry(0.95, 2.45, 7.6, 16, 1, true)),
      rayMat.clone(),
    );
    ray.position.set(rx, 2.5, -2.5);
    ray.rotation.x = 0.56;
    ray.rotation.z = -0.14;
    group.add(ray);
    godRays.push(ray);
  }

  // Animated floor puddle ripple rings
  const puddleRings: THREE.Mesh[] = [];
  const ringSpots: Array<[number, number]> = [
    [-3.6, 0.2],
    [1.8, 0.4],
    [0.0, -0.3],
    [4.4, -0.1],
  ];
  for (const [px, pz] of ringSpots) {
    const rMesh = new THREE.Mesh(
      ensureBounds(new THREE.RingGeometry(0.18, 0.21, 24)),
      new THREE.MeshBasicMaterial({
        color: '#dbeafe',
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    rMesh.rotation.x = -Math.PI / 2;
    rMesh.position.set(px, 0.018, pz);
    group.add(rMesh);
    puddleRings.push(rMesh);
  }

  // Reserve plaques
  for (const s of staffList) {
    const plaque = new THREE.Mesh(
      ensureBounds(new THREE.PlaneGeometry(0.76, 0.22)),
      new THREE.MeshBasicMaterial({
        color: s.accentColor,
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
      }),
    );
    plaque.position.set(s.deskPos[0], 1.88, s.deskPos[2] - 0.15);
    plaque.visible = false;
    group.add(plaque);
  }

  return { group, skyMesh, godRays, puddleRings, shadowTex };
}
