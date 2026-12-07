import React, { useCallback, useId, useRef, useState } from 'react';
import { Color } from '../../styles/variables.css';
import type { RegEntity } from '../../types/reg';
import { toPermalink } from '../../utils/permalink';
import { IconButton } from '../IconButton';
import { Image } from '../Image';
import { Menu } from '../Menu';
import { Sign } from '../Sign';
import { MoreIcon } from '../icons/MoreIcon';
import { BaseButton } from '../internal/BaseButton';
import { Ellipsis } from '../internal/Ellipsis';
import { Transparent } from '../internal/Transparent';
import * as styles from './Card.css';

// A card the list mounts during fast scrolling would otherwise queue its image request in front of
// the cards that stay on screen. Measured at 1280x800, a card stays mounted about 85 ms at 400 px
// per frame and 115 ms at 300; 100 ms let the slower of those through. Setting src only after
// scrolling stops was rejected: no image would load while scrolling slowly.
const CARD_SRC_DELAY = 150;

const imageSrc = (entity: RegEntity) => {
  switch (entity.variant) {
    case 'changed':
      return entity.diff;
    case 'new':
    case 'passed':
      return entity.after;
    case 'deleted':
      return entity.before;
  }
};

export type Props = {
  href: string;
  entity: RegEntity;
  menus: { label: string; href: string }[];
  onCopy: () => void;
  /** The clipboard refused the link, or is missing outside a secure context. */
  onCopyError: () => void;
};

export const Card = ({ href, entity, menus, onCopy, onCopyError }: Props) => {
  const anchor = useRef<HTMLButtonElement>(null);
  // Not derived from `entity.id`: an id may contain spaces, which split an `aria-controls` list.
  const menuId = useId();
  const [open, setOpen] = useState(false);

  const handleMenuOpen = useCallback(
    (e: React.MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setOpen(true);
    },
    [],
  );

  const handleClose = useCallback(() => {
    setOpen(false);
  }, []);

  const handleOpenClick = useCallback(() => {
    setOpen(false);
  }, []);

  const handleCopyClick = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      const { origin, pathname } = window.location;
      try {
        await window.navigator.clipboard.writeText(
          `${origin}${pathname}${toPermalink(entity.id)}`,
        );
      } catch {
        onCopyError();
        return;
      }
      onCopy();
    },
    [entity.id, onCopy, onCopyError],
  );

  return (
    <div id={entity.id} className={styles.wrapper}>
      <BaseButton
        className={styles.inner}
        href={href}
        onClick={handleOpenClick}
      >
        <div className={styles.sign}>
          <Sign variant={entity.variant} />
        </div>

        <div className={styles.image}>
          <span className={styles.imageInner}>
            <Image
              lazy={true}
              srcDelay={CARD_SRC_DELAY}
              src={imageSrc(entity)}
              width="100%"
              height="100%"
              fit="scale-down"
            />
          </span>
          <Transparent />
        </div>

        <div title={entity.name} className={styles.title}>
          <Ellipsis line={2}>{entity.name}</Ellipsis>
        </div>
      </BaseButton>

      <div className={styles.menu}>
        <IconButton
          ref={anchor}
          aria-label="Open menu"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={menuId}
          onClick={handleMenuOpen}
        >
          <MoreIcon fill={Color.TEXT_BASE} />
        </IconButton>

        <Menu
          id={menuId}
          placement="bottom-left"
          anchor={anchor}
          open={open}
          onRequestClose={handleClose}
        >
          <Menu.Item href={href} onClick={handleOpenClick}>
            Open
          </Menu.Item>

          <Menu.Item onClick={handleCopyClick}>Copy Link</Menu.Item>

          {menus.map(({ label, href }, i) => (
            <Menu.Item key={i} href={href}>
              {label}
            </Menu.Item>
          ))}
        </Menu>
      </div>
    </div>
  );
};
