import React, { useState } from 'react';
import type { View } from '../App';
import { Json } from '../api';
import { Icon, SKILL_ICON } from '../Icons';
import { vn } from '../i18n';
import { fmtDur, fmtLong, useNow } from './Progress';
import { ClaudeAccount } from './ClaudeAccount';
import { GeminiToggle } from './GeminiToggle';

/** Cột trái: logo, Thư viện, dự án nhóm theo skill (đóng/mở được), thời gian đã tốn từng dự án. */
export const Sidebar: React.FC<{
  skills: Json[];
  projects: Json[];
  libraryCount: number;
  view: View;
  onLibrary: () => void;
  onHinh: () => void;
  onNguonTin: () => void;
  onHoatCanh: () => void;
  onAmThanh: () => void;
  /** điện thoại: menu trượt đang mở */
  open?: boolean;
  onOpen: (name: string, type: string) => void;
  onNew: () => void;
  notify: (m: string, err?: boolean) => void;
  acctBump: number;
}> = ({ skills, projects, libraryCount, view, open, onLibrary, onHinh, onNguonTin, onHoatCanh, onAmThanh, onOpen, onNew, notify, acctBump }) => {
  const [closed, setClosed] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem('aw.closed') || '{}');
    } catch {
      return {};
    }
  });
  const now = useNow(projects.some((p) => p.running));
  const toggle = (id: string) => {
    const next = { ...closed, [id]: !closed[id] };
    setClosed(next);
    localStorage.setItem('aw.closed', JSON.stringify(next));
  };
  const total = projects.reduce((a, p) => a + (p.totalSecs ?? 0), 0);

  return (
    <aside className={'side' + (open ? ' open' : '')}>
      <div className="logo">
        <img className="logo-mark" src="/logo.png" alt="WocaNews" />
        <div className="logo-text">
          WocaNews
          <small>Video tin tức dọc 9:16</small>
        </div>
      </div>
      <button className="btn primary btn-new wide" onClick={onNew}>
        <Icon name="plus" size={16} stroke={2.6} /> Tạo video mới
      </button>
      <div className="nav">
        <button className={'nav-item' + (view.kind === 'nguontin' ? ' on' : '')} onClick={onNguonTin}>
          <Icon name="flame" /> Nguồn tin hôm nay
        </button>
        <button className={'nav-item' + (view.kind === 'library' ? ' on' : '')} onClick={onLibrary}>
          <Icon name="library" /> Thư viện video <span className="count">{libraryCount}</span>
        </button>
        <button className={'nav-item' + (view.kind === 'hinh' ? ' on' : '')} onClick={onHinh}>
          <Icon name="shapes" /> Thư viện hình
        </button>
        <button className={'nav-item' + (view.kind === 'hoatcanh' ? ' on' : '')} onClick={onHoatCanh}>
          <Icon name="film" /> Thư viện hoạt cảnh
        </button>
        <button className={'nav-item' + (view.kind === 'amthanh' ? ' on' : '')} onClick={onAmThanh}>
          <Icon name="music" /> Thư viện âm thanh
        </button>
      </div>
      <div className="groups">
        {skills.map((sk) => {
          const items = projects.filter((p) => (p.type === 'vocab' ? 'vocab' : p.type === 'parody' ? 'parody' : p.type) === sk.id);
          const isClosed = !!closed[sk.id];
          return (
            <div key={sk.id}>
              <button className={'group-h' + (isClosed ? ' closed' : '')} onClick={() => toggle(sk.id)}>
                <span className="dot" style={{ background: `var(--skill-${sk.id})` }} />
                {sk.short}
                <span style={{ opacity: 0.7 }}>{items.length || ''}</span>
                <span className="chev">
                  <Icon name="chevron" size={14} />
                </span>
              </button>
              {!isClosed &&
                (items.length ? (
                  items.map((p) => {
                    const on = view.kind === 'project' && view.name === p.name;
                    return (
                      <button key={p.name} className={'proj' + (on ? ' on' : '')} onClick={() => onOpen(p.name, p.type)}>
                        <span className="proj-title">{p.title || p.name}</span>
                        <span className="proj-meta">
                          {Object.entries(p.countries ?? {}).map(([c, st]) => (
                            <span key={c} className={'chip lang ' + st} title={vn('country', c)}>
                              {c.toUpperCase()}
                            </span>
                          ))}
                          <span title="Tổng thời gian máy đã chạy cho dự án này">
                            <Icon name="clock" size={11} /> {fmtLong((p.totalSecs ?? 0) + (p.running ? now - p.running.started : 0))}
                          </span>
                          {p.videos ? <span>· {p.videos} video</span> : null}
                        </span>
                        {p.running && (
                          <>
                            <span className="proj-run">
                              <span className="spinner" /> {vn('job', p.running.kind)} · {fmtDur(now - p.running.started)}
                            </span>
                            <span className="mini-bar">
                              <div style={{ width: `${Math.round((p.running.progress ?? 0) * 100)}%` }} />
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })
                ) : (
                  <div className="group-empty">{sk.ready ? 'Chưa có dự án' : 'Sắp có'}</div>
                ))}
            </div>
          );
        })}
      </div>
      <ClaudeAccount notify={notify} bump={acctBump} />
      <GeminiToggle notify={notify} />
      <div className="side-foot">
        <span title="Tổng thời gian máy đã chạy">
          <Icon name="clock" size={11} /> {fmtLong(total)}
        </span>
        <a href="/dien-thoai" target="_blank" rel="noreferrer" title="Hướng dẫn cài WocaNews lên điện thoại qua mạng nội bộ">
          <Icon name="download" size={11} /> Cài lên điện thoại
        </a>
      </div>
    </aside>
  );
};

export const SkillIcon: React.FC<{ id: string; size?: number }> = ({ id, size = 18 }) => <Icon name={SKILL_ICON[id] ?? 'sparkle'} size={size} />;
