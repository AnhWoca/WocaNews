// Chụp nhanh các đoạn hoạt hình minh họa (CutscenePreview) để kiểm hình: node scripts/cut-sheet.mjs <thư mục ra> [mẫu,...]
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';

const out = process.argv[2] || 'cut-sheet';
const names = (process.argv[3] || 'missile_strike,gunfight,car_crash,police_chase,money_rain,stock_crash,stock_rise,gold_shine,fire_truck,gavel_slam').split(',');
const frames = [14, 44, 80];
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
for (const tpl of names) {
  const comp = await selectComposition({ serveUrl, id: 'CutscenePreview', inputProps: { tpl } });
  for (const f of frames) {
    await renderStill({ composition: comp, serveUrl, output: path.join(out, `${tpl}-${f}.png`), frame: f, inputProps: { tpl }, scale: 0.3 });
  }
  console.log('✓', tpl);
}
