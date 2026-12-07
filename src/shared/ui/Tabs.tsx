import clsx from 'clsx';

export interface TabItem {
  id: string;
  label: string;
  count?: number;
}

export function Tabs({
  items,
  activeId,
  onChange,
  className,
}: {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={clsx(
        'flex items-center gap-1 border-b border-hairline overflow-x-auto no-scrollbar',
        className
      )}
    >
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={clsx(
              'min-h-[44px] px-4 text-sm font-medium whitespace-nowrap border-b-2 transition-colors flex items-center gap-2',
              active
                ? 'border-tea text-tea'
                : 'border-transparent text-muted hover:text-ink'
            )}
          >
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span
                className={clsx(
                  'px-1.5 py-0.5 text-xs rounded',
                  active ? 'bg-tea/15 text-tea' : 'bg-surface-alt text-muted'
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
