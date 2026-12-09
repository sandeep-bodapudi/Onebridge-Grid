import React from 'react';
import { cn } from './ActionButton';

export interface TableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  children: React.ReactNode;
}

export const Table: React.FC<TableProps> = ({ className, children, ...props }) => {
  return (
    <div className="w-full overflow-x-auto border border-line rounded-panel bg-surface">
      <table className={cn('w-full border-collapse text-left font-body text-sm', className)} {...props}>
        {children}
      </table>
    </div>
  );
};

export const TableHeader: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({
  className,
  children,
  ...props
}) => {
  return (
    <thead className={cn('sticky top-0 bg-selected border-b border-line z-10', className)} {...props}>
      {children}
    </thead>
  );
};

export const TableBody: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({
  className,
  children,
  ...props
}) => {
  return <tbody className={cn('divide-y divide-line', className)} {...props}>{children}</tbody>;
};

export const TableRow: React.FC<React.HTMLAttributes<HTMLTableRowElement>> = ({
  className,
  children,
  ...props
}) => {
  return (
    <tr
      className={cn(
        'transition-colors duration-150 hover:bg-selected aria-selected:bg-selected data-[selected=true]:bg-selected data-[selected=true]:shadow-[inset_3px_0_0_rgb(var(--action))]',
        className
      )}
      {...props}
    >
      {children}
    </tr>
  );
};

export const TableHead: React.FC<React.ThHTMLAttributes<HTMLTableCellElement>> = ({
  className,
  children,
  ...props
}) => {
  return (
    <th
      scope="col"
      className={cn(
        'px-4 py-3 text-xs font-bold text-muted select-none',
        className
      )}
      {...props}
    >
      {children}
    </th>
  );
};

export const TableCell: React.FC<React.TdHTMLAttributes<HTMLTableCellElement>> = ({
  className,
  children,
  ...props
}) => {
  return (
    <td
      className={cn('px-4 py-3.5 text-ink align-middle', className)}
      {...props}
    >
      {children}
    </td>
  );
};
