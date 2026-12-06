import React from 'react';

export type Props = React.ComponentProps<'svg'>;

export const FrameRightHalfIcon = ({ fill, ...rest }: Props) => (
  <svg width={16} height={12} viewBox="0 0 16 12" fill="none" {...rest}>
    <rect
      x={0.75}
      y={0.75}
      width={14.5}
      height={10.5}
      rx={2}
      stroke={fill}
      strokeWidth={1.5}
    />
    <path d="M8.5 2.5h5v7h-5z" fill={fill} />
  </svg>
);
