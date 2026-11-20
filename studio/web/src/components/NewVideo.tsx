import React, { useState } from 'react';
import { api, Json } from '../api';
import { Icon } from '../Icons';
import { vn } from '../i18n';
import { UploadButton } from './UploadButton';

const slug = (s: string) =>
  s
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50);

/** 0 = Tự động (Claude chọn độ dài theo lượng thông tin đã kiểm chứng) */
const DURS = [0, 30, 60, 120, 180, 300, 600];
const durLabel = (d: number) => (d === 0 ? 'Tự động (45 giây – 2,5 phút)' : d < 120 ? `${d} giây` : `${d / 60} phút`);
/** Đính kèm (tab): ảnh + video tham khảo — ô nội dung tin luôn hiện phía trên */
type Src = 'images' | 'video';
const SRC: Array<[Src, string, string]> = [
  ['images', 'Ảnh đính kèm', 'camera'],
  ['video', 'Video tham khảo', 'film'],
];
/** Lựa chọn lần trước của hộp tạo (chỉ trình duyệt này; lỗi/không có → mặc định). */
type Prefs = { style?: string; dur?: number; langs?: string[]; tone?: string; voices?: Record<string, string>; auto?: boolean };
const PREF_KEY = 'woca.newvideo.prefs';
const loadPrefs = (): Prefs => {
  try {
    return JSON.parse(localStorage.getItem(PREF_KEY) || '{}') as Prefs;
  } catch {
    return {};
  }
};
const savePrefs = (p: Prefs) => {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(p));
  } catch {
    /* bỏ qua (chế độ riêng tư…) */
  }
};
/** Căn cứ quyền dùng ảnh tải lên (chung với pipeline/safety.py RIGHTS) */
const RIGHTS: Array<[string, string]> = [
  ['cua-toi', 'Ảnh của tôi (tự chụp / sở hữu)'],
  ['giay-phep-mo', 'Giấy phép mở (CC0, CC BY, phạm vi công cộng)'],
  ['duoc-phep', 'Được tác giả / chủ ảnh cho phép'],
  ['da-mua', 'Đã mua / được cấp phép'],
  ['phat-tay', 'Ảnh phát tay cho báo chí (handout)'],
  ['chua-ro', 'Ảnh báo, mạng xã hội — chưa rõ quyền'],
];
/** Giọng điệu: thanh kéo 3 mức */
const TONES: Array<[string, string]> = [
  ['trung-lap', 'Trung lập'],
  ['hai-nhe', 'Hài nhẹ'],
  ['sieu-hai', 'Siêu hài'],
];
const URL_RE = /https?:\/\/[^\s<>"']+/g;

/** Ô gộp: tự nhận ra link (http…) / mô tả ngắn / nội dung bài báo (dài, nhiều câu) */
export const detectInput = (raw: string) => {
  const links = raw.match(URL_RE) ?? [];
  const rest = raw.replace(URL_RE, ' ').replace(/[ \t]+/g, ' ').trim();
  const words = rest ? rest.split(/\s+/).length : 0;
  const sentences = (rest.match(/[.!?…](\s|$)/g) ?? []).length;
  const isArticle = words > 60 || (words > 35 && (sentences > 3 || /\n\s*\n/.test(rest)));
  return { links, brief: rest && !isArticle ? rest : '', article: isArticle ? rest : '', words };
};

/** Hộp "Tạo video tin mới" (WocaNews): trái = nguồn tin (tab), phải = cách làm. Gọn, thấy hết lựa chọn trong một màn hình. */
export const NewVideo: React.FC<{
  config: Json;
  skills: Json[];
  notify: (m: string, err?: boolean) => void;
  onClose: () => void;
  onStarted: (name: string, type: string) => void;
  /** điền sẵn (tab Nguồn Tin): nội dung tin + ngôn ngữ */
  /** refPhotos: ảnh trong tin (tab Nguồn Tin) chỉ làm mẫu để Claude vẽ lại bằng code */
  initial?: { text: string; langs?: string[]; refPhotos?: Array<{ path: string; url: string; name: string }> };
}> = ({ config, notify, onClose, onStarted, initial }) => {
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Src>('images');
  const [text, setText] = useState(initial?.text ?? ''); // link HOẶC mô tả ngắn HOẶC nội dung bài báo — tự nhận dạng
  const [video, setVideo] = useState(''); // video tham khảo (đường dẫn trên máy chủ)
  const [imgs, setImgs] = useState<Array<{ path: string; url: string; name: string }>>([]); // ảnh 1 = hook (ảnh thật người dùng đính kèm)
  const [refs, setRefs] = useState<Array<{ path: string; url: string; name: string }>>(initial?.refPhotos ?? []); // ảnh tin → vẽ lại bằng code
  const [imgCredit, setImgCredit] = useState('');
  const [imgRights, setImgRights] = useState(''); // căn cứ quyền dùng ảnh tải lên (bắt buộc chọn); ảnh từ tab Nguồn Tin đã có hồ sơ riêng
  const needRights = imgs.length > 0;
  const [ending, setEnding] = useState(''); // câu kết mong muốn (trống → Claude tự viết như cũ)
  const [context, setContext] = useState(''); // mô tả ngữ cảnh để Claude đề xuất câu kết
  const prefs = loadPrefs();
  const [style, setStyle] = useState<string>(prefs.style ?? 'cutout');
  const [dur, setDur] = useState<number>(typeof prefs.dur === 'number' ? prefs.dur : 0);
  const [langs, setLangs] = useState<string[]>(initial?.langs?.length ? initial.langs : ['vi']); // mặc định chỉ tiếng Việt (không nhớ lựa chọn "Anh" lần trước — tốn thêm lượt); chọn cả hai → 2 video chung một tin
  const [rauto, setRauto] = useState<boolean>(prefs.auto === true);
  const [tone, setTone] = useState<string>(prefs.tone ?? 'trung-lap');
  const [showVoice, setShowVoice] = useState(false); // ô chọn giọng mặc định ẩn — bấm biểu tượng micro để hiện
  // giọng đọc theo ngôn ngữ (mặc định theo danh mục máy chủ); nghe thử = file mp3 dựng sẵn → phát ngay
  const vcat: Record<string, { default: string; voices: Json[] }> = config.voices ?? {};
  const [voices, setVoices] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      Object.entries(vcat).map(([k, v]) => {
        const pv = prefs.voices?.[k];
        return [k, pv && v.voices.some((x) => x.id === pv) ? pv : v.default]; // giọng đã chọn lần trước (nếu còn trong danh sách)
      }),
    ),
  );
  React.useEffect(() => savePrefs({ style, dur, langs, tone, voices, auto: rauto }), [style, dur, langs, tone, voices, rauto]);
  const voiceName = (lg: string) => (vcat[lg]?.voices ?? []).find((x) => x.id === voices[lg])?.label ?? voices[lg];
  const [playing, setPlaying] = useState<string>('');
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const preview = (lg: string) => {
    const v = (vcat[lg]?.voices ?? []).find((x) => x.id === voices[lg]);
    if (!v?.sample) return notify('Chưa có file nghe thử cho giọng này (chạy: python -m pipeline.voices)', true);
    audioRef.current?.pause();
    if (playing === lg + v.id) return setPlaying('');
    const a = new Audio(v.sample);
    audioRef.current = a;
    a.onended = () => setPlaying('');
    a.play().then(() => setPlaying(lg + v.id), () => notify('Không phát được file nghe thử', true));
  };
  React.useEffect(() => () => audioRef.current?.pause(), []);
  const fmt = 'ban-tin'; // phong cách tin: luôn Bản tin ảnh (ẩn lựa chọn)

  const det = detectInput(text);
  const linkList = det.links;
  const brief = det.brief;
  const filled: Record<Src, boolean> = { video: !!video, images: imgs.length > 0 };
  // tên tự điền: vài chữ đầu của mô tả/bài (bỏ "Ngày 19/11," ở đầu) → đường dẫn bài (bỏ .html, mã số) → tên file video
  const auto = slug(
    (brief || det.article)
      .replace(/^\s*((ngày|sáng|trưa|chiều|tối|đêm)\s+)?(\d{1,2}[/-]\d{1,2}([/-]\d{2,4})?|hôm (nay|qua))\s*,?\s*/i, '')
      .split(/\s+/)
      .slice(0, 7)
      .join(' ') ||
      (linkList[0] ?? '')
        .replace(/^https?:\/\/[^/]+\//, '')
        .replace(/[?#].*$/, '')
        .split('/')
        .filter(Boolean)
        .pop()
        ?.replace(/\.(html?|aspx?|php|chn|ldo|vnp)$/i, '')
        .replace(/-?\d{5,}$/, '') ||
      (video.split(/[\\/]/).pop() ?? '').replace(/\.[^.]+$/, ''),
  ).slice(0, 40).replace(/-[^-]*$/, (m) => (m.length < 3 ? '' : m));
  const name = auto || `tin-${new Date().toISOString().slice(0, 10)}`; // tên tự đặt (ẩn); trùng thì máy chủ thêm -2, -3…
  const ready = linkList.length > 0 || !!brief || !!det.article || filled.video;
  const toneIdx = Math.max(0, TONES.findIndex(([k]) => k === tone));
  const onText = (v: string) => {
    setText(v);
  };
  const kind = [linkList.length ? `${linkList.length} link` : '', det.article ? `nội dung bài báo (${det.words} chữ)` : brief ? 'mô tả ngắn' : ''].filter(Boolean).join(' + ');

  const start = async () => {
    if (!ready) return notify('Thêm ít nhất một nguồn: link, mô tả, nội dung bài báo hoặc video tham khảo', true);
    if (needRights && !imgRights) {
      setTab('images');
      return notify('Chọn “Quyền dùng ảnh” cho ảnh đính kèm trước (để kiểm tra an toàn khi đăng)', true);
    }
    setBusy(true);
    try {
      const job: Json = await api.startJob({
        kind: 'real_analyze', uniqueName: true, type: 'tin-tuc', name, lang: langs[0], langs, style, auto: rauto, tone, voices: Object.fromEntries(langs.map((l) => [l, voices[l]])), duration: dur, format: fmt, links: linkList, brief, video,
        article: det.article, images: imgs.map((x) => x.path), imageCredit: imgCredit, imageRights: needRights ? imgRights : '', refPhotos: refs.map((x) => x.path),
        ending, context,
      });
      notify(rauto ? 'Đã bắt đầu tự động — chỉ việc chờ nhận video' : 'Claude đang tìm và đối chiếu nguồn…');
      onStarted(job?.name || name, 'tin-tuc');
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };
  // dán ảnh từ bộ nhớ tạm (Ctrl+V) ở bất kỳ đâu trong hộp → tải lên, thêm vào danh sách ảnh (ảnh đầu = hook)
  const [pasting, setPasting] = useState(0);
  const uploadImage = async (f: File) => {
    const ext = (f.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
    const fname = f.name && f.name !== 'image.png' ? f.name : `anh-dan-${Date.now()}.${ext}`;
    const r = await fetch(`/api/upload?filename=${encodeURIComponent(fname)}`, { method: 'POST', body: f });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.path) throw new Error(j.detail || `Tải ảnh lỗi (${r.status})`);
    setImgs((x) => [...x, { path: j.path, name: fname, url: URL.createObjectURL(f) }]);
  };
  const [vidPasting, setVidPasting] = useState(false);
  const onPaste = async (e: React.ClipboardEvent) => {
    const all = Array.from(e.clipboardData?.items ?? [])
      .filter((it) => it.kind === 'file')
      .map((it) => it.getAsFile())
      .filter((f): f is File => !!f);
    const vid = all.find((f) => f.type.startsWith('video/'));
    const files = all.filter((f) => /^image\/(png|jpe?g|webp)$/.test(f.type));
    if (vid && !files.length) {
      e.preventDefault();
      setTab('video');
      setVidPasting(true);
      try {
        const r = await fetch(`/api/upload?filename=${encodeURIComponent(vid.name || `video-dan-${Date.now()}.mp4`)}`, { method: 'POST', body: vid });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.path) throw new Error(j.detail || `Tải video lỗi (${r.status})`);
        setVideo(j.path);
        notify('Đã dán video');
      } catch (err) {
        notify((err as Error).message, true);
      } finally {
        setVidPasting(false);
      }
      return;
    }
    if (!files.length) return; // chữ/link: để ô nhập xử lý như thường
    e.preventDefault();
    setTab('images');
    setPasting((n) => n + files.length);
    for (const f of files) {
      try {
        await uploadImage(f);
      } catch (err) {
        notify((err as Error).message, true);
      } finally {
        setPasting((n) => n - 1);
      }
    }
    notify(files.length > 1 ? `Đã dán ${files.length} ảnh` : 'Đã dán ảnh');
  };

  return (
    // chỉ đóng bằng nút Hủy — chạm nhầm ra ngoài khi đang nhập không làm mất nội dung
    <div className="modal">
      <div className="dialog nv" onPaste={onPaste}>
        <div className="dialog-h">
          <span className="nv-ic">
            <Icon name="news" size={18} />
          </span>
          <div className="grow">
            <h2>Tạo video tin mới</h2>
            <div className="muted no-cap nv-sub">Claude tìm 2–3 nguồn độc lập, lập bảng kiểm chứng, viết kịch bản trung lập — rồi dựng video.</div>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>

        <div className="nv-body">
          {/* ---------- cột trái: nguồn tin */}
          <section className="nv-col">
            <div className="nv-h">1 · Nguồn tin</div>
            <label className="field nv-text">
              <span>
                Nội dung tin <small className="muted no-cap">(link bài báo, mô tả ngắn hoặc dán cả bài)</small>
              </span>
                  <textarea
                    rows={5}
                    value={text}
                    placeholder={'Dán link bài báo (mỗi dòng một link), HOẶC mô tả ngắn 1–3 câu, HOẶC dán cả nội dung bài báo.'}
                    onChange={(e) => onText(e.target.value)}
                    autoFocus
                  />
                  <small className="muted no-cap">
                    {kind ? (
                      <>
                        Nhận ra: <b>{kind}</b> ·{' '}
                      </>
                    ) : null}
                    {det.article
                      ? 'Claude tìm bài gốc + nguồn chính thức để đối chiếu, bổ sung thông tin.'
                      : linkList.length
                        ? 'Claude đọc bài, tìm thêm nguồn độc lập để đối chiếu.'
                        : 'Tự nhận dạng: link → đọc bài; vài câu → mô tả ngắn; đoạn dài → nội dung bài báo.'}
                  </small>
                            </label>
            {refs.length > 0 && (
              <div className="nv-refs">
                <span className="no-cap">
                  <b>Ảnh từ tin — vẽ lại bằng code ({refs.length})</b> · Claude xem để dựng cảnh, ảnh gốc không vào video
                </span>
                <div className="nt-ref-strip">
                  {refs.map((r) => (
                    <div key={r.path} className="nt-ref">
                      <img src={r.url} alt="" referrerPolicy="no-referrer" />
                      <span className="nt-ref-tag no-cap">Vẽ lại</span>
                      <button className="nt-ref-x" title="Bỏ ảnh mẫu" onClick={() => setRefs((x) => x.filter((y) => y.path !== r.path))}>
                        <Icon name="close" size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="nv-tabs">
              {SRC.map(([k, l, ic]) => (
                <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
                  <Icon name={ic} size={14} /> {l}
                  {filled[k] && <span className="nv-dot" />}
                </button>
              ))}
            </div>
            <div className="nv-pane">
              {tab === 'images' && (
                <>
                  {!imgs.length && !pasting && (
                    <div className="nv-paste no-cap">
                      <Icon name="camera" size={20} />
                      <span>
                        Nhấn <kbd>Ctrl</kbd>+<kbd>V</kbd> để dán ảnh vừa sao chép, hoặc bấm Chọn ảnh…
                      </span>
                    </div>
                  )}
                  <div className="nv-imgs">
                    {imgs.map((im, i) => (
                      <div key={im.path} className={'nv-img' + (i === 0 ? ' hook' : '')}>
                        <img src={im.url} alt="" referrerPolicy="no-referrer" />
                        <span className="nv-img-tag">{i === 0 ? 'Ảnh hook' : `Ảnh phụ ${i}`}</span>
                        <div className="nv-img-act">
                          {i > 0 && (
                            <button title="Đặt làm ảnh hook" onClick={() => setImgs((x) => [x[i], ...x.filter((_, k) => k !== i)])}>
                              ★
                            </button>
                          )}
                          <button title="Bỏ ảnh" onClick={() => setImgs((x) => x.filter((_, k) => k !== i))}>
                            <Icon name="close" size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                    {Array.from({ length: pasting }, (_, i) => (
                      <div key={'p' + i} className="nv-img nv-img-busy">
                        Đang dán…
                      </div>
                    ))}
                  </div>
                  <div className="row">
                    <UploadButton
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      label={imgs.length ? 'Thêm ảnh…' : 'Chọn ảnh…'}
                      notify={notify}
                      onDone={(path, nm, f) => setImgs((x) => [...x, { path, name: nm, url: URL.createObjectURL(f) }])}
                    />
                    <input className="grow" value={imgCredit} placeholder="Nguồn ảnh (vd: Cục CSGT)" onChange={(e) => setImgCredit(e.target.value)} />
                  </div>
                  {needRights && (
                    <div className="nv-rights">
                      <select value={imgRights} onChange={(e) => setImgRights(e.target.value)} className={imgRights ? '' : 'need'}>
                        <option value="">— Quyền dùng ảnh (bắt buộc chọn) —</option>
                        {RIGHTS.map(([k, l]) => (
                          <option key={k} value={k}>
                            {l}
                          </option>
                        ))}
                      </select>
                      {imgRights === 'chua-ro' && (
                        <small className="nv-rights-warn no-cap">
                          ⛔ Ảnh chưa rõ quyền có thể bị chủ ảnh khiếu nại (YouTube tính gậy bản quyền). Ghi nguồn không thay cho xin phép — nên dùng ảnh tự chụp / giấy phép mở, hoặc bật “Không dùng ảnh chưa rõ quyền” ở bước Xuất.
                        </small>
                      )}
                    </div>
                  )}
                </>
              )}
              {tab === 'video' && (
                <>
                  {video ? (
                    <div className="nv-file has">
                      <Icon name="film" size={20} />
                      <span className="grow no-cap">{video.split(/[\\/]/).pop()}</span>
                      <button className="icon-btn" title="Bỏ video" onClick={() => setVideo('')}>
                        <Icon name="close" size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="nv-paste no-cap">
                      <Icon name="film" size={20} />
                      <span>
                        {vidPasting ? (
                          'Đang dán video…'
                        ) : (
                          <>
                            Nhấn <kbd>Ctrl</kbd>+<kbd>V</kbd> để dán video vừa sao chép, hoặc bấm Chọn video…
                          </>
                        )}
                      </span>
                    </div>
                  )}
                  <div className="row">
                    <UploadButton accept="video/*" label={video ? 'Đổi video…' : 'Chọn video…'} onDone={(path) => setVideo(path)} notify={notify} />
                  </div>
                </>
              )}
            </div>
            <div className="nv-srcs no-cap">
              {SRC.filter(([k]) => filled[k]).map(([k, l]) => (
                <span key={k} className="chip approved" onClick={() => setTab(k)}>
                  ✓ {l}
                </span>
              ))}
            </div>
          </section>

          {/* ---------- cột phải: cách làm */}
          <section className="nv-col">
            <div className="nv-h">2 · Cách làm</div>
            <div className="nv-grid">
              <div className="field">
                Ngôn ngữ
                <div className="seg">
                  {[['vi', 'Việt'], ['en', 'Anh']].map(([k, l]) => (
                    <button key={k} className={langs.includes(k) ? 'on' : ''} onClick={() => setLangs((x) => (x.includes(k) ? (x.length > 1 ? x.filter((y) => y !== k) : x) : [...x, k]))}>
                      {langs.includes(k) ? '✓ ' : ''}
                      {l}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                Giọng điệu
                <div className="nv-tone">
                  <input
                    type="range"
                    min={0}
                    max={TONES.length - 1}
                    step={1}
                    value={toneIdx}
                    onChange={(e) => setTone(TONES[Number(e.target.value)][0])}
                    style={{ ['--p' as string]: `${(toneIdx / (TONES.length - 1)) * 100}%` } as React.CSSProperties}
                  />
                  <div className="nv-tone-l">
                    {TONES.map(([k, l]) => (
                      <span key={k} className={tone === k ? 'on' : ''} onClick={() => setTone(k)}>
                        {l}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <label className="field">
                Thời lượng
                <select value={dur} onChange={(e) => setDur(Number(e.target.value))}>
                  {DURS.map((x) => (
                    <option key={x} value={x}>
                      {durLabel(x)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Nét vẽ
                <select value={style} onChange={(e) => setStyle(e.target.value)}>
                  {config.styles.map((x: string) => (
                    <option key={x} value={x}>
                      {vn('style', x)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="nv-voice-sum">
              <button type="button" className={'icon-btn nv-voice-btn' + (showVoice ? ' on' : '')} title={showVoice ? 'Ẩn chọn giọng đọc' : 'Đổi giọng đọc'} onClick={() => setShowVoice((x) => !x)}>
                <Icon name="mic" size={16} />
              </button>
              <span className="no-cap" onClick={() => setShowVoice((x) => !x)}>
                Giọng đọc:{' '}
                <b>
                  {langs
                    .filter((lg) => vcat[lg])
                    .map((lg) => voiceName(lg))
                    .join(' · ')}
                </b>
              </span>
            </div>
            {showVoice &&
              langs
              .filter((lg) => vcat[lg])
              .map((lg) => (
                <div key={lg} className="field nv-voice">
                  <span>Giọng đọc{langs.length > 1 ? (lg === 'vi' ? ' tiếng Việt' : ' tiếng Anh') : ''}</span>
                  <div className="nv-voice-row">
                    <select value={voices[lg] ?? ''} onChange={(e) => (audioRef.current?.pause(), setPlaying(''), setVoices((x) => ({ ...x, [lg]: e.target.value })))}>
                      {(['male', 'female'] as const).map((g) => (
                        <optgroup key={g} label={g === 'male' ? 'Giọng nam' : 'Giọng nữ'}>
                          {vcat[lg].voices
                            .filter((v) => v.gender === g)
                            .map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.label} — {v.note}
                                {v.id === vcat[lg].default ? ' (mặc định)' : ''}
                              </option>
                            ))}
                        </optgroup>
                      ))}
                    </select>
                    <button type="button" className={'btn nv-play' + (playing.startsWith(lg) ? ' on' : '')} title="Nghe thử" onClick={() => preview(lg)}>
                      <Icon name={playing.startsWith(lg) ? 'close' : 'play'} size={15} /> {playing.startsWith(lg) ? 'Dừng' : 'Nghe thử'}
                    </button>
                  </div>
                </div>
              ))}
            {langs.length > 1 && (
              <div className="nv-note no-cap">
                <Icon name="swap" size={14} /> 2 video chung một tin: tìm nguồn 1 lần, bản {langs[1] === 'en' ? 'tiếng Anh' : 'tiếng Việt'} viết lại từ cùng nguồn.
              </div>
            )}
            <label className={'nv-auto' + (rauto ? ' on' : '')}>
              <input type="checkbox" checked={rauto} onChange={(e) => setRauto(e.target.checked)} />
              <span>
                <b>Tự động làm hết tới khi ra video</b>
              </span>
            </label>
            {/* câu kết: dùng chung cho mọi loại nguồn; trống cả hai → Claude tự viết câu kết như cũ */}
            <div className="field nv-end">
              <span>
                Câu kết <small className="muted no-cap">(tùy chọn — để trống thì Claude tự viết)</small>
              </span>
              <input value={ending} placeholder="Câu kết mong muốn — vd: Không biết cảm xúc của người mẹ quay video lúc này thế nào?" onChange={(e) => setEnding(e.target.value)} />
              <input value={context} placeholder="Hoặc/và mô tả ngữ cảnh — vd: Mẹ quay con chưa đủ tuổi được bố cho tập lái rồi khoe lên mạng" onChange={(e) => setContext(e.target.value)} />
              {(ending.trim() || context.trim()) && (
                <small className="muted no-cap">
                  {ending.trim() && context.trim()
                    ? 'Claude giữ ý câu kết của bạn, dựa vào ngữ cảnh để viết lại cho đắt (kèm 3 phương án).'
                    : ending.trim()
                      ? 'Claude giữ ý, viết lại cho hay làm câu cuối video (kèm 3 phương án).'
                      : 'Claude dựa vào ngữ cảnh để đề xuất câu kết (kèm 3 phương án); ngữ cảnh không được nói như sự thật nếu nguồn không xác nhận.'}
                </small>
              )}
            </div>
          </section>
        </div>

        <div className="dialog-f nv-f">
          <span className="muted no-cap nv-cost">
            <Icon name="globe" size={13} /> Cần mạng · {langs.length > 1 ? '2 lượt' : '1 lượt'} Claude{filled.video ? ' · chép lời video trên máy' : ''}
          </span>
          <button className="btn" onClick={onClose}>
            Hủy
          </button>
          <button className="btn primary" disabled={busy || !config.claude || !ready} onClick={start}>
            {rauto ? (
              <>
                <Icon name="zap" size={16} /> Bắt đầu tự động
              </>
            ) : (
              <>
                <Icon name="search" size={16} /> Tìm nguồn và viết kịch bản
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
