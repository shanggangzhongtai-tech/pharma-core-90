import { SUBJECT_MAP, type SubjectId } from '../types/pharma';

interface SubjectBadgeProps {
  subject: SubjectId;
  size?: 'xs' | 'sm' | 'md';
  short?: boolean;
}

export function SubjectBadge({ subject, size = 'sm', short = false }: SubjectBadgeProps) {
  const meta = SUBJECT_MAP[subject];
  const sizeClass =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[11px]'
      : size === 'md'
      ? 'px-3 py-1 text-sm'
      : 'px-2.5 py-0.5 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${sizeClass}`}
    >
      <span
        className="inline-block h-2 w-2 rounded-full shrink-0"
        style={{ backgroundColor: meta.color }}
      />
      {short ? meta.shortName : meta.name}
    </span>
  );
}
