import { clsx } from 'clsx';
import React from 'react';
import { Color } from '../../styles/variables.css';
import * as styles from './Spinner.css';

export type Props = {
  size?: number;
  color?: Color;
  paused?: boolean;
  'aria-label': string;
};

export const Spinner = ({
  size = 32,
  color = Color.BRAND_PRIMARY,
  paused = false,
  ...rest
}: Props) => {
  const border = Math.max(1, Math.round(size * 0.107142));
  const strokeWidth = (2 * styles.RADIUS * border) / (size - border);
  const extent = styles.RADIUS + strokeWidth / 2;

  return (
    <span
      {...rest}
      className={clsx(styles.root, { [styles.paused]: paused })}
      style={{ width: size, height: size }}
    >
      <span className={styles.layer}>
        <svg
          className={styles.svg}
          viewBox={`${-extent} ${-extent} ${extent * 2} ${extent * 2}`}
          aria-hidden
        >
          <circle
            className={styles.arc}
            r={styles.RADIUS}
            stroke={color}
            strokeWidth={strokeWidth}
          />
        </svg>
      </span>
    </span>
  );
};
