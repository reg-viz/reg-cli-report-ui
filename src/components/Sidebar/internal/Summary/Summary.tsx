import React, { useState } from 'react';
import type { RegStructualItem } from '../../../../types/reg';
import { List } from '../../../List';

export type Props = {
  label: string;
  icon: React.ReactNode;
  items: RegStructualItem[];
  size: number;
};

const SummaryListItem = ({
  label,
  depth,
  item,
}: {
  label: string;
  depth: number;
  item: RegStructualItem;
}) => {
  const [open, setOpen] = useState(false);

  if (item.children.length > 0) {
    return (
      <List.Expandable
        key={`${label}${item.name}`}
        open={open}
        depth={depth}
        label={item.name}
        onChange={setOpen}
      >
        {/* eslint-disable-next-line @typescript-eslint/no-use-before-define */}
        <SummaryList label={label} depth={depth + 1} items={item.children} />
      </List.Expandable>
    );
  }

  return (
    <List.Item
      key={item.id}
      depth={depth + 1}
      href={`#${item.id}`}
      title={item.path}
    >
      {item.name}
    </List.Item>
  );
};

const SummaryList = ({
  items,
  ...rest
}: {
  label: string;
  depth: number;
  items: RegStructualItem[];
}) => (
  <>
    {items.map((item) => (
      <SummaryListItem key={item.id} {...rest} item={item} />
    ))}
  </>
);

export const Summary = ({ label, icon, items, size }: Props) => {
  const [open, setOpen] = useState(false);

  if (items.length < 1) {
    return null;
  }

  return (
    <List.Expandable
      large
      open={open}
      label={label}
      meta={`${size} items`}
      icon={icon}
      onChange={setOpen}
    >
      <SummaryList label={label} depth={1} items={items} />
    </List.Expandable>
  );
};
