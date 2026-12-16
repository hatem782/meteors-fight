import './ProgressBar.css';

interface ProgressBarProps {
  /** 0..1 */
  value: number;
  variant?: 'default' | 'danger' | 'xp' | 'hp';
  title?: string;
}

export function ProgressBar({ value, variant = 'default', title }: ProgressBarProps) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className={`progress progress--${variant}`} title={title}>
      <div className="progress__fill" style={{ width: `${pct}%` }} />
    </div>
  );
}
