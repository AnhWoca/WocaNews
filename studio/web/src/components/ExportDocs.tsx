import React, { useEffect, useState } from 'react';
import { PostPanel } from './PostPanel';
import './postpanel.css';

const Text: React.FC<{ url: string; v: string }> = ({ url, v }) => {
  const [t, setT] = useState('');
  useEffect(() => {
    fetch(`${url}?v=${v}`)
      .then((r) => r.text())
      .then(setT)
      .catch(() => setT(''));
  }, [url, v]);
  return <pre className="doc">{t}</pre>;
};

/** Cột phải của bước Xuất video: tab "Đăng video" (nội dung sao chép cho từng nền tảng) + các file kết quả,
 *  chiếm hết khoảng trống bên cạnh video, chỉ phần nội dung tự cuộn. */
export const ExportDocs: React.FC<{
  base: string;
  files: string[];
  docs: Record<string, string>;
  v: string;
  postFile?: string | null;
  notify?: (m: string, err?: boolean) => void;
}> = ({ base, files, docs, v, postFile, notify }) => {
  const avail = Object.keys(docs).filter((f) => files.includes(f));
  const [doc, setDoc] = useState<string>(postFile ? 'post' : avail[0] ?? '');
  const cur = doc === 'post' && postFile ? 'post' : avail.includes(doc) ? doc : postFile ? 'post' : avail[0];
  return (
    <div className="export-docs">
      <div className="seg">
        {postFile && (
          <button className={cur === 'post' ? 'on' : ''} onClick={() => setDoc('post')}>
            Đăng video
          </button>
        )}
        {avail.map((f) => (
          <button key={f} className={cur === f ? 'on' : ''} onClick={() => setDoc(f)}>
            {docs[f]}
          </button>
        ))}
      </div>
      {cur === 'post' && postFile ? <PostPanel key={postFile + v} file={postFile} notify={notify} /> : cur ? <Text url={base + cur} v={v} /> : null}
    </div>
  );
};
