import {
  Bookmark,
  Check,
  ChevronDown,
  Disc3,
  Eye,
  Hash,
  Heart,
  Headphones,
  Instagram,
  Link2,
  MessageCircle,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  Radio,
  Search,
  Send,
  Share2,
  Sparkles,
  UserRound,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";

type Tab = "home" | "live" | "discover" | "profile";

type VideoItem = {
  id: string;
  creator: string;
  displayName: string;
  avatar: string;
  title: string;
  caption: string;
  tags: string[];
  sound: string;
  views: number;
  likes: number;
  comments: number;
  cover: string;
  video: string;
  isLive?: boolean;
};

type LiveRoom = {
  id: string;
  creator: string;
  name: string;
  avatar: string;
  cover: string;
  viewers: string;
  title: string;
  category: string;
};

const VIDEO_URL = "/api/media/stream/mt-baker";
const MAX_VIDEO_DURATION_SECONDS = 30 * 60;
const MAX_VIDEO_SIZE_BYTES = 4 * 1024 * 1024 * 1024;

const videos: VideoItem[] = [
  {
    id: "night-market",
    creator: "minhthu.daily",
    displayName: "Minh Thư",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&q=85",
    title: "Một vòng chợ đêm Đà Lạt",
    caption: "Đêm nay Đà Lạt có gì? Đi cùng mình khám phá một góc rất thơm và rất chill nhé.",
    tags: ["dalat", "nightwalk", "fyp"],
    sound: "original sound — minhthu.daily",
    views: 128000,
    likes: 18400,
    comments: 243,
    cover: "https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=1080&q=90",
    video: VIDEO_URL,
  },
  {
    id: "studio-session",
    creator: "linh.vu",
    displayName: "Linh Vũ",
    avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=160&q=85",
    title: "Studio session — 20:45",
    caption: "Một chút ánh tím, một chút bass và rất nhiều năng lượng cho tối thứ bảy.",
    tags: ["music", "livemix", "vitaminlive"],
    sound: "Midnight Radio — L. Vũ",
    views: 89000,
    likes: 12600,
    comments: 178,
    cover: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1080&q=90",
    video: VIDEO_URL,
    isLive: true,
  },
  {
    id: "street-food",
    creator: "bepnho.sai",
    displayName: "Bếp Nhỏ Sài Gòn",
    avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=160&q=85",
    title: "Bánh tráng nướng 15k",
    caption: "Món ăn đường phố không cần cầu kỳ. Giòn, thơm, cay nhẹ — thế là đủ vui.",
    tags: ["saigon", "streetfood", "15k"],
    sound: "Nắng Sài Gòn — acoustic version",
    views: 43000,
    likes: 7100,
    comments: 96,
    cover: "https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=1080&q=90",
    video: VIDEO_URL,
  },
];

const liveRooms: LiveRoom[] = [
  {
    id: "live-1",
    creator: "linh.vu",
    name: "Linh Vũ",
    avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=160&q=85",
    cover: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=900&q=90",
    viewers: "2,4K",
    title: "Late night studio session",
    category: "Âm nhạc",
  },
  {
    id: "live-2",
    creator: "anhkhoa.fit",
    name: "Anh Khoa",
    avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=85",
    cover: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=90",
    viewers: "864",
    title: "Tập cùng Khoa — 30 phút",
    category: "Thể thao",
  },
  {
    id: "live-3",
    creator: "mocstudio",
    name: "Mộc Studio",
    avatar: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=160&q=85",
    cover: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=90",
    viewers: "526",
    title: "Vẽ cùng nhau — không deadline",
    category: "Sáng tạo",
  },
];

const discoverTags = ["#fyp", "#dalat", "#livemusic", "#streetfood", "#saigon", "#nightwalk"];

function formatCount(value: number) {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}K`;
  return String(value);
}

function BrandMark() {
  return (
    <div className="brand-lockup" aria-label="VITAMIN.LIVE">
      <span className="brand-mark"><span /></span>
      <span className="brand-name">VITAMIN<span>.LIVE</span></span>
    </div>
  );
}

function LoginModal({ onClose }: { onClose: () => void }) {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!email || !password) {
      toast.error("Nhập email và mật khẩu để tiếp tục.");
      return;
    }
    startLogin();
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <section className="login-modal" onMouseDown={(event) => event.stopPropagation()}>
        <button className="modal-close" aria-label="Đóng" onClick={onClose}><X size={20} /></button>
        <div className="login-glow login-glow-top" />
        <div className="login-glow login-glow-bottom" />
        <div className="login-content">
          <BrandMark />
          <p className="modal-kicker">BẮT ĐÚNG NHỊP</p>
          <h2>Đăng nhập tài khoản</h2>
          <p className="modal-description">Theo dõi creator bạn yêu thích và lưu lại những khoảnh khắc đang diễn ra.</p>
          <form onSubmit={submit}>
            <label className="field-label">Email</label>
            <div className="login-field"><span>@</span><input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Nhập email của bạn" type="email" /></div>
            <label className="field-label">Mật khẩu</label>
            <div className="login-field"><span>••</span><input value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Mật khẩu" type={showPassword ? "text" : "password"} /><button type="button" className="field-action" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Ẩn" : "Hiện"}</button></div>
            <div className="login-options"><label><input type="checkbox" /> <span>Ghi nhớ</span></label><button type="button" onClick={() => toast.info("Tính năng khôi phục mật khẩu sẽ được nối sau.")}>Quên mật khẩu?</button></div>
            <button className="gradient-button" type="submit">ĐĂNG NHẬP</button>
          </form>
          <div className="or-divider"><span>Hoặc tiếp tục với</span></div>
          <div className="social-login-row">
            <button type="button" onClick={() => startLogin("google")}><strong className="google-g">G</strong> Tiếp tục với Google</button>
            <button type="button" onClick={() => startLogin("github")}><strong className="github-mark">●</strong> Tiếp tục với GitHub</button>
          </div>
          <p className="signup-copy">Chưa có tài khoản? <button onClick={() => toast.info("Form đăng ký sẽ dùng chung luồng xác thực.")}>Đăng ký</button></p>
        </div>
      </section>
    </div>
  );
}

function VideoCard({
  item,
  liked,
  saved,
  followed,
  muted,
  onLike,
  onSave,
  onFollow,
  onComment,
  onShare,
  onMute,
  onOpenComments,
}: {
  item: VideoItem;
  liked: boolean;
  saved: boolean;
  followed: boolean;
  muted: boolean;
  onLike: () => void;
  onSave: () => void;
  onFollow: () => void;
  onComment: () => void;
  onShare: () => void;
  onMute: () => void;
  onOpenComments: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(false);

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    if (paused) {
      video.play().catch(() => undefined);
      setPaused(false);
    } else {
      video.pause();
      setPaused(true);
    }
  };

  return (
    <article className="video-card" onDoubleClick={onLike}>
      <img className="video-poster" src={item.cover} alt="" />
      <video
        ref={videoRef}
        className="video-player"
        src={item.video}
        poster={item.cover}
        autoPlay
        loop
        muted={muted}
        playsInline
        preload="auto"
        disablePictureInPicture
        controlsList="nodownload noremoteplayback"
      />
      <div className="video-shade" />
      <button className="video-click-layer" aria-label={paused ? "Phát video" : "Tạm dừng video"} onClick={togglePlayback}>
        {paused && <span className="pause-indicator"><Play size={32} fill="white" /></span>}
      </button>
      <div className="video-topline">
        <span className="feed-label"><Sparkles size={13} /> Dành cho bạn</span>
        {item.isLive ? <span className="live-pill"><i /> LIVE</span> : <span className="quiet-pill">Đang phát</span>}
      </div>
      <button className="sound-toggle" aria-label={muted ? "Bật âm thanh" : "Tắt âm thanh"} onClick={onMute}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
      {paused && <>
        <div className="video-info">
          <div className="creator-line"><img src={item.avatar} alt="" /><div><strong>@{item.creator}</strong><span>{item.displayName}</span></div><button className={followed ? "following-button" : "follow-button"} onClick={onFollow}>{followed ? <><Check size={13} /> Đang theo dõi</> : <><Plus size={14} /> Theo dõi</>}</button></div>
          <h2>{item.title}</h2>
          <p>{item.caption}</p>
          <div className="tag-row">{item.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>
          <div className="sound-line"><Disc3 size={14} /><span>{item.sound}</span></div>
        </div>
        <div className="action-rail">
          <button className={liked ? "action-button active" : "action-button"} onClick={onLike}><Heart size={23} fill={liked ? "currentColor" : "none"} /><span>{formatCount(item.likes + (liked ? 1 : 0))}</span></button>
          <button className="action-button" onClick={onComment}><MessageCircle size={23} /><span>{formatCount(item.comments)}</span></button>
          <button className={saved ? "action-button active" : "action-button"} onClick={onSave}><Bookmark size={22} fill={saved ? "currentColor" : "none"} /><span>{saved ? "Đã lưu" : "Lưu"}</span></button>
          <button className="action-button" onClick={onShare}><Share2 size={22} /><span>Chia sẻ</span></button>
          <button className="action-button more-button" aria-label="Thêm"><MoreHorizontal size={22} /></button>
        </div>
      </>}
      <div className="sound-disc"><Disc3 size={16} /></div>
      {item.isLive && <div className="now-playing"><Radio size={13} /> Đang có {formatCount(item.views)} người xem</div>}
      {paused && <button className="comment-hint" onClick={onOpenComments}><MessageCircle size={14} /> Bình luận về video này...</button>}
    </article>
  );
}

function LivePanel({ onWatch }: { onWatch: (room: LiveRoom) => void }) {
  return (
    <section className="page-panel live-panel">
      <div className="panel-heading"><div><span className="eyebrow"><i className="live-dot" /> LIVE NOW</span><h1>Đang diễn ra</h1><p>Những phiên live đang lên sóng ngay lúc này.</p></div><button className="outline-button"><Eye size={16} /> Lịch live</button></div>
      <div className="live-grid">{liveRooms.map((room) => <button className="live-card" key={room.id} onClick={() => onWatch(room)}><div className="live-cover"><img src={room.cover} alt="" /><span><i /> LIVE</span><small><Users size={12} /> {room.viewers}</small><div className="play-circle"><Play size={19} fill="white" /></div></div><div className="live-card-copy"><img src={room.avatar} alt="" /><div><strong>{room.title}</strong><span>@{room.creator} · {room.category}</span></div></div></button>)}</div>
      <div className="panel-section-title"><span>Đề xuất cho bạn</span><button onClick={() => toast.info("Đang cập nhật thêm phiên live.")}>Xem tất cả <ChevronDown size={15} /></button></div>
      <div className="creator-strip">{["phuonganh", "nhaann", "kenhnghiem"].map((name, index) => <div className="creator-chip" key={name}><img src={videos[index % videos.length].avatar} alt="" /><div><strong>{name}</strong><span>{index + 2} phút trước</span></div><button>+</button></div>)}</div>
    </section>
  );
}

function DiscoverPanel({ onSearch }: { onSearch: (value: string) => void }) {
  const [query, setQuery] = useState("");
  return (
    <section className="page-panel discover-panel">
      <div className="panel-heading"><div><span className="eyebrow"><Search size={13} /> DISCOVER</span><h1>Khám phá</h1><p>Điều gì đang khiến cộng đồng dừng lại xem?</p></div></div>
      <form className="discover-search" onSubmit={(event) => { event.preventDefault(); onSearch(query); }}><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm creator, hashtag, âm thanh..." /><button type="submit">Tìm</button></form>
      <div className="section-label"><Hash size={15} /> Hashtag đang lên</div>
      <div className="hashtag-grid">{discoverTags.map((tag, index) => <button key={tag} onClick={() => { setQuery(tag); onSearch(tag); }}><span>{tag}</span><small>{formatCount(128000 - index * 13200)} lượt xem</small></button>)}</div>
      <div className="section-label creators-label"><Users size={15} /> Creator đáng theo dõi</div>
      <div className="creator-list">{videos.map((item) => <div className="discover-creator" key={item.creator}><img src={item.avatar} alt="" /><div><strong>{item.displayName}</strong><span>@{item.creator} · {formatCount(item.views)} lượt xem</span></div><button onClick={() => toast.success(`Đã theo dõi @${item.creator}`)}>Theo dõi</button></div>)}</div>
    </section>
  );
}

function ProfilePanel({ onConnect }: { onConnect: () => void }) {
  return (
    <section className="page-panel profile-panel">
      <div className="profile-hero"><div className="profile-avatar"><img src={videos[0].avatar} alt="" /><span /></div><div className="profile-copy"><span className="eyebrow">CREATOR PROFILE</span><h1>Thuong Huynh</h1><p>@thuong.live · Người thích bắt đúng nhịp</p><div className="profile-stats"><span><strong>24</strong> Đang theo dõi</span><span><strong>1.2K</strong> Người theo dõi</span><span><strong>86</strong> Video</span></div></div><button className="icon-outline" aria-label="Cài đặt"><MoreHorizontal size={20} /></button></div>
      <div className="instagram-card"><div className="instagram-icon"><Instagram size={22} /></div><div><span className="eyebrow">NGUỒN NỘI DUNG</span><h3>Kết nối Instagram</h3><p>Đồng bộ video và livestream từ tài khoản Instagram của bạn.</p></div><button className="gradient-button small" onClick={onConnect}><Link2 size={15} /> Kết nối</button></div>
      <div className="profile-tabs"><button className="active"><span>▦</span> Video</button><button><Heart size={15} /> Đã thích</button></div>
      <div className="profile-grid">{videos.map((item) => <div key={item.id} className="profile-tile"><img src={item.cover} alt={item.title} /><span><Eye size={12} /> {formatCount(item.views)}</span></div>)}</div>
    </section>
  );
}

function CommentsSheet({ onClose }: { onClose: () => void }) {
  const [comment, setComment] = useState("");
  return <div className="comments-backdrop" onMouseDown={onClose}><section className="comments-sheet" onMouseDown={(event) => event.stopPropagation()}><div className="sheet-handle" /><div className="sheet-header"><strong>Bình luận <span>243</span></strong><button onClick={onClose}><X size={18} /></button></div><div className="comment-list"><div><img src={videos[1].avatar} alt="" /><p><strong>linh.vu</strong> Ánh sáng đẹp quá, xem cuốn thật sự!<small>2 phút trước · Trả lời</small></p><Heart size={15} /></div><div><img src={videos[2].avatar} alt="" /><p><strong>bepnho.sai</strong> Địa điểm này ở đâu vậy bạn?<small>5 phút trước · Trả lời</small></p><Heart size={15} /></div><div><img src={videos[0].avatar} alt="" /><p><strong>minhthu.daily</strong> Lưu lại cuối tuần đi ngay ✨<small>8 phút trước · Trả lời</small></p><Heart size={15} /></div></div><form className="comment-form" onSubmit={(event) => { event.preventDefault(); if (!comment.trim()) return; toast.success("Đã gửi bình luận demo."); setComment(""); }}><img src={videos[0].avatar} alt="" /><input value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Thêm bình luận..." /><button type="submit"><Send size={17} /></button></form></section></div>;
}

export default function Home() {
  const { isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>("home");
  const [loginOpen, setLoginOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [connected, setConnected] = useState(false);
  const [muted, setMuted] = useState(true);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [followed, setFollowed] = useState<Record<string, boolean>>({});
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const handleSearch = (query: string) => {
    if (!query.trim()) return;
    toast.success(`Đang tìm kiếm “${query}”`);
  };

  const handleVideoUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!isAuthenticated) {
      toast.info("Đăng nhập để lưu video vào object storage.");
      setLoginOpen(true);
      event.target.value = "";
      return;
    }
    if (file.size <= 0 || file.size > MAX_VIDEO_SIZE_BYTES) {
      toast.error("Video phải lớn hơn 0 và không vượt quá 4GB.");
      event.target.value = "";
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    const probe = document.createElement("video");
    probe.preload = "metadata";
    probe.onloadedmetadata = async () => {
      URL.revokeObjectURL(previewUrl);
      if (probe.duration > MAX_VIDEO_DURATION_SECONDS) {
        toast.error("Video vượt quá giới hạn 30 phút.");
        event.target.value = "";
        return;
      }

      if (!Number.isFinite(probe.duration) || probe.duration <= 0) {
        toast.error("Không đọc được thời lượng video.");
        event.target.value = "";
        return;
      }
      const loadingToast = toast.loading("Đang tạo phiên upload...");
      try {
        const response = await fetch("/api/media/uploads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ filename: file.name, contentType: file.type, sizeBytes: file.size }),
        });
        const payload = (await response.json()) as { sessionId?: string; uploadUrl?: string; error?: string };
        if (!response.ok || !payload.sessionId || !payload.uploadUrl) throw new Error(payload.error || "Không thể tạo phiên upload");

        const uploadResponse = await fetch(payload.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": file.type },
          body: file,
        });
        if (!uploadResponse.ok) throw new Error("Object storage từ chối file video");
        toast.loading("Đang xác nhận và xử lý video...", { id: loadingToast });
        const completeResponse = await fetch(`/api/media/uploads/${payload.sessionId}/complete`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ sizeBytes: file.size, durationSeconds: probe.duration }),
        });
        const completePayload = (await completeResponse.json()) as { status?: string; error?: string };
        if (!completeResponse.ok || completePayload.status !== "ready") {
          throw new Error(completePayload.error || "Video chưa sẵn sàng để phát");
        }
        toast.success(`Đã lưu “${file.name}” vào object storage và sẵn sàng phát.`, { id: loadingToast });
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Upload video thất bại.");
      } finally {
        toast.dismiss(loadingToast);
        event.target.value = "";
      }
    };
    probe.onerror = () => {
      URL.revokeObjectURL(previewUrl);
      toast.error("Không đọc được video này.");
      event.target.value = "";
    };
    probe.src = previewUrl;
  };

  const tabLabel: Record<Tab, string> = { home: "Dành cho bạn", live: "LIVE", discover: "Khám phá", profile: "Hồ sơ" };

  return (
    <div className="app-shell">
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      <header className="topbar"><BrandMark /><div className="topbar-center"><button className={activeTab === "home" ? "top-tab active" : "top-tab"} onClick={() => setActiveTab("home")}>Dành cho bạn</button><button className={activeTab === "live" ? "top-tab active" : "top-tab"} onClick={() => setActiveTab("live")}><i className="live-dot" /> LIVE</button><button className="top-tab" onClick={() => setActiveTab("discover")}><Search size={14} /> Tìm kiếm</button></div><div className="topbar-actions"><button className="round-action" aria-label="Tìm kiếm" onClick={() => setActiveTab("discover")}><Search size={18} /></button><button className="login-button" onClick={() => setLoginOpen(true)}>Đăng nhập <span>↗</span></button></div></header>
      <main className="content-stage">
        <div className="mobile-page-heading"><span>{activeTab === "home" ? "Dành cho bạn" : tabLabel[activeTab]}</span><button onClick={() => setActiveTab("discover")}><Search size={18} /></button></div>
        {activeTab === "home" && <section className="feed-scroller">{videos.map((item) => <VideoCard key={item.id} item={item} liked={!!liked[item.id]} saved={!!saved[item.id]} followed={!!followed[item.creator]} muted={muted} onLike={() => setLiked((current) => ({ ...current, [item.id]: !current[item.id] }))} onSave={() => { setSaved((current) => ({ ...current, [item.id]: !current[item.id] })); toast.success(saved[item.id] ? "Đã bỏ khỏi mục đã lưu." : "Đã lưu vào bộ sưu tập."); }} onFollow={() => { setFollowed((current) => ({ ...current, [item.creator]: !current[item.creator] })); toast.success(followed[item.creator] ? `Đã bỏ theo dõi @${item.creator}` : `Đã theo dõi @${item.creator}`); }} onComment={() => setCommentsOpen(true)} onOpenComments={() => setCommentsOpen(true)} onShare={() => { navigator.clipboard?.writeText(window.location.href); toast.success("Đã sao chép link video."); }} onMute={() => setMuted((current) => !current)} />)}</section>}
        {activeTab === "live" && <LivePanel onWatch={(room) => toast.success(`Đang mở phiên live của ${room.name}`)} />}
        {activeTab === "discover" && <DiscoverPanel onSearch={handleSearch} />}
        {activeTab === "profile" && <ProfilePanel onConnect={() => { setConnected((current) => !current); toast.success(connected ? "Đã ngắt kết nối Instagram." : "Đã kết nối Instagram demo."); }} />}
        <aside className="desktop-rail"><div className="rail-card rail-live"><div className="rail-card-heading"><span><i className="live-dot" /> ĐANG LIVE</span><button onClick={() => setActiveTab("live")}>Xem tất cả</button></div><div className="rail-live-feature"><img src={liveRooms[0].cover} alt="" /><div><strong>{liveRooms[0].title}</strong><span><img src={liveRooms[0].avatar} alt="" /> @{liveRooms[0].creator} · {liveRooms[0].viewers} đang xem</span></div><button className="play-circle" onClick={() => setActiveTab("live")}><Play size={14} fill="white" /></button></div></div><div className="rail-card connect-rail"><div className="rail-instagram"><Instagram size={18} /></div><div><span className="eyebrow">NGUỒN CỦA BẠN</span><h3>Instagram</h3><p>{connected ? "Đã kết nối demo" : "Chưa kết nối tài khoản"}</p></div><button className={connected ? "connected-button" : "plus-button"} onClick={() => { setConnected((current) => !current); toast.success(connected ? "Đã ngắt kết nối Instagram." : "Đã kết nối Instagram demo."); }}>{connected ? <Check size={15} /> : <Plus size={17} />}</button></div><div className="rail-note"><Headphones size={15} /><span>Âm thanh của bạn<br /><strong>Chạm để tạo playlist</strong></span><button>→</button></div></aside>
      </main>
      <input ref={uploadInputRef} data-testid="video-upload-input" className="hidden-upload-input" type="file" accept="video/*" onChange={handleVideoUpload} />
      <nav className="bottom-nav"><button className={activeTab === "home" ? "active" : ""} onClick={() => setActiveTab("home")}><Sparkles size={20} /><span>Feed</span></button><button className={activeTab === "live" ? "active" : ""} onClick={() => setActiveTab("live")}><Radio size={20} /><span>LIVE</span></button><button className="create-button" data-testid="open-video-upload" title="Đăng video tối đa 30 phút" aria-label="Đăng video tối đa 30 phút" onClick={() => uploadInputRef.current?.click()}><Plus size={22} /></button><button className={activeTab === "discover" ? "active" : ""} onClick={() => setActiveTab("discover")}><Search size={20} /><span>Khám phá</span></button><button className={activeTab === "profile" ? "active" : ""} onClick={() => setActiveTab("profile")}><UserRound size={20} /><span>Hồ sơ</span></button></nav>
      {loginOpen && <LoginModal onClose={() => setLoginOpen(false)} />}
      {commentsOpen && <CommentsSheet onClose={() => setCommentsOpen(false)} />}
    </div>
  );
}
