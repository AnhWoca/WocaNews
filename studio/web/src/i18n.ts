import SCENES from '../../src/components/scenes.json';
// Nhãn tiếng Việt cho giao diện. Giá trị lưu trong script.json giữ nguyên (tiếng Anh) để pipeline đọc.
const DICT: Record<string, Record<string, string>> = {
  setting: {
    stairwell: 'Cầu thang chung cư',
    living_room: 'Phòng khách',
    cafe: 'Quán cà phê',
    office: 'Văn phòng',
    street: 'Đường phố',
    kitchen: 'Nhà bếp',
    news_studio: 'Trường quay tin tức',
    night_sky: 'Bầu trời đêm',
    city: 'Thành phố',
    nature: 'Núi rừng',
    beach: 'Bãi biển',
    classroom: 'Lớp học',
    hospital: 'Bệnh viện',
    finance: 'Sàn tài chính',
    stadium: 'Sân vận động',
    tech: 'Phòng công nghệ',
    house: 'Nhà cửa',
    river: 'Sông',
    mountain: 'Núi',
    forest: 'Rừng',
    forest_fire: 'Cháy rừng',
    farm: 'Ruộng đồng',
    village: 'Làng quê',
    market: 'Chợ',
    park: 'Công viên',
    road: 'Đường phố, giao thông',
    airport: 'Sân bay',
    factory: 'Nhà máy',
    underwater: 'Đáy biển',
    desert: 'Sa mạc',
    snow_land: 'Xứ tuyết',
    construction: 'Công trường',
    flood: 'Lũ lụt',
  },
  emotion: {
    neutral: 'Bình thường',
    happy: 'Vui',
    angry: 'Tức giận',
    shocked: 'Sốc',
    smug: 'Đắc ý',
    sad: 'Buồn',
    confused: 'Bối rối',
  },
  action: {
    idle: 'Đứng yên',
    talk: 'Nói (vung tay)',
    point: 'Chỉ tay',
    wave: 'Vẫy tay',
    facepalm: 'Ôm mặt',
    arms_up: 'Giơ hai tay',
    shrug: 'Nhún vai',
    cross_arms: 'Khoanh tay',
    think: 'Chống cằm',
    carry: 'Khiêng đồ',
  },
  role: {
    setup: 'Dẫn dắt',
    escalate: 'Đẩy cao trào',
    punchline: 'Câu chốt',
    other: 'Khác',
  },
  style: {
    cutout: 'Cắt giấy',
    kawaii: 'Dễ thương',
    mascot: 'Linh vật',
  },
  enter: {
    none: 'Có sẵn',
    pop: 'Bật ra',
    left: 'Trượt từ trái',
    right: 'Trượt từ phải',
  },
  prop: {
    fridge: 'Tủ lạnh',
    box: 'Thùng carton',
  },
  propField: {
    x: 'Ngang',
    y: 'Dọc',
    rot: 'Xoay (độ)',
    scale: 'Cỡ',
  },
  status: {
    approved: 'Đã duyệt',
    draft: 'Nháp',
    queued: 'Chờ',
    running: 'Đang chạy',
    done: 'Xong',
    error: 'Lỗi',
  },
  job: {
    analyze: 'Phân tích',
    preview: 'Xem trước',
    build: 'Xuất video',
    claude: 'Claude',
    auto: 'Tự động từ đầu tới cuối',
    vocab_plan: 'Soạn bảng từ',
    vocab_preview: 'Dựng bản xem trước',
    vocab_render: 'Xuất lại video (chữ đã chỉnh)',
    vocab_build: 'Xuất video',
    vocab_auto: 'Soạn và dựng tự động',
    real_analyze: 'Chuẩn bị',
    real_preview: 'Dựng bản xem trước',
    real_build: 'Xuất video',
    real_auto: 'Tự động từ đầu tới cuối',
    real_localize: 'Viết bản ngôn ngữ khác',
    real_ending: 'Viết lại câu kết',
  },
  hashtag: {
    broad: 'Thẻ # rộng',
    niche: 'Thẻ # ngách',
    brand: 'Thẻ # thương hiệu',
  },
  cast: {
    lead: 'Nam chính',
    friend_m: 'Bạn nam',
    friend_f: 'Bạn nữ',
    mom: 'Mẹ',
    dad: 'Bố',
    boss: 'Sếp',
  },
  country: {
    vi: 'Tiếng Việt',
    en: 'Tiếng Anh (Mỹ)',
    ar: 'Tiếng Ả Rập',
    hi: 'Tiếng Hindi',
  },
  video: {
    'final.mp4': 'Bản chính',
    'final_cutout.mp4': 'Bản cắt giấy',
    'final_kawaii.mp4': 'Bản dễ thương',
    'final_mascot.mp4': 'Bản linh vật',
  },
  doc: {
    'report.md': 'Báo cáo',
    'report_kawaii.md': 'Báo cáo (dễ thương)',
    'report_mascot.md': 'Báo cáo (linh vật)',
    'report_cutout.md': 'Báo cáo (cắt giấy)',
    'seo.txt': 'Tiêu đề, mô tả, thẻ #',
    'seo.json': 'Khai báo AI (seo.json)',
    'qa_khac_biet.md': 'Kiểm tra khác biệt',
    'subtitles.srt': 'Phụ đề (.srt)',
  },
};

/** Nhãn tiếng Việt; không có trong từ điển thì trả nguyên giá trị. */
// nhãn 54 bối cảnh dạng công thức lấy thẳng từ scenes.json (trường "vi"); bối cảnh thư viện s_… hiện tên không tiền tố
for (const [k, v] of Object.entries(SCENES as Record<string, { vi: string }>)) DICT.setting[k] = v.vi.charAt(0).toUpperCase() + v.vi.slice(1);

export const vn = (group: keyof typeof DICT | string, key: string | undefined | null): string =>
  (key != null && DICT[group]?.[key]) || (group === 'setting' && key?.startsWith('s_') ? key.slice(2).replace(/_/g, ' ') : String(key ?? ''));

/** Tên nhân vật hiển thị: "Nam chính (Woca)" thay vì "lead". */
export const castName = (key: string, label?: string) => {
  const role = vn('cast', key);
  return label && label !== role ? `${role} — ${label}` : role;
};
