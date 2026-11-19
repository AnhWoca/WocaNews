import React from 'react';
import { Composition } from 'remotion';
import demoThumb from './demo-thumb.json';
import { Thumb } from './thumb/Cover';
import { VoiceStory } from './voice/VoiceStory';
import { BanTin } from './news/BanTin';
import { RefSheet } from './thumb/RefSheet';
import { ScenesSheet } from './thumb/ScenesSheet';
import { CutscenePreview } from './news/CutscenePreview';

const demoLead = {
  id: 'lead', role: 'lead', gender: 'male', skin: '#E9B98F', hair: 'side_swept', hair_color: '#1F2537',
  shirt: '#26304F', pants: '#3E3E48', accessory: 'glasses', stripes: '#F4F0E6', age: 'adult',
};

const meta = ({ props }: { props: Record<string, unknown> }) => {
  const p = props as unknown as { durationInFrames: number; fps: number; width: number; height: number };
  return { durationInFrames: p.durationInFrames, fps: p.fps, width: p.width, height: p.height };
};

export const RemotionRoot: React.FC = () => (
  <>
    {/* Thumbnail / ảnh bìa dùng chung mọi skill (remotion still) */}
    <Composition
      id="Thumb"
      component={Thumb as unknown as React.FC<Record<string, unknown>>}
      defaultProps={demoThumb as unknown as Record<string, unknown>}
      width={1280}
      height={720}
      fps={24}
      durationInFrames={1}
      calculateMetadata={meta as never}
    />
    {/* Bảng xem nhanh mọi bối cảnh (kiểm hình vẽ) */}
    <Composition id="ScenesSheet" component={ScenesSheet as unknown as React.FC<Record<string, unknown>>} defaultProps={{ names: ['house'] } as unknown as Record<string, unknown>}
      width={1620} height={2000} fps={24} durationInFrames={60} />
    {/* Xem thử một đoạn hoạt hình minh họa: --props='{"tpl":"missile_strike"}' */}
    <Composition id="CutscenePreview" component={CutscenePreview as unknown as React.FC<Record<string, unknown>>} defaultProps={{ tpl: 'missile_strike' } as unknown as Record<string, unknown>}
      width={1080} height={1920} fps={30} durationInFrames={105} />
    {/* Bảng tham chiếu nam chính (input/anh-tham-chieu/NamChinh.png) */}
    <Composition
      id="RefSheet"
      component={RefSheet as unknown as React.FC<Record<string, unknown>>}
      defaultProps={{ width: 1440, height: 960, fps: 24, durationInFrames: 1, brandText: 'Woca', lead: demoLead } as unknown as Record<string, unknown>}
      width={1440}
      height={960}
      fps={24}
      durationInFrames={1}
      calculateMetadata={meta as never}
    />
    {/* Video tin tức (người dẫn + thẻ thông tin + đồ hoạ chuyển động) */}
    <Composition
      id="VoiceStory"
      component={VoiceStory as unknown as React.FC<Record<string, unknown>>}
      defaultProps={{ fps: 30, width: 1080, height: 1920, durationInFrames: 30 } as unknown as Record<string, unknown>}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={30}
      calculateMetadata={meta as never}
    />
    {/* Phong cách tin "Bản tin ảnh" (ảnh có giấy phép, thanh tên, thẻ số liệu, cảnh kết câu hỏi) */}
    <Composition
      id="BanTin"
      component={BanTin as unknown as React.FC<Record<string, unknown>>}
      defaultProps={{ fps: 30, width: 1080, height: 1920, durationInFrames: 30 } as unknown as Record<string, unknown>}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={30}
      calculateMetadata={meta as never}
    />
  </>
);
