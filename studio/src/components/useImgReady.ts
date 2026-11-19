import { useEffect, useState } from 'react';
import { continueRender, delayRender } from 'remotion';

/**
 * Chờ ảnh tải + giải mã xong trước khi Remotion chụp khung hình.
 * Dùng cho ảnh vẽ bằng thẻ <image> trong SVG (Remotion KHÔNG tự chờ thẻ này như với <Img>) → tránh ảnh nhòe/trống
 * ở thumbnail, ảnh bìa, khung hình đầu video.
 */
export const useImgReady = (src?: string | null) => {
  const [handle] = useState(() => (src ? delayRender(`Tải ảnh ${src}`, { timeoutInMilliseconds: 60000 }) : null));
  useEffect(() => {
    if (handle === null || !src) return;
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        continueRender(handle);
      }
    };
    const im = new Image();
    im.onload = () => (im.decode ? im.decode().then(finish, finish) : finish());
    im.onerror = finish; // ảnh lỗi: không treo render
    im.src = src;
    return finish;
  }, [handle, src]);
};
