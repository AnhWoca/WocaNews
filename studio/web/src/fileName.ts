/** Tên file tải xuống theo tiêu đề video: bỏ emoji và ký tự Windows không cho phép. */
export const fileName = (title: string, ext: string, tag = ''): string => {
  const base = (title || 'video')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
    .slice(0, 120);
  return `${base || 'video'}${tag ? ` - ${tag}` : ''}.${ext}`;
};
