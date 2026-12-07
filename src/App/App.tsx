import React, { useCallback, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Footer } from '../components/Footer';
import { HelpDialog } from '../components/HelpDialog';
import { IconButton } from '../components/IconButton';
import { Logo } from '../components/Logo';
import { Main } from '../components/Main';
import { Notification } from '../components/Notification';
import { Sidebar } from '../components/Sidebar';
import { Viewer } from '../components/Viewer';
import { HelpIcon } from '../components/icons/HelpIcon';
import { useKey } from '../hooks/useKey';
import { useEntities } from '../states/entity';
import { useSidebarMutators, useSidebarState } from '../states/sidebar';
import { Color } from '../styles/variables.css';
import { findFirstFocusable } from '../utils/selector';
import * as styles from './App.css';

export type Props = {};

const scrollToSection = (id: string) => {
  if (window.location.hash === `#${id}`) {
    // Assigning the hash the URL already has does not scroll.
    document.getElementById(id)?.scrollIntoView();
  } else {
    window.location.hash = id;
  }
};

export const App = () => {
  const { isOpen: sidebarOpen } = useSidebarState();
  const { open: openSidebar, toggle: toggleSidebar } = useSidebarMutators();

  const { isFiltered, matches, fuzzy } = useEntities();
  const has = (key: keyof typeof matches) =>
    matches[key].length > 0 || fuzzy[key].length > 0;

  const [helpDialogOpen, setHelpDialogOpen] = useState(false);

  const filterRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const handleHelpClick = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setHelpDialogOpen(true);
  }, []);

  const handleHelpClose = useCallback(() => {
    setHelpDialogOpen(false);
  }, []);

  // A closed sidebar makes its contents inert (and `display: none` after its close transition),
  // where focus() does nothing, so it opens and renders before they take focus.
  const showSidebar = () => {
    if (!sidebarOpen) {
      flushSync(openSidebar);
    }
  };

  useKey(null, ['/', 's'], (e) => {
    e.preventDefault();
    showSidebar();

    if (filterRef.current != null) {
      filterRef.current.focus();
    }
  });

  useKey(null, ['g s'], () => {
    showSidebar();

    // The filter results do not take focus: the filter box moves through them.
    if (isFiltered) {
      filterRef.current?.focus();
      return;
    }

    const { current: list } = listRef;
    if (list == null) {
      return;
    }

    const first = findFirstFocusable(list);
    if (first == null) {
      return;
    }

    first.focus();
  });

  useKey(null, ['g c'], () => {
    if (has('failed')) {
      scrollToSection('changed');
    }
  });

  useKey(null, ['g n'], () => {
    if (has('new')) {
      scrollToSection('new');
    }
  });

  useKey(null, ['g d'], () => {
    if (has('deleted')) {
      scrollToSection('deleted');
    }
  });

  useKey(null, ['g p'], () => {
    if (has('passed')) {
      scrollToSection('passed');
    }
  });

  useKey(null, ['f'], () => {
    toggleSidebar();
  });

  useKey(null, ['Shift+?'], () => {
    setHelpDialogOpen(true);
  });

  return (
    <>
      <span className={styles.brand}>
        <Logo size={40} />
      </span>

      <main className={styles.layout}>
        <Sidebar inputRef={filterRef} listRef={listRef} />
        <div className={styles.content}>
          <Main />
          <Footer />
        </div>
      </main>

      <span className={styles.help}>
        <IconButton
          variant="dark"
          aria-label="Keyboard shortcuts"
          onClick={handleHelpClick}
        >
          <HelpIcon fill={Color.WHITE} />
        </IconButton>
      </span>
      <HelpDialog open={helpDialogOpen} onRequestClose={handleHelpClose} />

      <Viewer />
      <Notification />
    </>
  );
};
