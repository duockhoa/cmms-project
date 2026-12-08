import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface BreadcrumbItem {
  label: string;
  path?: string;
}

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  breadcrumb?: BreadcrumbItem[];
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  badge,
  actions,
  breadcrumb,
  className = '',
}) => {
  return (
    <div className={cn('page-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5', className)}>
      <div className="min-w-0">
        {breadcrumb && breadcrumb.length > 0 && (
          <nav className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1.5" aria-label="Breadcrumb">
            {breadcrumb.map((item, index) => {
              const isLast = index === breadcrumb.length - 1;
              return (
                <React.Fragment key={index}>
                  {item.path && !isLast ? (
                    <Link to={item.path} className="hover:text-foreground no-underline text-muted-foreground transition-colors">
                      {item.label}
                    </Link>
                  ) : (
                    <span className={isLast ? 'font-semibold text-foreground' : undefined}>{item.label}</span>
                  )}
                  {!isLast && <ChevronRight size={13} className="opacity-60" />}
                </React.Fragment>
              );
            })}
          </nav>
        )}

        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="page-title text-xl sm:text-[22px] font-bold tracking-tight text-foreground m-0">
            {title}
          </h1>
          {badge}
        </div>

        {subtitle && (
          <p className="page-subtitle text-[13px] text-muted-foreground mt-0.5 m-0">
            {subtitle}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto [&>button]:flex-1 sm:[&>button]:flex-initial">
          {actions}
        </div>
      )}
    </div>
  );
};
