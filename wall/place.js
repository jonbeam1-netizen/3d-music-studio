// Where the giant cable synth stands in the studio: with its back to the low wall between the lounge and the study,
// looking south into the open half of the room. Only one thing has to move for it: the plant at x -5.45, z 5.35.
export const PLACE = { x: -3.32, z: 5.01, rot: 0, name: 'Cable wall' };
/** Boxes to walk around (world/collide.js). The robots stand at z 5.99. */
export const solids = (S) => S.box(PLACE.x, PLACE.z + 0.10, 5.24, 0.94, PLACE.rot, 0, 2.74);
/** Only for the look page: takes the plant out of the finished room. In the game world/room.js puts it elsewhere (tools/wall_connect.py). */
export function clearRoom(room) {
  const X = -5.45, Z = 5.35, R = 0.80; room.group.updateMatrixWorld(true);
  room.group.traverse((m) => { const p = m.isMesh && !m.isInstancedMesh && m.geometry.attributes.position; if (!p) return; const e = m.matrixWorld.elements; if (e[12] || e[13] || e[14]) return; let n = 0; const far = m.material === room.materials.leaf ? 1.3 : R; for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) - X, p.getZ(i) - Z) < far && (far > R || p.getX(i) > -5.86) && p.getZ(i) > 4.66 && p.getY(i) > 0.012 && p.getY(i) < 2.8) { p.setXYZ(i, X, -1, Z); n++; } if (n) p.needsUpdate = true; });
  for (const list of [room.solids.list, room.solids.green]) for (let i = list.length - 1; i >= 0; i--) if (list[i].r && Math.hypot(list[i].x - X, list[i].z - Z) < 0.1) list.splice(i, 1); solids(room.solids);
}
