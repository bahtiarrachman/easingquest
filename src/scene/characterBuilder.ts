import * as THREE from 'three';
import { StaffMember } from '../types/easing';
import {
  addHullOutline,
  COMIC_INK_COLOR,
  createComicOutlineMaterial,
  createComicToonMaterial,
} from './comicMaterials';
import { ensureBounds } from './textures';

export interface AnimatedStaffRig {
  key: StaffMember['key'];
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  mouth: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  indicatorRing: THREE.Mesh;
  baseY: number;
  blinkTimer: number;
  blinkOffset: number;
  accentColor: string;
}

export function buildStaffCharacter(
  staff: StaffMember,
  gradientMap: THREE.DataTexture,
  bumpMap: THREE.CanvasTexture,
  index: number,
): AnimatedStaffRig {
  const root = new THREE.Group();
  root.name = `staff-${staff.key}`;
  root.userData = { staffKey: staff.key };

  const isHijabSyari = staff.attire === 'hijab_syari';
  const isCasualLongHair = staff.attire === 'casual_long_hair';

  const skinMat = createComicToonMaterial({
    color: staff.skinTone,
    gradientMap,
    bumpMap,
    bumpScale: 0.005,
    hatchStrength: 0.22,
    rimStrength: 0.16,
  });
  // Slight emissive lift guarantees rich graphic-novel hair never crushes dead black
  const hairMat = createComicToonMaterial({
    color: staff.hairColor,
    gradientMap,
    bumpMap,
    bumpScale: 0.014,
    emissive: staff.hairColor,
    emissiveIntensity: 0.12,
    hatchStrength: 0.36,
    rimStrength: 0.24,
  });
  const outfitMat = createComicToonMaterial({
    color: staff.outfitColor,
    gradientMap,
    bumpMap,
    bumpScale: 0.013,
    hatchStrength: 0.36,
    rimStrength: 0.16,
  });
  const hijabColor = staff.hijabColor || '#e5d8f0';
  const hijabMat = createComicToonMaterial({
    color: hijabColor,
    gradientMap,
    bumpMap,
    bumpScale: 0.012,
    emissive: hijabColor,
    emissiveIntensity: 0.05,
    hatchStrength: 0.28,
    rimStrength: 0.18,
    side: THREE.DoubleSide,
  });
  const ciputMat = createComicToonMaterial({
    color: staff.outfitColor,
    gradientMap,
    hatchStrength: 0.3,
    rimStrength: 0.08,
  });
  const shirtMat = createComicToonMaterial({
    color: '#fbf7ee',
    gradientMap,
    bumpMap,
    bumpScale: 0.006,
    hatchStrength: 0.24,
    rimStrength: 0.1,
  });
  // Lifted slate-indigo pants so black ink outlines read crisply around legs
  const pantsMat = createComicToonMaterial({
    color: isCasualLongHair ? '#334866' : '#3c4760',
    gradientMap,
    bumpMap,
    bumpScale: 0.01,
    hatchStrength: 0.42,
    rimStrength: 0.14,
  });
  const accentMat = createComicToonMaterial({
    color: staff.accentColor,
    gradientMap,
    bumpMap,
    bumpScale: 0.008,
    hatchStrength: 0.32,
    rimStrength: 0.18,
  });
  const shoeMat = createComicToonMaterial({
    color: '#363e52',
    gradientMap,
    hatchStrength: 0.35,
    rimStrength: 0.12,
  });
  const darkMat = new THREE.MeshBasicMaterial({ color: COMIC_INK_COLOR });
  const eyeShineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const blushMat = new THREE.MeshBasicMaterial({
    color: '#ef8f86',
    transparent: true,
    opacity: 0.38,
  });
  const mouthMat = new THREE.MeshBasicMaterial({ color: '#ad494c' });

  // Shared uniform-thickness normal-extruded black ink outline materials
  const bodyInkMat = createComicOutlineMaterial(0.011, COMIC_INK_COLOR);
  const headInkMat = createComicOutlineMaterial(0.012, COMIC_INK_COLOR);
  const detailInkMat = createComicOutlineMaterial(0.008, COMIC_INK_COLOR);

  // ---------------- LOWER BODY (BY ATTIRE) ----------------
  if (isHijabSyari) {
    // Flowing modest gamis skirt draping cleanly over seated lap down to ankles
    const lapDrape = new THREE.Mesh(
      ensureBounds(new THREE.BoxGeometry(0.41, 0.16, 0.38)),
      outfitMat,
    );
    lapDrape.position.set(0, 0.47, 0.12);
    lapDrape.castShadow = true;
    lapDrape.receiveShadow = true;
    root.add(lapDrape);
    addHullOutline(lapDrape, 0.011, bodyInkMat);

    const gamisSkirt = new THREE.Mesh(
      ensureBounds(new THREE.CylinderGeometry(0.195, 0.285, 0.48, 16)),
      outfitMat,
    );
    gamisSkirt.scale.set(1.06, 1.0, 0.72);
    gamisSkirt.position.set(0, 0.26, 0.25);
    gamisSkirt.rotation.x = 0.08;
    gamisSkirt.castShadow = true;
    gamisSkirt.receiveShadow = true;
    root.add(gamisSkirt);
    addHullOutline(gamisSkirt, 0.012, bodyInkMat);

    // Subtle decorative hem band near bottom of gamis
    const hemBand = new THREE.Mesh(
      ensureBounds(new THREE.CylinderGeometry(0.278, 0.292, 0.045, 16)),
      accentMat,
    );
    hemBand.scale.set(1.06, 1.0, 0.73);
    hemBand.position.set(0, 0.06, 0.265);
    root.add(hemBand);
    addHullOutline(hemBand, 0.007, detailInkMat);
  } else {
    // Tailored trousers for men (and smart casual trousers for Putri)
    const thighGeo = ensureBounds(new THREE.CapsuleGeometry(0.075, 0.24, 6, 10));
    const leftThigh = new THREE.Mesh(thighGeo, pantsMat);
    leftThigh.rotation.x = Math.PI / 2;
    leftThigh.position.set(-0.1, 0.49, 0.14);
    leftThigh.castShadow = true;
    root.add(leftThigh);
    addHullOutline(leftThigh, 0.011, bodyInkMat);

    const rightThigh = new THREE.Mesh(thighGeo, pantsMat);
    rightThigh.rotation.x = Math.PI / 2;
    rightThigh.position.set(0.1, 0.49, 0.14);
    rightThigh.castShadow = true;
    root.add(rightThigh);
    addHullOutline(rightThigh, 0.011, bodyInkMat);

    const shinGeo = ensureBounds(new THREE.CapsuleGeometry(0.065, 0.26, 6, 10));
    const leftShin = new THREE.Mesh(shinGeo, pantsMat);
    leftShin.position.set(-0.1, 0.25, 0.27);
    leftShin.castShadow = true;
    root.add(leftShin);
    addHullOutline(leftShin, 0.01, bodyInkMat);

    const rightShin = new THREE.Mesh(shinGeo, pantsMat);
    rightShin.position.set(0.1, 0.25, 0.27);
    rightShin.castShadow = true;
    root.add(rightShin);
    addHullOutline(rightShin, 0.01, bodyInkMat);
  }

  // Shoes (peeking neatly beneath gamis hem or under trousers)
  const shoeGeo = ensureBounds(new THREE.BoxGeometry(0.11, 0.07, 0.17));
  const shoeZ = isHijabSyari ? 0.34 : 0.31;
  const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.position.set(-0.1, 0.038, shoeZ);
  root.add(leftShoe);
  addHullOutline(leftShoe, 0.008, detailInkMat);

  const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.position.set(0.1, 0.038, shoeZ);
  root.add(rightShoe);
  addHullOutline(rightShoe, 0.008, detailInkMat);

  // ---------------- UPPER BODY (breathes & sways) ----------------
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 0.52, 0);
  root.add(bodyGroup);

  const torsoGeo = ensureBounds(new THREE.CapsuleGeometry(0.165, 0.34, 8, 12));
  const torso = new THREE.Mesh(torsoGeo, outfitMat);
  torso.position.set(0, 0.27, 0);
  if (isHijabSyari) {
    // Slightly looser, modest A-line gamis upper torso
    torso.scale.set(1.14, 1.0, 0.88);
  } else if (isCasualLongHair) {
    // Slightly slimmer fitted cardigan / blouse silhouette
    torso.scale.set(0.98, 1.0, 0.78);
  } else {
    // Broad tailored menswear blazer/shirt
    torso.scale.set(1.08, 1.0, 0.82);
  }
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);
  addHullOutline(torso, 0.012, bodyInkMat);

  if (isHijabSyari) {
    // Long modest khimar syar'i cape draped smoothly OUTSIDE shoulders, chest, and upper back
    const khimarFrontGeo = ensureBounds(new THREE.CylinderGeometry(0.135, 0.295, 0.4, 20));
    const khimarFront = new THREE.Mesh(khimarFrontGeo, hijabMat);
    khimarFront.scale.set(1.08, 1.0, 0.86);
    khimarFront.position.set(0, 0.35, 0.015);
    khimarFront.castShadow = true;
    khimarFront.receiveShadow = true;
    bodyGroup.add(khimarFront);
    addHullOutline(khimarFront, 0.011, bodyInkMat);

    // Rounded lower chest hem flap covering bust modestly
    const khimarDrape = new THREE.Mesh(
      ensureBounds(
        new THREE.SphereGeometry(0.258, 18, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.44),
      ),
      hijabMat,
    );
    khimarDrape.scale.set(1.05, 0.92, 0.88);
    khimarDrape.position.set(0, 0.28, 0.042);
    khimarDrape.castShadow = true;
    bodyGroup.add(khimarDrape);
    addHullOutline(khimarDrape, 0.009, bodyInkMat);

    // Decorative modest brooch pin on khimar collar
    const brooch = new THREE.Mesh(ensureBounds(new THREE.SphereGeometry(0.022, 10, 10)), accentMat);
    brooch.position.set(0, 0.46, 0.175);
    bodyGroup.add(brooch);
    addHullOutline(brooch, 0.005, detailInkMat);

    // Soft waist accent ribbon on gamis
    const waistBand = new THREE.Mesh(
      ensureBounds(new THREE.CylinderGeometry(0.188, 0.195, 0.04, 14)),
      accentMat,
    );
    waistBand.scale.set(1.12, 1.0, 0.86);
    waistBand.position.set(0, 0.08, 0);
    bodyGroup.add(waistBand);
  } else if (isCasualLongHair) {
    // Clean round feminine scoop neckline + soft inner cream tee (no tie)
    const innerTee = new THREE.Mesh(
      ensureBounds(new THREE.CylinderGeometry(0.085, 0.095, 0.12, 12)),
      shirtMat,
    );
    innerTee.position.set(0, 0.43, 0.09);
    innerTee.scale.set(1.0, 1.0, 0.55);
    bodyGroup.add(innerTee);

    // Casual waist belt accent
    const belt = new THREE.Mesh(
      ensureBounds(new THREE.CylinderGeometry(0.155, 0.16, 0.036, 12)),
      accentMat,
    );
    belt.scale.set(1.04, 1.0, 0.8);
    belt.position.set(0, 0.09, 0);
    bodyGroup.add(belt);
    addHullOutline(belt, 0.006, detailInkMat);

    // Tiny delicate pendant necklace
    const pendant = new THREE.Mesh(ensureBounds(new THREE.SphereGeometry(0.016, 8, 8)), shirtMat);
    pendant.position.set(0, 0.37, 0.142);
    bodyGroup.add(pendant);
  } else {
    // Menswear: Crisp V-collar shirt + structured tie
    const collarGeo = ensureBounds(new THREE.ConeGeometry(0.095, 0.17, 4));
    const collar = new THREE.Mesh(collarGeo, shirtMat);
    collar.rotation.x = Math.PI;
    collar.rotation.y = Math.PI / 4;
    collar.position.set(0, 0.41, 0.118);
    bodyGroup.add(collar);

    const tieGeo = ensureBounds(new THREE.BoxGeometry(0.036, 0.17, 0.02));
    const tie = new THREE.Mesh(tieGeo, accentMat);
    tie.position.set(0, 0.31, 0.138);
    bodyGroup.add(tie);
    addHullOutline(tie, 0.006, detailInkMat);
  }

  // Neck
  const neckGeo = ensureBounds(new THREE.CylinderGeometry(0.055, 0.062, 0.1, 10));
  const neck = new THREE.Mesh(neckGeo, isHijabSyari ? hijabMat : skinMat);
  neck.position.set(0, 0.52, 0);
  bodyGroup.add(neck);
  if (!isHijabSyari) {
    addHullOutline(neck, 0.008, detailInkMat);
  }

  // Arms (pivot at shoulder)
  const armGeo = ensureBounds(new THREE.CapsuleGeometry(isHijabSyari ? 0.058 : 0.052, 0.24, 6, 10));
  const handGeo = ensureBounds(new THREE.SphereGeometry(0.048, 10, 10));
  const cuffGeo = ensureBounds(new THREE.TorusGeometry(0.052, 0.011, 6, 12));

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.21, 0.42, 0.02);
  const leftArmMesh = new THREE.Mesh(armGeo, outfitMat);
  leftArmMesh.position.set(0, -0.14, 0.11);
  leftArmMesh.rotation.x = -Math.PI * 0.34;
  leftArmMesh.castShadow = true;
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.set(0.03, -0.22, 0.24);
  leftArm.add(leftArmMesh, leftHand);
  addHullOutline(leftArmMesh, 0.009, detailInkMat);
  addHullOutline(leftHand, 0.008, detailInkMat);
  if (isHijabSyari) {
    const lCuff = new THREE.Mesh(cuffGeo, accentMat);
    lCuff.position.set(0.018, -0.195, 0.198);
    lCuff.rotation.x = Math.PI * 0.18;
    leftArm.add(lCuff);
  }
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.21, 0.42, 0.02);
  const rightArmMesh = new THREE.Mesh(armGeo, outfitMat);
  rightArmMesh.position.set(0, -0.14, 0.11);
  rightArmMesh.rotation.x = -Math.PI * 0.34;
  rightArmMesh.castShadow = true;
  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.set(-0.03, -0.22, 0.24);
  rightArm.add(rightArmMesh, rightHand);
  addHullOutline(rightArmMesh, 0.009, detailInkMat);
  addHullOutline(rightHand, 0.008, detailInkMat);
  if (isHijabSyari) {
    const rCuff = new THREE.Mesh(cuffGeo, accentMat);
    rCuff.position.set(-0.018, -0.195, 0.198);
    rCuff.rotation.x = Math.PI * 0.18;
    rightArm.add(rCuff);
  }
  bodyGroup.add(rightArm);

  // ---------------- HEAD GROUP (front face surface at z ≈ +0.183) ----------------
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.72, 0.01);
  bodyGroup.add(headGroup);

  const headGeo = ensureBounds(new THREE.SphereGeometry(0.195, 20, 18));
  const head = new THREE.Mesh(headGeo, skinMat);
  head.scale.set(1.0, 1.04, 0.94);
  head.castShadow = true;
  head.receiveShadow = true;
  headGroup.add(head);
  addHullOutline(head, 0.012, headInkMat);

  // Ears only shown for non-hijab characters
  if (!isHijabSyari) {
    const earGeo = ensureBounds(new THREE.SphereGeometry(0.036, 8, 8));
    const leftEar = new THREE.Mesh(earGeo, skinMat);
    leftEar.position.set(-0.198, -0.01, -0.01);
    headGroup.add(leftEar);
    addHullOutline(leftEar, 0.007, detailInkMat);

    const rightEar = new THREE.Mesh(earGeo, skinMat);
    rightEar.position.set(0.198, -0.01, -0.01);
    headGroup.add(rightEar);
    addHullOutline(rightEar, 0.007, detailInkMat);
  }

  // Eyes (with crisp graphic-novel shine)
  const eyeGeo = ensureBounds(new THREE.CircleGeometry(0.035, 14));
  const leftEye = new THREE.Mesh(eyeGeo, darkMat);
  leftEye.position.set(-0.068, 0.002, 0.183);
  const leftShine = new THREE.Mesh(ensureBounds(new THREE.CircleGeometry(0.012, 8)), eyeShineMat);
  leftShine.position.set(-0.01, 0.012, 0.002);
  leftEye.add(leftShine);
  headGroup.add(leftEye);

  const rightEye = new THREE.Mesh(eyeGeo, darkMat);
  rightEye.position.set(0.068, 0.002, 0.183);
  const rightShine = new THREE.Mesh(ensureBounds(new THREE.CircleGeometry(0.012, 8)), eyeShineMat);
  rightShine.position.set(-0.01, 0.012, 0.002);
  rightEye.add(rightShine);
  headGroup.add(rightEye);

  // Subtle eyelashes for female staff
  if (staff.gender === 'female') {
    const lashGeo = ensureBounds(new THREE.BoxGeometry(0.048, 0.008, 0.006));
    const lLash = new THREE.Mesh(lashGeo, darkMat);
    lLash.position.set(-0.072, 0.032, 0.183);
    lLash.rotation.z = 0.16;
    const rLash = new THREE.Mesh(lashGeo, darkMat);
    rLash.position.set(0.072, 0.032, 0.183);
    rLash.rotation.z = -0.16;
    headGroup.add(lLash, rLash);
  }

  // Tiny inked comic nose mark for Telltale-style facial structure
  const noseMark = new THREE.Mesh(
    ensureBounds(new THREE.ConeGeometry(0.011, 0.036, 3)),
    darkMat,
  );
  noseMark.position.set(0, -0.028, 0.185);
  noseMark.rotation.x = Math.PI * 0.45;
  headGroup.add(noseMark);

  // Eyebrows
  const browGeo = ensureBounds(new THREE.BoxGeometry(0.056, 0.011, 0.008));
  const leftBrow = new THREE.Mesh(browGeo, hairMat);
  leftBrow.position.set(-0.068, 0.058, 0.179);
  leftBrow.rotation.z = 0.08;
  const rightBrow = new THREE.Mesh(browGeo, hairMat);
  rightBrow.position.set(0.068, 0.058, 0.179);
  rightBrow.rotation.z = -0.08;
  headGroup.add(leftBrow, rightBrow);

  // Subtle comic blush cheeks
  const blushGeo = ensureBounds(new THREE.CircleGeometry(0.028, 10));
  const leftBlush = new THREE.Mesh(blushGeo, blushMat);
  leftBlush.scale.set(1.35, 0.65, 1);
  leftBlush.position.set(-0.11, -0.044, 0.171);
  leftBlush.rotation.y = -0.35;
  const rightBlush = new THREE.Mesh(blushGeo, blushMat);
  rightBlush.scale.set(1.35, 0.65, 1);
  rightBlush.position.set(0.11, -0.044, 0.171);
  rightBlush.rotation.y = 0.35;
  headGroup.add(leftBlush, rightBlush);

  // Lip-sync mouth
  const mouthGeo = ensureBounds(new THREE.CircleGeometry(0.024, 10));
  const mouth = new THREE.Mesh(mouthGeo, mouthMat);
  mouth.scale.set(1.15, 0.25, 1);
  mouth.position.set(0, -0.075, 0.181);
  headGroup.add(mouth);

  // Optional glasses (crisp graphic-novel frames)
  if (staff.hasGlasses) {
    const frameMat = new THREE.MeshBasicMaterial({ color: COMIC_INK_COLOR });
    const lensRingGeo = ensureBounds(new THREE.TorusGeometry(0.047, 0.0075, 6, 18));
    const lg = new THREE.Mesh(lensRingGeo, frameMat);
    lg.position.set(-0.068, 0.002, 0.193);
    const rg = new THREE.Mesh(lensRingGeo, frameMat);
    rg.position.set(0.068, 0.002, 0.193);
    const bridge = new THREE.Mesh(
      ensureBounds(new THREE.BoxGeometry(0.046, 0.008, 0.008)),
      frameMat,
    );
    bridge.position.set(0, 0.005, 0.195);
    headGroup.add(lg, rg, bridge);
  }

  // ---------------- HEADWEAR / HAIR (zero clipping with face!) ----------------
  if (isHijabSyari) {
    // Inner ciput edge peeking neatly along top forehead (well above eyebrows)
    const ciputGeo = ensureBounds(
      new THREE.SphereGeometry(0.207, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.42),
    );
    const ciput = new THREE.Mesh(ciputGeo, ciputMat);
    ciput.scale.set(1.02, 1.02, 0.96);
    ciput.position.set(0, 0.048, -0.018);
    ciput.rotation.x = -0.18;
    headGroup.add(ciput);

    // Main outer kerudung syar'i hood wrapping top, sides, and rear head
    // Leaves phi centered at +Z (PI/2 ± 0.88 rad) completely OPEN for the face!
    const hoodGeo = ensureBounds(
      new THREE.SphereGeometry(
        0.23,
        22,
        18,
        Math.PI / 2 + 0.88,
        Math.PI * 2 - 1.76,
        0,
        Math.PI * 0.9,
      ),
    );
    const hood = new THREE.Mesh(hoodGeo, hijabMat);
    hood.scale.set(1.08, 1.08, 1.06);
    hood.position.set(0, 0.024, -0.024);
    hood.castShadow = true;
    headGroup.add(hood);
    addHullOutline(hood, 0.011, headInkMat);

    // Smooth upper-forehead hijab fold cap framing the brow crisply
    const topFoldGeo = ensureBounds(
      new THREE.SphereGeometry(0.226, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.36),
    );
    const topFold = new THREE.Mesh(topFoldGeo, hijabMat);
    topFold.scale.set(1.06, 1.02, 1.04);
    topFold.position.set(0, 0.036, -0.014);
    topFold.rotation.x = -0.22;
    topFold.castShadow = true;
    headGroup.add(topFold);
    addHullOutline(topFold, 0.01, headInkMat);

    // Draped side cheek folds flowing cleanly down into the khimar cape (outside ±0.215)
    const drapeGeo = ensureBounds(new THREE.CapsuleGeometry(0.056, 0.24, 6, 10));
    const lDrape = new THREE.Mesh(drapeGeo, hijabMat);
    lDrape.position.set(-0.205, -0.1, 0.025);
    lDrape.rotation.z = -0.12;
    const rDrape = new THREE.Mesh(drapeGeo, hijabMat);
    rDrape.position.set(0.205, -0.1, 0.025);
    rDrape.rotation.z = 0.12;
    headGroup.add(lDrape, rDrape);
    addHullOutline(lDrape, 0.009, detailInkMat);
    addHullOutline(rDrape, 0.009, detailInkMat);

    // Back flowing hijab veil trailing smoothly past the neck
    const backVeil = new THREE.Mesh(
      ensureBounds(new THREE.CylinderGeometry(0.21, 0.27, 0.44, 14)),
      hijabMat,
    );
    backVeil.scale.set(1.06, 1.0, 0.72);
    backVeil.position.set(0, -0.16, -0.115);
    backVeil.rotation.x = -0.14;
    backVeil.castShadow = true;
    headGroup.add(backVeil);
    addHullOutline(backVeil, 0.011, headInkMat);
  } else {
    // Non-hijab hair base crown (offset strictly above/behind forehead)
    const crownGeo = ensureBounds(
      new THREE.SphereGeometry(0.214, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
    );
    const crown = new THREE.Mesh(crownGeo, hairMat);
    crown.scale.set(1.04, 1.03, 1.02);
    crown.position.set(0, 0.042, -0.028);
    crown.castShadow = true;
    headGroup.add(crown);
    addHullOutline(crown, 0.011, headInkMat);

    // Full rear nape hair shell shifted behind head center
    const napeGeo = ensureBounds(
      new THREE.SphereGeometry(0.205, 14, 12, Math.PI * 0.65, Math.PI * 1.7, 0.35, Math.PI * 0.62),
    );
    const nape = new THREE.Mesh(napeGeo, hairMat);
    nape.position.set(0, 0.005, -0.048);
    nape.rotation.y = Math.PI * 0.5;
    nape.scale.set(1.03, 1.0, 1.02);
    headGroup.add(nape);
    addHullOutline(nape, 0.01, headInkMat);

    // Front bangs angled gently OUTWARD above brows (never piercing forehead)
    const bangGeo = ensureBounds(new THREE.ConeGeometry(0.046, 0.11, 5));
    for (let i = -2; i <= 2; i++) {
      const bang = new THREE.Mesh(bangGeo, hairMat);
      const absI = Math.abs(i);
      bang.position.set(i * 0.058, 0.152 - absI * 0.012, 0.188 - absI * 0.018);
      bang.rotation.x = Math.PI - 0.22;
      bang.rotation.z = i * 0.22;
      bang.rotation.y = -i * 0.15;
      headGroup.add(bang);
      addHullOutline(bang, 0.007, detailInkMat);
    }

    if (staff.hairStyle === 'long') {
      // Flowing long straight/soft-wave hair cascading past shoulders & upper back (Putri)
      const backCurtain = new THREE.Mesh(
        ensureBounds(new THREE.CylinderGeometry(0.205, 0.265, 0.62, 16)),
        hairMat,
      );
      backCurtain.scale.set(1.08, 1.0, 0.56);
      backCurtain.position.set(0, -0.22, -0.145);
      backCurtain.rotation.x = -0.08;
      backCurtain.castShadow = true;
      headGroup.add(backCurtain);
      addHullOutline(backCurtain, 0.011, headInkMat);

      // Long front cascading shoulder locks (cleared safely outside cheeks/ears)
      const frontStrandGeo = ensureBounds(new THREE.CapsuleGeometry(0.046, 0.42, 6, 10));
      const lStrand = new THREE.Mesh(frontStrandGeo, hairMat);
      lStrand.position.set(-0.228, -0.18, 0.028);
      lStrand.rotation.z = -0.08;
      lStrand.castShadow = true;
      const rStrand = new THREE.Mesh(frontStrandGeo, hairMat);
      rStrand.position.set(0.228, -0.18, 0.028);
      rStrand.rotation.z = 0.08;
      rStrand.castShadow = true;
      headGroup.add(lStrand, rStrand);
      addHullOutline(lStrand, 0.009, detailInkMat);
      addHullOutline(rStrand, 0.009, detailInkMat);
    } else if (staff.hairStyle === 'spiky' || staff.hairStyle === 'messy') {
      const spikeGeo = ensureBounds(new THREE.ConeGeometry(0.056, 0.16, 5));
      for (let i = 0; i < 5; i++) {
        const spike = new THREE.Mesh(spikeGeo, hairMat);
        const ang = (i - 2) * 0.42;
        spike.position.set(Math.sin(ang) * 0.15, 0.235, -0.035 + Math.cos(ang) * 0.04);
        spike.rotation.z = -ang * 0.9;
        spike.rotation.x = -0.22;
        spike.castShadow = true;
        headGroup.add(spike);
        addHullOutline(spike, 0.008, detailInkMat);
      }
    }
  }

  // Active speaker/working floor ring indicator
  const ringGeo = ensureBounds(new THREE.RingGeometry(0.75, 0.84, 32));
  const ringMat = new THREE.MeshBasicMaterial({
    color: staff.accentColor,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const indicatorRing = new THREE.Mesh(ringGeo, ringMat);
  indicatorRing.rotation.x = -Math.PI / 2;
  indicatorRing.position.set(0, 0.025, 0.1);
  root.add(indicatorRing);

  // Hit proxy box for crisp raycasting clicks on character
  const hitProxy = new THREE.Mesh(
    ensureBounds(new THREE.BoxGeometry(1.1, 1.85, 1.1)),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.set(0, 0.92, 0.05);
  hitProxy.userData = { staffKey: staff.key };
  root.add(hitProxy);

  return {
    key: staff.key,
    root,
    bodyGroup,
    headGroup,
    leftEye,
    rightEye,
    mouth,
    leftArm,
    rightArm,
    indicatorRing,
    baseY: 0,
    blinkTimer: 1.8 + ((index * 0.47) % 2.4),
    blinkOffset: index * 0.73,
    accentColor: staff.accentColor,
  };
}
