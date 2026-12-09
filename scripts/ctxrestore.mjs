// A lost and restored GL context (a driver reset, a GPU switch, a phone tab coming back) must not stop the frame loop.
// Chunk meshes free their arrays after upload, so the world must mesh itself again for the new context.
//
//   node scripts/headless.mjs --query "quick=test&fresh" --run scripts/ctxrestore.mjs --out out/ctx
//
// Headless Chrome never delivers `webglcontextrestored` after WEBGL_lose_context.restoreContext(), so the event is
// dispatched on the canvas: it runs the same listeners, three's onContextRestore (initGLContext) first.
// Throws when a frame throws after the restore, the HUD stops, or the world is not drawn again.
export default async ({ page }) => {
  await page.waitForFunction(() => !!window.T, null, { timeout: 60000 });
  await page.evaluate(() => T.loaded());
  const r = await page.evaluate(async () => {
    const g = T.game, ren = g.gfx.renderer;
    const chunkMeshes = () => g.world.group.children.filter((m) => m.geometry && m.geometry.attributes.aPos);
    const meshes = chunkMeshes();
    const freed = meshes.filter((m) => m.geometry.attributes.aPos.array === null).length;
    let pre = 0; for (let i = 0; i < 5; i++) { try { await g.scriptFrame(1 / 60); } catch { pre++; } }
    ren.domElement.dispatchEvent(new Event('webglcontextrestored'));
    const errs = []; const orig = ren.render.bind(ren);
    ren.render = (...a) => { try { return orig(...a); } catch (e) { errs.push(String(e)); throw e; } };
    let thrown = 0, hud = 0; const hu = g.hud.update.bind(g.hud); g.hud.update = (...a) => { hud++; return hu(...a); };
    for (let i = 0; i < 10; i++) { try { await g.scriptFrame(1 / 60); } catch { thrown++; } }
    const hud10 = hud;
    // meshes come back from the workers: each frame gives way to the event loop, for up to 60 s
    let back = 0;
    const t0 = performance.now();
    while (performance.now() - t0 < 60000 && chunkMeshes().length < meshes.length * 0.95) {
      try { await g.scriptFrame(1 / 60); } catch { thrown++; }
      back++; await new Promise((ok) => setTimeout(ok, 0));
    }
    return { chunkMeshes: meshes.length, freedArrays: freed, preRestoreFrameErrors: pre, framesThrown: thrown, hudUpdatesIn10Frames: hud10, firstRenderError: errs[0] ?? null, meshesAfter: chunkMeshes().length, framesToRemesh: back };
  });
  console.log(JSON.stringify(r));
  const bad = [];
  if (r.chunkMeshes < 100) bad.push('too few chunk meshes to say anything');
  if (r.preRestoreFrameErrors) bad.push('frames threw before the restore');
  if (r.framesThrown) bad.push(`${r.framesThrown} frames threw after the restore: ${r.firstRenderError}`);
  if (r.hudUpdatesIn10Frames < 10) bad.push(`the HUD ran ${r.hudUpdatesIn10Frames} times in 10 frames`);
  if (r.meshesAfter < r.chunkMeshes * 0.95) bad.push(`${r.meshesAfter} of ${r.chunkMeshes} chunk meshes back after ${r.framesToRemesh} frames`);
  if (bad.length) throw new Error(bad.join('; '));
  return 'context restore: ok';
};
