import React from 'react';
import { Icon } from '../Icons';

export type StepItem = { key: string; label: string; state: 'done' | 'stale' | 'todo'; note: string };

/** Thanh các bước: số tròn, ✓ khi xong, ! khi cần làm lại, đường nối xanh khi đã qua. */
export const Stepper: React.FC<{ steps: StepItem[]; current: string; onGo: (k: string) => void }> = ({ steps, current, onGo }) => (
  <nav className="stepper">
    {steps.map((s, i) => (
      <React.Fragment key={s.key}>
        {i > 0 && <span className={'step-line' + (steps[i - 1].state === 'done' ? ' done' : '')} />}
        <button className={'step ' + s.state + (current === s.key ? ' on' : '')} title={s.note} onClick={() => onGo(s.key)}>
          <span className="num">{s.state === 'done' ? <Icon name="check" size={14} stroke={3} /> : s.state === 'stale' ? '!' : i + 1}</span>
          {s.label}
        </button>
      </React.Fragment>
    ))}
  </nav>
);

/** Đầu trang của một dự án: đường dẫn, tên, nhãn skill, các nút. */
export const ProjectHeader: React.FC<{ title: string; skill: { id: string; name: string }; children?: React.ReactNode; onDelete?: () => void }> = ({
  title,
  skill,
  children,
  onDelete,
}) => (
  <header className="top">
    <div>
      <div className="crumb">
        <span className="skill-badge" style={{ background: `var(--skill-${skill.id})` }}>
          {skill.name}
        </span>
      </div>
      <h1 style={{ marginTop: 4 }}>{title}</h1>
    </div>
    <div className="grow" />
    {children}
    {onDelete && (
      <button className="icon-btn" title="Xóa dự án (chuyển vào thùng rác)" aria-label="Xóa dự án" onClick={onDelete}>
        <Icon name="trash" size={17} />
      </button>
    )}
  </header>
);
