import React, { useRef, useState } from 'react';
import { Icon } from '../Icons';

/** Nút "Tải lên…": gửi file từ máy đang dùng trình duyệt (vd máy khác trong mạng LAN) lên máy chủ (input/uploads/),
 *  có % tiến độ; xong trả đường dẫn trên máy chủ để dùng như file chọn bằng "Duyệt…". */
export const UploadButton: React.FC<{
  accept: string;
  onDone: (path: string, name: string, file: File) => void;
  notify: (m: string, err?: boolean) => void;
  primary?: boolean;
  /** chọn nhiều file một lúc (tải lần lượt) */
  multiple?: boolean;
  label?: string;
  small?: boolean;
}> = ({ accept, onDone, notify, primary, multiple, label, small }) => {
  const inp = useRef<HTMLInputElement>(null);
  const [pct, setPct] = useState<number | null>(null);
  const send = (f: File, rest: File[] = []) => {
    const x = new XMLHttpRequest();
    x.open('POST', `/api/upload?filename=${encodeURIComponent(f.name)}`);
    x.upload.onprogress = (e) => e.lengthComputable && setPct(Math.round((e.loaded / e.total) * 100));
    x.onload = () => {
      setPct(null);
      let d: { path?: string; name?: string; detail?: string } = {};
      try {
        d = JSON.parse(x.responseText);
      } catch {
        /* bỏ qua */
      }
      if (x.status >= 200 && x.status < 300 && d.path) {
        onDone(d.path, f.name, f);
        if (!rest.length) notify(`Đã tải lên: ${d.name}`);
      } else notify(d.detail || `Tải lên lỗi (${x.status})`, true);
      if (rest.length) send(rest[0], rest.slice(1));
    };
    x.onerror = () => {
      setPct(null);
      notify('Mất kết nối khi tải lên', true);
    };
    setPct(0);
    x.send(f);
  };
  return (
    <>
      <input
        ref={inp}
        type="file"
        accept={accept}
        multiple={multiple}
        style={{ display: 'none' }}
        onChange={(e) => {
          const fs = Array.from(e.target.files ?? []);
          if (fs.length) send(fs[0], fs.slice(1));
          e.target.value = '';
        }}
      />
      <button type="button" className={'btn' + (primary ? ' primary' : '') + (small ? ' small' : '')} disabled={pct !== null} onClick={() => inp.current?.click()}>
        <Icon name="upload" size={16} /> {pct !== null ? `Đang tải ${pct}%` : label ?? 'Tải lên…'}
      </button>
    </>
  );
};
