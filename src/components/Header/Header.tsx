import React, { useCallback } from 'react';
import { useMedia } from '../../hooks/useMedia';
import { BreakPoint, Color } from '../../styles/variables.css';
import type { RegVariant } from '../../types/reg';
import { IconButton } from '../IconButton';
import { Sign } from '../Sign';
import { Switch } from '../Switch';
import { CloseIcon } from '../icons/CloseIcon';
import { Ellipsis } from '../internal/Ellipsis';
import * as styles from './Header.css';

export type Props = {
  variant: RegVariant;
  title: string;
  /** Position in the shown items, or `null` for an item outside them. */
  current: number | null;
  max: number;
  /** Given to the title, which names the Viewer dialog. */
  titleId: string;
  /** Hidden where x-img-diff cannot run, disabled on an item without an image pair. */
  markersSwitch: 'hidden' | 'disabled' | 'enabled';
  markersEnabled: boolean;
  onRequestClose: () => void;
  onMarkersToggle: () => void;
};

export const Header = ({
  variant,
  title,
  current,
  max,
  titleId,
  markersSwitch,
  markersEnabled,
  onRequestClose,
  onMarkersToggle,
}: Props) => {
  const isSmallViewport = useMedia(`(max-width: ${BreakPoint.SMALL - 1}px)`);

  const handleCloseClick = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      onRequestClose();
    },
    [onRequestClose],
  );

  const handleToggle = useCallback(() => {
    onMarkersToggle();
  }, [onMarkersToggle]);

  return (
    <header className={styles.wrapper}>
      <div className={styles.left}>
        <h2 id={titleId} className={styles.title} title={title}>
          <span className={styles.titleSign}>
            <Sign variant={variant} />
          </span>
          <span className={styles.titleText}>
            <Ellipsis line={2}>{title}</Ellipsis>
          </span>
        </h2>
      </div>

      <div className={styles.center}>
        {current ?? '–'} / {max}
      </div>

      <div className={styles.right}>
        <IconButton aria-label="Close viewer" onClick={handleCloseClick}>
          <CloseIcon fill={Color.TEXT_SUB} />
        </IconButton>

        {markersSwitch !== 'hidden' && (
          <div className={styles.markersToggele}>
            <Switch
              id="toggle-markers"
              prepend={isSmallViewport ? null : 'Markers'}
              checked={markersEnabled}
              disabled={markersSwitch === 'disabled'}
              onChange={handleToggle}
            />
          </div>
        )}
      </div>
    </header>
  );
};
